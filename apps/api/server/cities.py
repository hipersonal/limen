"""The places a deployment covers, read from a JSON file.

A city catalog is configuration, not code: someone redeploying Limen in another
country lists their own places without editing the source. ``LIMEN_CITIES_FILE``
names the file; unset, the neutral example beside ``manage.py`` is used so a
fresh checkout runs with no setup. Each entry has the shape of
``ServerCityOut`` (see ``cities.example.json``).

The file is read once per process, like every other ``LIMEN_*`` setting, so
editing it takes a restart. ``server.checks`` runs the same validation under
``manage.py check``, so a typo fails with a sentence instead of as a 500 on the
first request a mobile client makes.

Operators can also set the cities in /admin/locality. Those rows (the
``City`` model) take precedence; the file is the fallback while there are
none, so a fresh install still has a catalog before anyone signs in.
"""

import json
from functools import lru_cache

from django.conf import settings
from django.core.exceptions import ImproperlyConfigured
from pydantic import ValidationError

from .models import City
from .schemas import ServerCityOut


def _fail(path: str, problem: str) -> ImproperlyConfigured:
    return ImproperlyConfigured(f"LIMEN_CITIES_FILE ({path}): {problem}")


@lru_cache
def _read(path: str) -> tuple[ServerCityOut, ...]:
    try:
        with open(path, encoding="utf-8") as handle:
            raw = json.load(handle)
    except OSError as exc:
        raise _fail(path, f"cannot be read ({exc.strerror}).") from exc
    except json.JSONDecodeError as exc:
        raise _fail(path, f"is not valid JSON ({exc}).") from exc

    if not isinstance(raw, list) or not raw:
        raise _fail(path, "must be a non-empty JSON array of cities.")

    cities = []
    for position, entry in enumerate(raw, start=1):
        try:
            city = ServerCityOut.model_validate(entry)
        except ValidationError as exc:
            problems = "; ".join(
                f"{'.'.join(map(str, error['loc'])) or 'value'}: {error['msg']}"
                for error in exc.errors()
            )
            raise _fail(path, f"city #{position} is invalid — {problems}.") from exc
        if not -90 <= city.center_lat <= 90 or not -180 <= city.center_lng <= 180:
            raise _fail(
                path,
                f"city {city.slug!r} has a centre off the globe "
                f"(lat {city.center_lat}, lng {city.center_lng}); "
                "was the order swapped?",
            )
        cities.append(city)

    slugs = [city.slug for city in cities]
    repeated = sorted({slug for slug in slugs if slugs.count(slug) > 1})
    if repeated:
        raise _fail(path, f"slugs must be unique; repeated: {', '.join(repeated)}.")
    return tuple(cities)


def load_cities() -> list[ServerCityOut]:
    """The configured catalog, validated. Raises ImproperlyConfigured."""
    return list(_read(str(settings.LIMEN_CITIES_FILE)))


def default_city(cities: list[ServerCityOut]) -> str:
    """The slug clients open on: ``LIMEN_DEFAULT_CITY`` when it names a listed
    city, otherwise the first one. A default nothing covers would point the map
    at nowhere."""
    slugs = [city.slug for city in cities]
    wanted = settings.LIMEN_DEFAULT_CITY
    return wanted if wanted in slugs else slugs[0]


def catalog() -> tuple[list[ServerCityOut], str, str]:
    """The cities clients are told about, the slug they open on, and where
    both came from: ``"panel"`` (set in /admin/locality) or ``"file"``."""
    rows = list(City.objects.all())
    if rows:
        cities = [
            ServerCityOut(
                slug=row.slug,
                name=row.name,
                country_code=row.country_code,
                center_lng=row.center_lng,
                center_lat=row.center_lat,
                zoom=row.zoom,
                bounds_km=row.bounds_km,
            )
            for row in rows
        ]
        default = next((row.slug for row in rows if row.is_default), rows[0].slug)
        return cities, default, "panel"
    cities = load_cities()
    return cities, default_city(cities), "file"
