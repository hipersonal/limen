"""City search for /admin/locality, through Nominatim.

The public instance's usage policy
(https://operations.osmfoundation.org/policies/nominatim/) shapes all of this:
a search runs only when an operator submits the form (never as they type),
goes out from this server under a User-Agent naming the application, is
cached, and requests from this process are spaced at least a second apart.
LIMEN_GEOCODER_URL switches to another Nominatim instance without a code
change, which the policy also requires.
"""

import hashlib
import math
import threading
import time
from urllib.parse import urlencode

from django.conf import settings
from django.core.cache import cache

from .tiles import fetch_json

CACHE_SECONDS = 24 * 60 * 60
MIN_INTERVAL = 1.0
MAX_RESULTS = 6

# The area a new city starts with, as a half-width in km: its own extent,
# within what a single tile download can cover.
MIN_AREA_KM = 2.0
MAX_AREA_KM = 40.0

_lock = threading.Lock()
_last_request = 0.0


def _area_km(south: float, north: float, west: float, east: float) -> float:
    mid = math.radians((south + north) / 2)
    height = (north - south) * 111.32
    width = (east - west) * 111.32 * math.cos(mid)
    half = max(height, width) / 2
    return round(min(MAX_AREA_KM, max(MIN_AREA_KM, half)), 1)


def _result(item: dict) -> dict | None:
    try:
        lat = float(item["lat"])
        lng = float(item["lon"])
        south, north, west, east = (float(v) for v in item["boundingbox"])
    except (KeyError, TypeError, ValueError):
        return None
    address = item.get("address") or {}
    label = item.get("display_name") or ""
    return {
        "name": item.get("name") or label.split(",")[0].strip(),
        "label": label,
        "country_code": (address.get("country_code") or "").upper()[:2],
        "center_lng": lng,
        "center_lat": lat,
        "bounds_km": _area_km(south, north, west, east),
    }


def search(query: str, language: str) -> list[dict]:
    global _last_request

    query = " ".join(query.split())
    key = (
        "geocode:"
        + hashlib.sha256(f"{language}\n{query.casefold()}".encode()).hexdigest()
    )
    cached = cache.get(key)
    if cached is not None:
        return cached

    params = urlencode(
        {
            "q": query,
            "format": "jsonv2",
            "addressdetails": 1,
            "limit": MAX_RESULTS,
            "accept-language": language,
        }
    )
    with _lock:
        wait = MIN_INTERVAL - (time.monotonic() - _last_request)
        if wait > 0:
            time.sleep(wait)
        try:
            items = fetch_json(f"{settings.LIMEN_GEOCODER_URL}?{params}")
        finally:
            _last_request = time.monotonic()

    results = [result for item in items if (result := _result(item))]
    cache.set(key, results, CACHE_SECONDS)
    return results
