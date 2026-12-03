"""Tests for /admin/locality: the city catalog, city search and self-hosted
tiles.

The tile host and the geocoder are faked: nothing here touches the network.
Downloads run inline instead of on a thread, and each test gets its own
LIMEN_TILES_FILE in a temporary directory.
"""

import gzip
import json
import sqlite3
import tempfile
import threading
import time
import urllib.error
from datetime import timedelta
from pathlib import Path
from unittest import mock

from django.conf import settings
from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import Client, SimpleTestCase, TestCase, override_settings
from django.utils import timezone

from accounts.models import User
from accounts.testing import force_sign_in

from . import geocode, tiles
from .models import City, TileDownload

SOURCE_TILES = "https://tiles.example.test/build-1/{z}/{x}/{y}.pbf"
OMT_LAYERS = [{"id": name} for name in ("water", "transportation", "place", "building")]
TILEJSON = {
    "tilejson": "3.0.0",
    "tiles": [SOURCE_TILES],
    "minzoom": 0,
    "maxzoom": 14,
    "attribution": "© OpenMapTiles © OpenStreetMap contributors",
    "vector_layers": OMT_LAYERS,
}

# A made-up city, with a box small enough for a quick download.
SMALL_CITY = {
    "slug": "exampleville",
    "name": "Exampleville",
    "country_code": "ar",
    "center_lng": -58.3816,
    "center_lat": -34.6037,
    "zoom": 13,
    "bounds_km": 1,
}


def make_mbtiles(path, *, fmt="pbf", layers=OMT_LAYERS, rows=((0, 0, 0, b"tile"),)):
    """A minimal MBTiles file. Rows are (zoom, x, y in XYZ, data)."""
    conn = sqlite3.connect(path)
    conn.executescript(
        "CREATE TABLE metadata (name TEXT, value TEXT);"
        "CREATE TABLE tiles (zoom_level INTEGER, tile_column INTEGER,"
        " tile_row INTEGER, tile_data BLOB);"
    )
    conn.executemany(
        "INSERT INTO metadata VALUES (?, ?)",
        [
            ("format", fmt),
            ("minzoom", "0"),
            ("maxzoom", "14"),
            ("bounds", "-57.6,-38.1,-57.5,-37.9"),
            ("json", json.dumps({"vector_layers": layers})),
        ],
    )
    conn.executemany(
        "INSERT INTO tiles VALUES (?, ?, ?, ?)",
        [(z, x, (2**z - 1) - y, data) for z, x, y, data in rows],
    )
    conn.commit()
    conn.close()
    return path


class FakeTileHost:
    """Answers the TileJSON and every tile; records how many requests overlap."""

    def __init__(self, *, missing=lambda z, x, y: False, size=None):
        self.missing = missing
        self.size = size
        self.lock = threading.Lock()
        self.in_flight = 0
        self.max_in_flight = 0
        self.requests = []

    def __call__(self, url, timeout=30):
        if url == settings.LIMEN_TILE_URL:
            return json.dumps(TILEJSON).encode()
        with self.lock:
            self.requests.append(url)
            self.in_flight += 1
            self.max_in_flight = max(self.max_in_flight, self.in_flight)
        try:
            time.sleep(0.002)
            z, x, y = (int(part) for part in url.removesuffix(".pbf").split("/")[-3:])
            if self.missing(z, x, y):
                return None
            body = f"{z}/{x}/{y}".encode() * (self.size or 1)
            return gzip.compress(body)
        finally:
            with self.lock:
                self.in_flight -= 1


