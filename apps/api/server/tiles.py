"""This server's own map tiles: one MBTiles file of OpenMapTiles vector tiles.

Both clients draw the OpenMapTiles schema (the style is
apps/web/src/components/limen-map/map-style.ts; the Flutter style is
generated from it), so whatever lands in LIMEN_TILES_FILE must be that schema.
It gets there in one of three ways, all set up in /admin/locality:

- downloaded here from LIMEN_TILE_URL (OpenFreeMap by default) for the boxes
  of the configured cities, within OpenFreeMap's offline-download terms;
- uploaded after generating it with Planetiler, OpenFreeMap's own generator;
- copied onto the server by hand.

While no file exists, clients keep loading LIMEN_TILE_URL directly. MBTiles is
SQLite, so reading, writing and serving it need only the standard library.
"""

import gzip
import hashlib
import json
import logging
import math
import os
import sqlite3
import threading
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from pathlib import Path

from django.conf import settings
from django.db import connection, transaction
from django.utils import timezone

from .models import TileDownload

logger = logging.getLogger(__name__)

# OpenFreeMap's terms (https://openfreemap.org/tos/) allow an offline
# download of at most 3,000 tiles or 50 MB, fetched with at most 4 parallel
# requests and a User-Agent that names the application. They apply here
# whatever LIMEN_TILE_URL points at.
MAX_TILES = 3000
MAX_BYTES = 50 * 1024 * 1024
PARALLEL_REQUESTS = 4

# OpenMapTiles stops at zoom 14; clients scale the last zoom up from there.
MAX_ZOOM = 14

# Layers the map style draws. A file without them is another schema
# (Shortbread, Protomaps) and would render as an empty map.
REQUIRED_LAYERS = frozenset({"water", "transportation", "place"})

DEFAULT_ATTRIBUTION = (
    '<a href="https://www.openmaptiles.org/">&copy; OpenMapTiles</a> '
    '<a href="https://www.openstreetmap.org/copyright">&copy; OpenStreetMap contributors</a>'
)

# A download that has not reported progress for this long lost its process.
# Generous: one batch can spend minutes retrying a slow tile host.
STALE_AFTER = timedelta(minutes=5)

GZIP_MAGIC = b"\x1f\x8b"


# ---- tile arithmetic (spherical Web Mercator, XYZ numbering) ---------------

Box = tuple[float, float, float, float]  # west, south, east, north


def box_around(lng: float, lat: float, km: float) -> Box:
    """The square a client may pan within. Same formula as boundsAround() in
    apps/web/src/data/cities.ts, so the download covers exactly that."""
    d_lat = km / 111.32
    d_lng = km / (111.32 * math.cos(math.radians(lat)))
    return (lng - d_lng, lat - d_lat, lng + d_lng, lat + d_lat)


def _tile_x(lng: float, zoom: int) -> int:
    n = 2**zoom
    return min(n - 1, max(0, int((lng + 180.0) / 360.0 * n)))


def _tile_y(lat: float, zoom: int) -> int:
    n = 2**zoom
    lat = max(-85.05112878, min(85.05112878, lat))
    rad = math.radians(lat)
    y = (1.0 - math.asinh(math.tan(rad)) / math.pi) / 2.0 * n
    return min(n - 1, max(0, int(y)))


def tiles_for(boxes: list[Box], minzoom: int = 0, maxzoom: int = MAX_ZOOM):
    """Every tile any of the boxes touches, from minzoom to maxzoom."""
    wanted: set[tuple[int, int, int]] = set()
    for zoom in range(minzoom, maxzoom + 1):
        for west, south, east, north in boxes:
            for x in range(_tile_x(west, zoom), _tile_x(east, zoom) + 1):
                for y in range(_tile_y(north, zoom), _tile_y(south, zoom) + 1):
                    wanted.add((zoom, x, y))
    return wanted


def city_boxes(cities) -> list[Box]:
    return [box_around(c.center_lng, c.center_lat, c.bounds_km) for c in cities]


# ---- reading the tileset ---------------------------------------------------


class TilesetError(ValueError):
    """Carries the API's error code (``detail``) as its message."""


