"""Locality endpoints: the city catalog, city search and this server's own map
tiles. Two routers, mounted from config/urls.py:

- ``/api/tiles`` (public, cookie-free): the TileJSON and tiles clients load
  once a tileset exists. Same auth shape as GET /api/server.
- ``/api/locality`` (session that passed TOTP + CSRF + superuser): what
  /admin/locality reads and changes.
"""

import tempfile
import urllib.error
from pathlib import Path

from django.conf import settings
from django.db import transaction
from django.http import HttpResponse, JsonResponse
from django.urls import reverse
from ninja import File, Router, UploadedFile

from accounts.auth import superuser_auth
from accounts.schemas import ErrorOut

from . import geocode, tiles
from .cities import catalog
from .models import City, TileDownload
from .schemas import GeocodeOut, LocalityIn, LocalityOut, TileDownloadOut

tiles_router = Router(tags=["tiles"])
locality_router = Router(tags=["locality"], auth=superuser_auth)

MB = 1024 * 1024

# Tiles are public map data, so any page may load them, including a Flutter
# web build served from another origin.
OPEN_CORS = {"Access-Control-Allow-Origin": "*"}


def tilejson_url(request) -> str:
    return request.build_absolute_uri(reverse("api-1.0.0:tiles_tilejson"))


# ---- public tiles ----------------------------------------------------------


@tiles_router.get("", url_name="tiles_tilejson", response={404: ErrorOut})
def get_tilejson(request):
    tileset = tiles.read_tileset()
    if tileset is None:
        return 404, {"detail": "no_tiles"}
    base = tilejson_url(request)
    response = JsonResponse(
        {
            "tilejson": "3.0.0",
            "name": "Limen",
            "scheme": "xyz",
            # Versioned by the file, so a new download is never served stale
            # from a browser cache.
            "tiles": [f"{base}/{{z}}/{{x}}/{{y}}?v={tileset.version}"],
            "minzoom": tileset.minzoom,
            "maxzoom": tileset.maxzoom,
            "bounds": tileset.bounds or [-180, -85.051129, 180, 85.051129],
            "attribution": tileset.attribution,
            "vector_layers": tileset.vector_layers,
        },
        headers={"Cache-Control": "no-cache", **OPEN_CORS},
    )
    return response


@tiles_router.get("/{z}/{x}/{y}", url_name="tiles_tile", response={404: ErrorOut})
def get_tile(request, z: int, x: int, y: int):
    # Paths carry no extension on purpose: a proxy that caches by extension
    # (see docs/DEPLOYMENT.md) would claim /…/1/2/3.pbf for itself.
    if not (0 <= z <= tiles.MAX_ZOOM and 0 <= x < 2**z and 0 <= y < 2**z):
        return 404, {"detail": "not_found"}
    tileset_version = tiles.current_version()
    if tileset_version is None:
        return 404, {"detail": "no_tiles"}
    data = tiles.read_tile(z, x, y)
    if data is None:
        # Inside the tileset but empty (open sea, or outside the city box).
        # MapLibre draws a 204 as an empty tile rather than an error.
        response = HttpResponse(status=204, headers=OPEN_CORS)
    else:
        response = HttpResponse(
            data, content_type="application/vnd.mapbox-vector-tile", headers=OPEN_CORS
        )
        if tiles.is_gzipped(data):
            response["Content-Encoding"] = "gzip"
    if request.GET.get("v") == tileset_version:
        response["Cache-Control"] = "public, max-age=31536000, immutable"
    else:
        response["Cache-Control"] = "no-cache"
    return response


# ---- locality (superuser) --------------------------------------------------


def _job(job: TileDownload | None) -> dict | None:
    if job is None:
        return None
    stale = tiles.is_stale(job)
    return {
        "id": job.pk,
        "status": "interrupted" if stale else job.status,
        "tiles_total": job.tiles_total,
        "tiles_done": job.tiles_done,
        "bytes_done": job.bytes_done,
        "error": "interrupted" if stale else job.error,
        "started_at": job.started_at,
        "finished_at": job.finished_at,
    }