class LocalityTestCase(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.admin = User.objects.create_superuser(
            username="op", email="op@example.com", password="x"
        )
        cls.member = User.objects.create_user(
            username="member", email="member@example.com", password="x"
        )

    def setUp(self):
        self.client = Client(SERVER_NAME="localhost")
        self.dir = Path(self.enterContext(tempfile.TemporaryDirectory()))
        self.tiles_file = self.dir / "tiles.mbtiles"
        self.enterContext(override_settings(LIMEN_TILES_FILE=str(self.tiles_file)))
        # Downloads run inline, on the test's own database connection.
        self.enterContext(
            mock.patch.object(tiles, "spawn", lambda target, *args: target(*args))
        )

    def put_cities(self, cities, default=""):
        return self.client.put(
            "/api/locality",
            data=json.dumps({"cities": cities, "default_city": default}),
            content_type="application/json",
        )

    def server(self):
        return self.client.get("/api/server").json()


# ---- tile arithmetic -----------------------------------------------------------


class TileMathTests(SimpleTestCase):
    def test_zoom_zero_is_one_tile(self):
        box = tiles.box_around(-57.5, -38.0, 10)
        self.assertEqual(tiles.tiles_for([box], 0, 0), {(0, 0, 0)})

    def test_quadrants_follow_xyz_numbering(self):
        """Row 0 is the north at every zoom: MBTiles flips this on disk."""
        north_east = tiles.box_around(10, 10, 1)
        south_west = tiles.box_around(-10, -10, 1)
        self.assertEqual(tiles.tiles_for([north_east], 1, 1), {(1, 1, 0)})
        self.assertEqual(tiles.tiles_for([south_west], 1, 1), {(1, 0, 1)})

    def test_the_box_matches_what_the_web_map_pans_within(self):
        west, south, east, north = tiles.box_around(-58.3816, -34.6037, 20)
        self.assertAlmostEqual(north - south, 2 * 20 / 111.32)
        self.assertAlmostEqual(east - west, (north - south) / 0.82310, places=3)

    def test_a_city_fits_one_download_and_the_old_default_does_not(self):
        """Why the area is a setting: the 50 km default covers ~100 km and
        overruns OpenFreeMap's 3,000-tile allowance at zoom 14."""
        city = tiles.box_around(-58.3816, -34.6037, 20)
        region = tiles.box_around(-58.3816, -34.6037, 50)
        self.assertLess(len(tiles.tiles_for([city])), tiles.MAX_TILES)
        self.assertGreater(len(tiles.tiles_for([region])), tiles.MAX_TILES)

    def test_overlapping_cities_share_tiles(self):
        one = tiles.box_around(-57.54, -38.0, 5)
        both = [one, tiles.box_around(-57.53, -38.0, 5)]
        self.assertLess(len(tiles.tiles_for(both)), 2 * len(tiles.tiles_for([one])))


# ---- catalog -------------------------------------------------------------------


class CatalogTests(LocalityTestCase):
    def test_everything_is_superuser_only(self):
        operations = [
            lambda: self.client.get("/api/locality"),
            lambda: self.put_cities([SMALL_CITY]),
            lambda: self.client.get("/api/locality/search", {"q": "Exampleville"}),
            lambda: self.client.post("/api/locality/tiles/download"),
            lambda: self.client.get("/api/locality/tiles/download"),
            lambda: self.client.post("/api/locality/tiles"),
            lambda: self.client.delete("/api/locality/tiles"),
        ]
        for who in (None, self.member):
            if who:
                force_sign_in(self.client, who)
            for operation in operations:
                with self.subTest(who=who and who.username):
                    self.assertEqual(operation().status_code, 401)
        self.assertFalse(City.objects.exists())

    def test_everything_needs_the_second_factor(self):
        """A superuser session nobody passed TOTP for is refused too."""
        self.client.force_login(self.admin)
        self.assertEqual(self.client.get("/api/locality").status_code, 401)
        self.assertEqual(self.put_cities([SMALL_CITY]).status_code, 401)
        self.assertEqual(
            self.client.post("/api/locality/tiles/download").status_code, 401
        )
        self.assertEqual(self.client.delete("/api/locality/tiles").status_code, 401)
        self.assertFalse(City.objects.exists())
        self.assertFalse(TileDownload.objects.exists())

    def test_writes_need_a_csrf_token(self):
        self.client = Client(SERVER_NAME="localhost", enforce_csrf_checks=True)
        force_sign_in(self.client, self.admin)
        self.assertEqual(self.put_cities([SMALL_CITY]).status_code, 403)
        self.assertEqual(
            self.client.post("/api/locality/tiles/download").status_code, 403
        )
        self.assertFalse(City.objects.exists())

    def test_the_file_serves_until_the_panel_saves(self):
        force_sign_in(self.client, self.admin)
        response = self.client.get("/api/locality")
        self.assertEqual(response["Cache-Control"], "private, no-store")
        body = response.json()
        self.assertEqual(body["source"], "file")
        self.assertEqual(body["tiles_file"], str(self.tiles_file))

        response = self.put_cities([SMALL_CITY])
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["source"], "panel")
        server = self.server()
        self.assertEqual([city["slug"] for city in server["cities"]], ["exampleville"])
        self.assertEqual(server["cities"][0]["country_code"], "AR")
        self.assertEqual(server["default_city"], "exampleville")

    def test_saving_replaces_the_catalog_and_names_the_default(self):
        force_sign_in(self.client, self.admin)
        other = {**SMALL_CITY, "slug": "la", "name": "Los Angeles", "center_lat": 34.05}
        self.put_cities([SMALL_CITY, other], default="la")
        self.assertEqual(self.server()["default_city"], "la")

        self.put_cities([other])
        self.assertEqual([c["slug"] for c in self.server()["cities"]], ["la"])

    def test_an_empty_catalog_hands_back_to_the_file(self):
        force_sign_in(self.client, self.admin)
        self.put_cities([SMALL_CITY])
        self.put_cities([])
        self.assertEqual(self.client.get("/api/locality").json()["source"], "file")
        self.assertNotIn("exampleville", [c["slug"] for c in self.server()["cities"]])

    def test_bad_catalogs_are_refused_and_nothing_changes(self):
        force_sign_in(self.client, self.admin)
        self.put_cities([SMALL_CITY])
        refused = [
            ([SMALL_CITY, SMALL_CITY], "", 400),
            ([SMALL_CITY], "nowhere", 400),
            ([{**SMALL_CITY, "center_lat": 91}], "", 422),
            ([{**SMALL_CITY, "slug": "Example Ville"}], "", 422),
            ([{**SMALL_CITY, "bounds_km": 0}], "", 422),
            ([{**SMALL_CITY, "country_code": "ARG"}], "", 422),
        ]
        for cities, default, status in refused:
            with self.subTest(cities=cities, default=default):
                self.assertEqual(self.put_cities(cities, default).status_code, status)
        self.assertEqual(
            list(City.objects.values_list("slug", flat=True)), ["exampleville"]
        )