@dataclass(frozen=True)
class Tileset:
    # "download" when this server fetched it; "file" when an operator
    # provided it, by upload or by copying it onto the server.
    origin: str
    version: str
    size_bytes: int
    tile_count: int
    minzoom: int
    maxzoom: int
    bounds: list[float] | None
    attribution: str
    vector_layers: list
    updated_at: datetime


def tiles_path() -> Path:
    return Path(settings.LIMEN_TILES_FILE)


def _connect(path: Path) -> sqlite3.Connection:
    uri = f"{path.resolve().as_uri()}?mode=ro"
    conn = sqlite3.connect(uri, uri=True)
    # An uploaded file's views and triggers must not call SQL functions.
    conn.execute("PRAGMA trusted_schema = OFF")
    return conn


def _metadata(conn: sqlite3.Connection) -> dict[str, str]:
    return {
        name: value for name, value in conn.execute("SELECT name, value FROM metadata")
    }


def _version(path: Path) -> str:
    stat = path.stat()
    return hashlib.sha256(f"{stat.st_mtime_ns}:{stat.st_size}".encode()).hexdigest()[
        :12
    ]


def current_version() -> str | None:
    """The live file's version, without opening it: what tile URLs carry."""
    path = tiles_path()
    return _version(path) if path.is_file() else None


def _vector_layers(meta: dict[str, str]) -> list:
    try:
        layers = json.loads(meta.get("json") or "{}").get("vector_layers", [])
    except (ValueError, AttributeError):
        return []
    return [layer for layer in layers if isinstance(layer, dict)]


def _int(value, default: int) -> int:
    try:
        return int(float(value))
    except (TypeError, ValueError):
        return default


def _bounds(value: str | None) -> list[float] | None:
    try:
        parts = [float(part) for part in (value or "").split(",")]
    except ValueError:
        return None
    return parts if len(parts) == 4 else None


def read_tileset() -> Tileset | None:
    """What LIMEN_TILES_FILE holds, or None while there is no usable file."""
    path = tiles_path()
    if not path.is_file():
        return None
    try:
        conn = _connect(path)
        try:
            meta = _metadata(conn)
            count = conn.execute("SELECT count(*) FROM tiles").fetchone()[0]
        finally:
            conn.close()
    except sqlite3.DatabaseError:
        logger.warning("LIMEN_TILES_FILE (%s) is not a readable MBTiles file", path)
        return None
    stat = path.stat()
    return Tileset(
        origin="download" if meta.get("limen_origin") == "download" else "file",
        version=_version(path),
        size_bytes=stat.st_size,
        tile_count=count,
        minzoom=_int(meta.get("minzoom"), 0),
        maxzoom=_int(meta.get("maxzoom"), MAX_ZOOM),
        bounds=_bounds(meta.get("bounds")),
        attribution=meta.get("attribution") or DEFAULT_ATTRIBUTION,
        vector_layers=_vector_layers(meta),
        updated_at=datetime.fromtimestamp(stat.st_mtime, tz=UTC),
    )


def read_tile(zoom: int, x: int, y: int) -> bytes | None:
    path = tiles_path()
    if not path.is_file():
        return None
    # MBTiles numbers rows from the bottom (TMS); clients ask in XYZ.
    row = (2**zoom - 1) - y
    conn = _connect(path)
    try:
        found = conn.execute(
            "SELECT tile_data FROM tiles WHERE zoom_level = ? AND tile_column = ? AND tile_row = ?",
            (zoom, x, row),
        ).fetchone()
    finally:
        conn.close()
    return bytes(found[0]) if found else None


def is_gzipped(data: bytes) -> bool:
    return data[:2] == GZIP_MAGIC


# ---- checking an upload ----------------------------------------------------