def _payload(request) -> dict:
    cities, default, source = catalog()
    tileset = tiles.read_tileset()
    return {
        "cities": cities,
        "default_city": default,
        "source": source,
        "tiles": (
            {
                "origin": tileset.origin,
                "tilejson_url": tilejson_url(request),
                "size_bytes": tileset.size_bytes,
                "tile_count": tileset.tile_count,
                "minzoom": tileset.minzoom,
                "maxzoom": tileset.maxzoom,
                "bounds": tileset.bounds,
                "attribution": tileset.attribution,
                "updated_at": tileset.updated_at,
            }
            if tileset
            else None
        ),
        "download": _job(tiles.latest_download()),
        "limits": {
            "max_tiles": tiles.MAX_TILES,
            "max_bytes": tiles.MAX_BYTES,
            "max_zoom": tiles.MAX_ZOOM,
            "max_upload_bytes": settings.LIMEN_TILES_MAX_UPLOAD_MB * MB,
        },
        "remote_tile_url": settings.LIMEN_TILE_URL,
        "tiles_file": str(tiles.tiles_path()),
    }


def _download_running() -> bool:
    job = tiles.latest_download()
    return (
        job is not None
        and job.status == TileDownload.RUNNING
        and not tiles.is_stale(job)
    )


@locality_router.get("", response=LocalityOut)
def get_locality(request):
    return _payload(request)


@locality_router.put("", response={200: LocalityOut, 400: ErrorOut})
def save_locality(request, payload: LocalityIn):
    slugs = [city.slug for city in payload.cities]
    if len(set(slugs)) != len(slugs):
        return 400, {"detail": "duplicate_slug"}
    if payload.default_city and payload.default_city not in slugs:
        return 400, {"detail": "unknown_default"}
    default = payload.default_city or (slugs[0] if slugs else "")
    with transaction.atomic():
        City.objects.all().delete()
        City.objects.bulk_create(
            City(
                slug=city.slug,
                name=city.name.strip(),
                country_code=city.country_code.upper(),
                center_lng=city.center_lng,
                center_lat=city.center_lat,
                zoom=city.zoom,
                bounds_km=city.bounds_km,
                is_default=city.slug == default,
                position=position,
            )
            for position, city in enumerate(payload.cities)
        )
    return 200, _payload(request)


@locality_router.get(
    "/search", response={200: GeocodeOut, 400: ErrorOut, 502: ErrorOut}
)
def search_cities(request, q: str = "", lang: str = "en"):
    """Search for a place by name. Run when the operator submits the search,
    never while typing: see server/geocode.py for the usage policy."""
    query = q.strip()
    if not 2 <= len(query) <= 200:
        return 400, {"detail": "invalid_query"}
    language = lang if lang.isalpha() and len(lang) == 2 else "en"
    try:
        results = geocode.search(query, language)
    except (tiles.DownloadError, urllib.error.URLError, TimeoutError, ValueError):
        return 502, {"detail": "geocoder_unreachable"}
    return 200, {"results": results}


@locality_router.post(
    "/tiles/download", response={202: TileDownloadOut, 400: ErrorOut, 409: ErrorOut}
)
def start_tile_download(request):
    cities, _, _ = catalog()
    try:
        job = tiles.start_download(request.auth, cities)
    except tiles.DownloadError as exc:
        return 400, {"detail": str(exc)}
    except tiles.DownloadBusy:
        return 409, {"detail": "download_running"}
    job.refresh_from_db()
    return 202, _job(job)


@locality_router.get("/tiles/download", response={200: TileDownloadOut, 404: ErrorOut})
def get_tile_download(request):
    job = tiles.latest_download()
    if job is None:
        return 404, {"detail": "not_found"}
    return 200, _job(job)


@locality_router.post(
    "/tiles", response={200: LocalityOut, 400: ErrorOut, 409: ErrorOut}
)
def upload_tiles(request, file: File[UploadedFile]):
    if file.size > settings.LIMEN_TILES_MAX_UPLOAD_MB * MB:
        return 400, {"detail": "too_large"}
    if _download_running():
        return 409, {"detail": "download_running"}
    # Large uploads already sit in a temporary file; small ones are in
    # memory and need one to be opened as a database.
    if hasattr(file, "temporary_file_path"):
        return _install(request, Path(file.temporary_file_path()))
    with tempfile.NamedTemporaryFile(suffix=".mbtiles") as handle:
        for chunk in file.chunks():
            handle.write(chunk)
        handle.flush()
        return _install(request, Path(handle.name))


def _install(request, path: Path):
    try:
        tiles.check_upload(path)
    except tiles.TilesetError as exc:
        return 400, {"detail": str(exc)}
    tiles.install_upload(path)
    return 200, _payload(request)


@locality_router.delete("/tiles", response={200: LocalityOut, 409: ErrorOut})
def delete_tiles(request):
    if _download_running():
        return 409, {"detail": "download_running"}
    tiles.remove_tileset()
    return 200, _payload(request)