# ---- city search ---------------------------------------------------------------

NOMINATIM_HIT = {
    "name": "Exampleville",
    "display_name": "Exampleville, Example County, Exampleland",
    "lat": "-34.6037",
    "lon": "-58.3816",
    "boundingbox": ["-38.1", "-37.9", "-57.7", "-57.5"],
    "address": {"country_code": "ar"},
}


class SearchTests(LocalityTestCase):
    def setUp(self):
        super().setUp()
        cache.clear()
        self.enterContext(mock.patch.object(geocode, "MIN_INTERVAL", 0))
        force_sign_in(self.client, self.admin)

    def search(self, q, lang="es"):
        return self.client.get("/api/locality/search", {"q": q, "lang": lang})

    def test_results_carry_what_a_city_needs(self):
        with mock.patch.object(
            geocode, "fetch_json", return_value=[NOMINATIM_HIT]
        ) as fetch:
            response = self.search("Exampleville")
        self.assertEqual(response.status_code, 200)
        result = response.json()["results"][0]
        self.assertEqual(result["name"], "Exampleville")
        self.assertEqual(result["country_code"], "AR")
        self.assertEqual(
            (result["center_lng"], result["center_lat"]), (-58.3816, -34.6037)
        )
        # Half of the larger side of a ~22 x ~18 km box.
        self.assertAlmostEqual(result["bounds_km"], 11.1, delta=0.1)
        url = fetch.call_args.args[0]
        self.assertTrue(url.startswith(settings.LIMEN_GEOCODER_URL))
        self.assertIn("accept-language=es", url)
        self.assertIn("format=jsonv2", url)

    def test_the_area_stays_within_one_download(self):
        huge = {**NOMINATIM_HIT, "boundingbox": ["-55", "-21", "-74", "-53"]}
        tiny = {**NOMINATIM_HIT, "boundingbox": ["-38.0", "-38.0", "-57.5", "-57.5"]}
        with mock.patch.object(geocode, "fetch_json", return_value=[huge, tiny]):
            results = self.search("Argentina").json()["results"]
        self.assertEqual(results[0]["bounds_km"], geocode.MAX_AREA_KM)
        self.assertEqual(results[1]["bounds_km"], geocode.MIN_AREA_KM)

    def test_a_repeated_search_is_answered_from_the_cache(self):
        with mock.patch.object(
            geocode, "fetch_json", return_value=[NOMINATIM_HIT]
        ) as fetch:
            self.search("Example Ville")
            self.search("  example   VILLE ")
        self.assertEqual(fetch.call_count, 1)

    def test_requests_are_spaced_a_second_apart(self):
        """The public instance allows at most one request per second."""
        self.enterContext(mock.patch.object(geocode, "MIN_INTERVAL", 1.0))
        geocode._last_request = time.monotonic()
        with (
            mock.patch.object(geocode, "fetch_json", return_value=[]),
            mock.patch.object(geocode.time, "sleep") as sleep,
        ):
            self.search("Rosario")
        self.assertGreater(sleep.call_args.args[0], 0.9)

    def test_queries_are_bounded(self):
        with mock.patch.object(geocode, "fetch_json") as fetch:
            self.assertEqual(self.search("a").status_code, 400)
            self.assertEqual(self.search("x" * 201).status_code, 400)
        fetch.assert_not_called()

    def test_an_unreachable_geocoder_is_a_502(self):
        with mock.patch.object(
            geocode, "fetch_json", side_effect=urllib.error.URLError("down")
        ):
            response = self.search("Exampleville")
        self.assertEqual(response.status_code, 502)
        self.assertEqual(response.json()["detail"], "geocoder_unreachable")