def check_upload(path: Path) -> dict[str, str]:
    """Metadata of an uploaded file, or TilesetError with the reason."""
    try:
        conn = _connect(path)
        try:
            if conn.execute("PRAGMA quick_check").fetchone()[0] != "ok":
                raise TilesetError("not_mbtiles")
            names = {
                row[0]
                for row in conn.execute(
                    "SELECT name FROM sqlite_master WHERE type IN ('table', 'view')"
                )
            }
            if not {"tiles", "metadata"} <= names:
                raise TilesetError("not_mbtiles")
            meta = _metadata(conn)
            if meta.get("format") != "pbf":
                raise TilesetError("not_vector_tiles")
            layers = {layer.get("id") for layer in _vector_layers(meta)}
            if not layers >= REQUIRED_LAYERS:
                raise TilesetError("not_openmaptiles")
            if conn.execute("SELECT 1 FROM tiles LIMIT 1").fetchone() is None:
                raise TilesetError("empty_tileset")
        finally:
            conn.close()
    except sqlite3.DatabaseError:
        raise TilesetError("not_mbtiles") from None
    return meta


def install_upload(source: Path) -> None:
    """Move a checked file into place. It is copied beside the live file
    first, so the swap is a same-disk rename and the map never reads half a
    file. The upload itself is never written to."""
    target = tiles_path()
    target.parent.mkdir(parents=True, exist_ok=True)
    staged = _staged_path()
    try:
        with open(source, "rb") as src, open(staged, "wb") as dst:
            while chunk := src.read(1024 * 1024):
                dst.write(chunk)
        os.replace(staged, target)
    finally:
        staged.unlink(missing_ok=True)


def _staged_path() -> Path:
    target = tiles_path()
    return target.with_name(target.name + ".download")


def remove_tileset() -> None:
    tiles_path().unlink(missing_ok=True)


# ---- downloading -----------------------------------------------------------


class DownloadError(Exception):
    """Carries an error code the panel translates."""


class DownloadBusy(Exception):
    pass


def user_agent() -> str:
    # The terms ask for a User-Agent unique to the application. The
    # deployment's own address tells the tile host which server is asking.
    return f"Limen/1 (self-hosted map tiles; +{settings.FRONTEND_ORIGIN})"


def _get(url: str, timeout: float = 30) -> bytes | None:
    """The response body, or None for a missing tile (404/204)."""
    request = urllib.request.Request(
        url, headers={"User-Agent": user_agent(), "Accept-Encoding": "gzip"}
    )
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:
            if response.status == 204:
                return None
            return response.read()
    except urllib.error.HTTPError as exc:
        if exc.code in (204, 404):
            return None
        raise


def fetch_json(url: str):
    body = _get(url)
    if body is None:
        raise DownloadError("source_unreachable")
    if is_gzipped(body):
        body = gzip.decompress(body)
    return json.loads(body)


def _fetch_tile(template: str, tile: tuple[int, int, int]) -> bytes | None:
    zoom, x, y = tile
    url = (
        template.replace("{z}", str(zoom)).replace("{x}", str(x)).replace("{y}", str(y))
    )
    for attempt in range(3):
        try:
            return _get(url)
        except (urllib.error.URLError, TimeoutError, ConnectionError):
            if attempt == 2:
                raise
            time.sleep(1 + attempt)
    return None


def _new_mbtiles(path: Path) -> sqlite3.Connection:
    path.unlink(missing_ok=True)
    conn = sqlite3.connect(path)
    conn.executescript(
        """
        CREATE TABLE metadata (name TEXT, value TEXT);
        CREATE TABLE tiles (
            zoom_level INTEGER, tile_column INTEGER, tile_row INTEGER, tile_data BLOB
        );
        CREATE UNIQUE INDEX tile_index ON tiles (zoom_level, tile_column, tile_row);
        """
    )
    return conn


def _union(boxes: list[Box]) -> Box:
    return (
        min(b[0] for b in boxes),
        min(b[1] for b in boxes),
        max(b[2] for b in boxes),
        max(b[3] for b in boxes),
    )


def is_stale(job: TileDownload) -> bool:
    return (
        job.status == TileDownload.RUNNING
        and timezone.now() - job.updated_at > STALE_AFTER
    )


def latest_download() -> TileDownload | None:
    return TileDownload.objects.first()


def spawn(target, *args) -> None:
    """Run the download beside the request that asked for it. Tests replace
    this to run it inline."""

    def run():
        try:
            target(*args)
        finally:
            # The thread opened its own database connection; give it back.
            connection.close()

    threading.Thread(target=run, daemon=True, name="limen-tiles").start()


