"""System checks for the deployment identity, run by ``manage.py check`` (and
by ``migrate``, ``runserver`` and the test runner).

gunicorn runs no checks, so a broken catalog would otherwise only show up as a
500 from the first ``GET /api/server``. ``check --deploy`` is already part of
the deployment guide; this makes it cover the city catalog too.
"""

from django.conf import settings
from django.core.checks import Error, register
from django.core.exceptions import ImproperlyConfigured

from .cities import load_cities


@register()
def check_city_catalog(app_configs, **kwargs):
    try:
        cities = load_cities()
    except ImproperlyConfigured as exc:
        return [Error(str(exc), id="server.E001")]

    wanted = settings.LIMEN_DEFAULT_CITY
    slugs = [city.slug for city in cities]
    if wanted and wanted not in slugs:
        return [
            Error(
                f"LIMEN_DEFAULT_CITY is {wanted!r}, which is not in the city "
                f"catalog ({', '.join(slugs)}).",
                hint="Name one of the listed slugs, or leave it empty to open "
                "on the first city.",
                id="server.E002",
            )
        ]
    return []