class IdentificationTests(SimpleTestCase):
    def test_requests_name_the_application(self):
        """Both services refuse stock library User-Agents."""
        response = mock.MagicMock(status=200)
        response.read.return_value = b"{}"
        response.__enter__.return_value = response
        with mock.patch.object(
            tiles.urllib.request, "urlopen", return_value=response
        ) as urlopen:
            tiles.fetch_json("https://example.test/tiles")
        agent = urlopen.call_args.args[0].get_header("User-agent")
        self.assertTrue(agent.startswith("Limen/"))
        self.assertIn(settings.FRONTEND_ORIGIN, agent)


# ---- downloading -----------------------------------------------------------------


class DownloadTests(LocalityTestCase):
    def setUp(self):
        super().setUp()
        force_sign_in(self.client, self.admin)
        self.put_cities([SMALL_CITY])

    def download(self, host=None):
        host = host or FakeTileHost()
        with mock.patch.object(tiles, "_get", host):
            response = self.client.post("/api/locality/tiles/download")
        return response, host

    def test_a_download_is_served_from_this_server(self):
        response, host = self.download()
        self.assertEqual(response.status_code, 202)
        job = response.json()
        self.assertEqual(job["status"], "done")
        self.assertEqual(job["tiles_done"], job["tiles_total"])
        self.assertEqual(len(host.requests), job["tiles_total"])

        tilejson = self.client.get("/api/tiles").json()
        template = tilejson["tiles"][0]
        self.assertRegex(
            template, r"^http://localhost/api/tiles/\{z\}/\{x\}/\{y\}\?v=[0-9a-f]{12}$"
        )
        self.assertEqual(tilejson["attribution"], TILEJSON["attribution"])
        self.assertEqual(tilejson["maxzoom"], 14)
        self.assertEqual(self.server()["tile_url"], "http://localhost/api/tiles")

        z, x, y = next(
            iter(
                sorted(
                    tiles.tiles_for(tiles.city_boxes([City(**{**SMALL_CITY})]), 14, 14)
                )
            )
        )
        served = self.client.get(f"/api/tiles/{z}/{x}/{y}")
        self.assertEqual(served.status_code, 200)
        self.assertEqual(gzip.decompress(served.content), f"{z}/{x}/{y}".encode())
        self.assertEqual(served["Content-Encoding"], "gzip")
        self.assertEqual(served["Access-Control-Allow-Origin"], "*")

    def test_the_tile_host_terms_are_kept(self):
        """At most four requests in flight, and only the tiles the box needs."""
        response, host = self.download()
        self.assertLessEqual(host.max_in_flight, tiles.PARALLEL_REQUESTS)
        self.assertGreater(host.max_in_flight, 1)
        self.assertTrue(
            all(url.startswith("https://tiles.example.test/") for url in host.requests)
        )

    def test_missing_tiles_are_skipped_and_served_as_empty(self):
        response, _ = self.download(FakeTileHost(missing=lambda z, x, y: z == 14))
        self.assertEqual(response.json()["status"], "done")
        z14 = sorted(tiles.tiles_for(tiles.city_boxes([City(**SMALL_CITY)]), 14, 14))[0]
        self.assertEqual(
            self.client.get("/api/tiles/{}/{}/{}".format(*z14)).status_code, 204
        )

    def test_an_area_beyond_the_allowance_is_refused_before_any_request(self):
        self.put_cities([{**SMALL_CITY, "bounds_km": 60}])
        response, host = self.download()
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.json()["detail"], "too_many_tiles")
        self.assertEqual(host.requests, [])
        self.assertFalse(TileDownload.objects.exists())

    def test_the_size_allowance_stops_a_download_and_keeps_the_old_tiles(self):
        make_mbtiles(self.tiles_file)
        before = self.tiles_file.read_bytes()
        with mock.patch.object(tiles, "MAX_BYTES", 200):
            response, _ = self.download(FakeTileHost(size=50))
        job = response.json()
        self.assertEqual((job["status"], job["error"]), ("failed", "too_large"))
        self.assertEqual(self.tiles_file.read_bytes(), before)
        self.assertEqual(list(self.dir.iterdir()), [self.tiles_file])

    def test_an_unreachable_host_fails_cleanly(self):
        def down(url, timeout=30):
            raise urllib.error.URLError("unreachable")

        with (
            mock.patch.object(tiles.time, "sleep"),
            self.assertLogs(tiles.logger, "ERROR"),
        ):
            response, _ = self.download(down)
        job = response.json()
        self.assertEqual(
            (job["status"], job["error"]), ("failed", "source_unreachable")
        )
        self.assertFalse(self.tiles_file.exists())

    def test_one_download_at_a_time_unless_the_last_one_died(self):
        running = TileDownload.objects.create(started_by=self.admin)
        response, host = self.download()
        self.assertEqual(response.status_code, 409)
        self.assertEqual(host.requests, [])

        TileDownload.objects.filter(pk=running.pk).update(
            updated_at=timezone.now() - tiles.STALE_AFTER - timedelta(seconds=1)
        )
        status = self.client.get("/api/locality/tiles/download").json()
        self.assertEqual(status["status"], "interrupted")

        response, _ = self.download()
        self.assertEqual(response.json()["status"], "done")
        running.refresh_from_db()
        self.assertEqual((running.status, running.error), ("failed", "interrupted"))

    def test_removing_the_tiles_points_clients_back_at_the_host(self):
        self.download()
        response = self.client.delete("/api/locality/tiles")
        self.assertEqual(response.status_code, 200)
        self.assertIsNone(response.json()["tiles"])
        self.assertEqual(self.server()["tile_url"], settings.LIMEN_TILE_URL)
        self.assertEqual(self.client.get("/api/tiles").status_code, 404)
        self.assertEqual(self.client.get("/api/tiles/0/0/0").status_code, 404)