def start_download(user, cities) -> TileDownload:
    boxes = city_boxes(cities)
    if len(tiles_for(boxes)) > MAX_TILES:
        raise DownloadError("too_many_tiles")
    with transaction.atomic():
        running = TileDownload.objects.select_for_update().filter(
            status=TileDownload.RUNNING
        )
        for job in running:
            if not is_stale(job):
                raise DownloadBusy()
            _finish(job.pk, TileDownload.FAILED, "interrupted")
        job = TileDownload.objects.create(started_by=user)
    spawn(run_download, job.pk, boxes)
    return job


def _progress(job_id: int, **fields) -> None:
    TileDownload.objects.filter(pk=job_id).update(updated_at=timezone.now(), **fields)


def _finish(job_id: int, status: str, error: str = "") -> None:
    _progress(job_id, status=status, error=error, finished_at=timezone.now())


def run_download(job_id: int, boxes: list[Box]) -> None:
    """Fetch every tile the boxes touch into a new file, then swap it in.

    The file is built beside the live one and renamed over it only when
    complete, so the map keeps serving the previous tiles until then and a
    failed download changes nothing.
    """
    target = tiles_path()
    staged = _staged_path()
    conn = None
    try:
        source = fetch_json(settings.LIMEN_TILE_URL)
        template = source["tiles"][0]
        minzoom = max(0, _int(source.get("minzoom"), 0))
        maxzoom = min(MAX_ZOOM, _int(source.get("maxzoom"), MAX_ZOOM))
        wanted = sorted(tiles_for(boxes, minzoom, maxzoom))
        if len(wanted) > MAX_TILES:
            raise DownloadError("too_many_tiles")
        _progress(job_id, tiles_total=len(wanted))

        target.parent.mkdir(parents=True, exist_ok=True)
        conn = _new_mbtiles(staged)
        received = done = 0
        batch = PARALLEL_REQUESTS * 4
        with ThreadPoolExecutor(max_workers=PARALLEL_REQUESTS) as pool:
            for start in range(0, len(wanted), batch):
                chunk = wanted[start : start + batch]
                bodies = list(pool.map(lambda tile: _fetch_tile(template, tile), chunk))
                for (zoom, x, y), body in zip(chunk, bodies, strict=True):
                    done += 1
                    if not body:
                        continue
                    received += len(body)
                    if received > MAX_BYTES:
                        raise DownloadError("too_large")
                    conn.execute(
                        "INSERT INTO tiles VALUES (?, ?, ?, ?)",
                        (zoom, x, (2**zoom - 1) - y, body),
                    )
                conn.commit()
                _progress(job_id, tiles_done=done, bytes_done=received)

        west, south, east, north = _union(boxes)
        metadata = {
            "name": "Limen",
            "format": "pbf",
            "type": "baselayer",
            "minzoom": str(minzoom),
            "maxzoom": str(maxzoom),
            "bounds": f"{west},{south},{east},{north}",
            "center": f"{(west + east) / 2},{(south + north) / 2},{min(maxzoom, 12)}",
            "attribution": source.get("attribution") or DEFAULT_ATTRIBUTION,
            "json": json.dumps({"vector_layers": source.get("vector_layers", [])}),
            "limen_origin": "download",
            "limen_source": settings.LIMEN_TILE_URL,
        }
        conn.executemany("INSERT INTO metadata VALUES (?, ?)", metadata.items())
        conn.commit()
        conn.close()
        conn = None
        os.replace(staged, target)
        _finish(job_id, TileDownload.DONE)
    except DownloadError as exc:
        _finish(job_id, TileDownload.FAILED, str(exc))
    except (urllib.error.URLError, TimeoutError, ConnectionError, KeyError, ValueError):
        logger.exception(
            "Tile download %s could not reach %s", job_id, settings.LIMEN_TILE_URL
        )
        _finish(job_id, TileDownload.FAILED, "source_unreachable")
    except Exception:
        logger.exception("Tile download %s failed", job_id)
        _finish(job_id, TileDownload.FAILED, "unexpected")
    finally:
        if conn is not None:
            conn.close()
        staged.unlink(missing_ok=True)