# ---- serving ---------------------------------------------------------------------


class ServingTests(LocalityTestCase):
    def test_nothing_is_served_before_there_are_tiles(self):
        self.assertEqual(self.client.get("/api/tiles").status_code, 404)
        self.assertEqual(self.client.get("/api/tiles/0/0/0").status_code, 404)
        self.assertEqual(self.server()["tile_url"], settings.LIMEN_TILE_URL)

    def test_rows_are_flipped_and_tiles_cached_by_version(self):
        make_mbtiles(self.tiles_file, rows=[(2, 1, 0, b"north"), (2, 1, 3, b"south")])
        self.assertEqual(self.client.get("/api/tiles/2/1/0").content, b"north")
        self.assertEqual(self.client.get("/api/tiles/2/1/3").content, b"south")

        version = tiles.current_version()
        current = self.client.get(f"/api/tiles/2/1/0?v={version}")
        stale = self.client.get("/api/tiles/2/1/0?v=old")
        self.assertEqual(
            current["Cache-Control"], "public, max-age=31536000, immutable"
        )
        self.assertEqual(stale["Cache-Control"], "no-cache")
        self.assertNotIn("Content-Encoding", current)

    def test_coordinates_outside_the_grid_are_404(self):
        make_mbtiles(self.tiles_file)
        for path in ("/api/tiles/15/0/0", "/api/tiles/1/2/0", "/api/tiles/1/0/-1"):
            with self.subTest(path=path):
                self.assertEqual(self.client.get(path).status_code, 404)


# ---- uploading -------------------------------------------------------------------


class UploadTests(LocalityTestCase):
    def setUp(self):
        super().setUp()
        force_sign_in(self.client, self.admin)

    def upload(self, path):
        with open(path, "rb") as handle:
            data = handle.read()
        return self.client.post(
            "/api/locality/tiles", {"file": SimpleUploadedFile("city.mbtiles", data)}
        )

    def test_a_planetiler_file_is_installed_and_served(self):
        upload = make_mbtiles(self.dir / "city.mbtiles", rows=[(0, 0, 0, b"world")])
        response = self.upload(upload)
        self.assertEqual(response.status_code, 200)
        info = response.json()["tiles"]
        self.assertEqual((info["origin"], info["tile_count"]), ("file", 1))
        self.assertEqual(self.client.get("/api/tiles/0/0/0").content, b"world")

    @override_settings(FILE_UPLOAD_MAX_MEMORY_SIZE=0)
    def test_large_uploads_arrive_through_a_temporary_file(self):
        upload = make_mbtiles(self.dir / "city.mbtiles")
        self.assertEqual(self.upload(upload).status_code, 200)

    def test_files_the_map_cannot_draw_are_refused(self):
        junk = self.dir / "junk.mbtiles"
        junk.write_bytes(b"not a database at all" * 100)
        no_tiles = self.dir / "other.mbtiles"
        sqlite3.connect(no_tiles).executescript("CREATE TABLE things (id INTEGER);")
        cases = {
            "not_mbtiles": [junk, no_tiles],
            "not_vector_tiles": [make_mbtiles(self.dir / "raster.mbtiles", fmt="png")],
            "not_openmaptiles": [
                make_mbtiles(
                    self.dir / "shortbread.mbtiles",
                    layers=[{"id": "streets"}, {"id": "ocean"}, {"id": "place_labels"}],
                )
            ],
            "empty_tileset": [make_mbtiles(self.dir / "empty.mbtiles", rows=())],
        }
        for detail, paths in cases.items():
            for path in paths:
                with self.subTest(detail=detail, file=path.name):
                    response = self.upload(path)
                    self.assertEqual(response.status_code, 400)
                    self.assertEqual(response.json()["detail"], detail)
        self.assertFalse(self.tiles_file.exists())

    @override_settings(LIMEN_TILES_MAX_UPLOAD_MB=0)
    def test_the_upload_cap_is_enforced(self):
        response = self.upload(make_mbtiles(self.dir / "city.mbtiles"))
        self.assertEqual(response.json()["detail"], "too_large")
        self.assertFalse(self.tiles_file.exists())

    def test_an_upload_waits_for_a_running_download(self):
        TileDownload.objects.create(started_by=self.admin)
        response = self.upload(make_mbtiles(self.dir / "city.mbtiles"))
        self.assertEqual(response.status_code, 409)
        self.assertFalse(self.tiles_file.exists())
