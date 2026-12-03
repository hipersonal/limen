"""Limen API settings. Development defaults to SQLite; PostgreSQL is optional.

Geographic search currently uses portable latitude/longitude columns and does
not require GeoDjango or PostGIS.
"""

import ipaddress
import os
from pathlib import Path

import dj_database_url
from django.core.exceptions import ImproperlyConfigured

BASE_DIR = Path(__file__).resolve().parent.parent

# Public by design: this string is in the repository, so it protects nothing.
# It exists only so `runserver` works with zero setup; the guard below refuses
# to boot a non-debug process on it.
_DEV_SECRET_KEY = "django-insecure-limen-dev-only-secret-key"
SECRET_KEY = os.environ.get("DJANGO_SECRET_KEY", _DEV_SECRET_KEY)

DEBUG = os.environ.get("DJANGO_DEBUG", "1") == "1"


def _env_list(name: str, default: str) -> list[str]:
    """Comma-separated env var to a list, blanks dropped."""
    raw = os.environ.get(name, default)
    return [item.strip() for item in raw.split(",") if item.strip()]


# Which hostnames this deployment answers to. Env-driven because the same
# image runs behind a domain, a private address, or localhost — and the
# mobile client reaches whichever of those the operator publishes. Django
# rejects any Host not listed here with a 400, which is the single most
# confusing failure to hit on a first deployment.
ALLOWED_HOSTS = _env_list("DJANGO_ALLOWED_HOSTS", "localhost,127.0.0.1")


# Misconfiguration should fail at boot with a sentence, not surface later as a
# debug page that leaks settings or sessions signed with a key everyone has.
# Anyone who clones this repo and deploys it without reading the docs lands
# here first, which is the point.
def _is_local_host(host: str) -> bool:
    """True for names and addresses that never face the open internet.

    Loopback, LAN and tailnet addresses all count: developing the mobile app
    against a laptop's private IP is the normal workflow, and it needs
    DEBUG on. Only a public domain or IP — or a wildcard — is refused.
    """
    host = host.strip("[]")
    if host == "localhost" or host.endswith(".localhost"):
        return True
    try:
        return not ipaddress.ip_address(host).is_global
    except ValueError:
        return False  # a domain name, or "*"


if not DEBUG and SECRET_KEY == _DEV_SECRET_KEY:
    raise ImproperlyConfigured(
        "DJANGO_SECRET_KEY must be set when DJANGO_DEBUG=0 — the built-in "
        "development key is public. Generate one with: "
        'python -c "import secrets; print(secrets.token_urlsafe(64))"'
    )
if DEBUG and not all(_is_local_host(host) for host in ALLOWED_HOSTS):
    raise ImproperlyConfigured(
        "DJANGO_DEBUG is on but DJANGO_ALLOWED_HOSTS names a public host. "
        "Debug mode serves detailed error pages and must not face a network. "
        "Set DJANGO_DEBUG=0 for a real deployment."
    )

# The Vite dev server proxies /api to this process, so requests are
# first-party; trusted origins cover the direct-origin fallback.
CSRF_TRUSTED_ORIGINS = _env_list(
    "DJANGO_CSRF_TRUSTED_ORIGINS",
    "http://localhost:5173,http://127.0.0.1:5173",
)

# Where invite links point (the SPA's registration route).
FRONTEND_ORIGIN = os.environ.get("FRONTEND_ORIGIN", "http://localhost:5173")

# ---------------------------------------------------------------------------
# Deployment identity — served by GET /api/server.
#
# The Flutter app is published centrally and connects to whichever Limen
# server the user names, so it cannot compile in any of this; it asks. Every
# value here is therefore what a redeployer changes to make the deployment
# theirs, and none of it may be hardcoded in a client.
#
# Name and description are defaults: operators can override them, along with
# the logo, favicon and brand colours, in /admin/design/branding (the
# server.Branding row). The defaults here name the software, not any one
# deployment.
# ---------------------------------------------------------------------------
LIMEN_SERVER_NAME = os.environ.get("LIMEN_SERVER_NAME", "Limen")
LIMEN_SERVER_DESCRIPTION = os.environ.get(
    "LIMEN_SERVER_DESCRIPTION", "A neighbourhood marketplace."
)
# The places this deployment covers: a JSON array of cities, so another
# country's deployment lists its own without touching the source. The default
# is the neutral example next to manage.py; see server/cities.py.
LIMEN_CITIES_FILE = os.environ.get(
    "LIMEN_CITIES_FILE", str(BASE_DIR / "cities.example.json")
)
# A slug from that file. Empty means the first city listed.
LIMEN_DEFAULT_CITY = os.environ.get("LIMEN_DEFAULT_CITY", "")
LIMEN_DEFAULT_LOCALE = os.environ.get("LIMEN_DEFAULT_LOCALE", "es")
# Authentication limits use the application database so they are shared by
# workers and browser sessions without requiring Redis. Configure only actual
# reverse-proxy networks here; untrusted X-Forwarded-For values are ignored.
LIMEN_TRUSTED_PROXY_CIDRS = _env_list("LIMEN_TRUSTED_PROXY_CIDRS", "")
LIMEN_MOBILE_TOKEN_TTL_DAYS = int(os.environ.get("LIMEN_MOBILE_TOKEN_TTL_DAYS", "30"))
if not 1 <= LIMEN_MOBILE_TOKEN_TTL_DAYS <= 90:
    raise ImproperlyConfigured("LIMEN_MOBILE_TOKEN_TTL_DAYS must be between 1 and 90")
LIMEN_ACTIVE_MOBILE_TOKENS_PER_MEMBER = int(
    os.environ.get("LIMEN_ACTIVE_MOBILE_TOKENS_PER_MEMBER", "10")
)
if not 1 <= LIMEN_ACTIVE_MOBILE_TOKENS_PER_MEMBER <= 50:
    raise ImproperlyConfigured(
        "LIMEN_ACTIVE_MOBILE_TOKENS_PER_MEMBER must be between 1 and 50"
    )
LIMEN_MEMBER_INVITES_PER_30_DAYS = int(
    os.environ.get("LIMEN_MEMBER_INVITES_PER_30_DAYS", "3")
)
if not 0 <= LIMEN_MEMBER_INVITES_PER_30_DAYS <= 50:
    raise ImproperlyConfigured(
        "LIMEN_MEMBER_INVITES_PER_30_DAYS must be between 0 and 50"
    )
try:
    for trusted_proxy_cidr in LIMEN_TRUSTED_PROXY_CIDRS:
        ipaddress.ip_network(trusted_proxy_cidr, strict=False)
except ValueError as exc:
    raise ImproperlyConfigured(
        "LIMEN_TRUSTED_PROXY_CIDRS must contain valid IP networks."
    ) from exc
LIMEN_LOGIN_FAILURES_PER_ACCOUNT = max(
    1, int(os.environ.get("LIMEN_LOGIN_FAILURES_PER_ACCOUNT", "10"))
)
LIMEN_LOGIN_FAILURES_PER_ADDRESS = max(
    1, int(os.environ.get("LIMEN_LOGIN_FAILURES_PER_ADDRESS", "30"))
)
LIMEN_LOGIN_RATE_WINDOW_SECONDS = max(
    1, int(os.environ.get("LIMEN_LOGIN_RATE_WINDOW_SECONDS", "900"))
)
LIMEN_REGISTRATION_FAILURES_PER_ADDRESS = max(
    1, int(os.environ.get("LIMEN_REGISTRATION_FAILURES_PER_ADDRESS", "20"))
)
LIMEN_REGISTRATION_RATE_WINDOW_SECONDS = max(
    1, int(os.environ.get("LIMEN_REGISTRATION_RATE_WINDOW_SECONDS", "3600"))
)
LIMEN_TOTP_FAILURES_PER_ACCOUNT = max(
    1, int(os.environ.get("LIMEN_TOTP_FAILURES_PER_ACCOUNT", "10"))
)
LIMEN_TOTP_FAILURES_PER_ADDRESS = max(
    1, int(os.environ.get("LIMEN_TOTP_FAILURES_PER_ADDRESS", "30"))
)
LIMEN_TOTP_RATE_WINDOW_SECONDS = max(
    1, int(os.environ.get("LIMEN_TOTP_RATE_WINDOW_SECONDS", "900"))
)
LIMEN_AUTH_BLOCK_SECONDS = max(
    1, int(os.environ.get("LIMEN_AUTH_BLOCK_SECONDS", "900"))
)
# Mirrors the dictionaries in apps/web/src/i18n/.
LIMEN_LOCALES = os.environ.get("LIMEN_LOCALES", "es,en").split(",")
# OpenFreeMap serves OSM data with no API key and can be self-hosted, which is
# why it is the default — a redeployer is never forced through a keyed vendor.
# It is also where /admin/locality downloads a city's tiles from.
LIMEN_TILE_URL = os.environ.get(
    "LIMEN_TILE_URL", "https://tiles.openfreemap.org/planet"
)
# This server's own map tiles: an MBTiles file of OpenMapTiles vector tiles,
# downloaded or uploaded in /admin/locality (or copied here by hand). While it
# exists, GET /api/server points clients at /api/tiles instead of
# LIMEN_TILE_URL. Keep it beside the database: outside the web root and
# writable by the service user.
LIMEN_TILES_FILE = os.environ.get("LIMEN_TILES_FILE", str(BASE_DIR / "tiles.mbtiles"))
# Largest tiles file /admin/locality accepts as an upload. A city is tens of
# MB; the reverse proxy's body-size limit has to allow it too.
LIMEN_TILES_MAX_UPLOAD_MB = int(os.environ.get("LIMEN_TILES_MAX_UPLOAD_MB", "512"))
# City search in /admin/locality. The public Nominatim instance's usage policy
# (https://operations.osmfoundation.org/policies/nominatim/) requires that an
# app can switch to another instance without a software update: this is that
# switch. Point it at your own Nominatim if you run one.
LIMEN_GEOCODER_URL = os.environ.get(
    "LIMEN_GEOCODER_URL", "https://nominatim.openstreetmap.org/search"
)
# Registration is invite-only today; advertised so a client can present the
# right signup path instead of guessing. Open signup is an unmade decision, so
# "invite" is the only mode implemented.
LIMEN_SIGNUP = os.environ.get("LIMEN_SIGNUP", "invite")

# Internal opportunity delivery stays in-app. These limits are deployment
# policy, so each independent community can adjust them without a code fork.
LIMEN_OPPORTUNITY_DAILY_LIMIT = max(
    0, int(os.environ.get("LIMEN_OPPORTUNITY_DAILY_LIMIT", "10"))
)
LIMEN_OPPORTUNITY_NEEDS_PER_DAY = max(
    0, int(os.environ.get("LIMEN_OPPORTUNITY_NEEDS_PER_DAY", "10"))
)
LIMEN_OPPORTUNITY_CAPACITIES_PER_DAY = max(
    0, int(os.environ.get("LIMEN_OPPORTUNITY_CAPACITIES_PER_DAY", "10"))
)
LIMEN_OPPORTUNITY_MESSAGES_PER_HOUR = max(
    0, int(os.environ.get("LIMEN_OPPORTUNITY_MESSAGES_PER_HOUR", "20"))
)
LIMEN_OPPORTUNITY_INTERESTS_PER_MEMBER = max(
    1, int(os.environ.get("LIMEN_OPPORTUNITY_INTERESTS_PER_MEMBER", "20"))
)
LIMEN_BARTER_MESSAGES_PER_HOUR = max(
    0, int(os.environ.get("LIMEN_BARTER_MESSAGES_PER_HOUR", "20"))
)
LIMEN_LISTING_REPORTS_PER_DAY = max(
    0, int(os.environ.get("LIMEN_LISTING_REPORTS_PER_DAY", "5"))
)

INSTALLED_APPS = [
    # django.contrib.admin with its site replaced: no password-only login, and
    # the second factor is required. See config/admin_site.py.
    "config.apps.LimenAdminConfig",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "accounts",
    "layouts",
    "listings",
    "server",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "listings.upload_limits.ListingUploadLimitMiddleware",
    # WhiteNoise serves Django's own admin static in-process, so nginx needs
    # no rule for /static — one less thing to keep in sync on deploy.
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "accounts.middleware.SQLiteSessionLockRetryMiddleware",
    "accounts.middleware.AuthenticatedApiNoStoreMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"

DATABASES = {
    "default": dj_database_url.config(
        default=f"sqlite:///{BASE_DIR / 'db.sqlite3'}",
    )
}

AUTH_USER_MODEL = "accounts.User"

AUTH_PASSWORD_VALIDATORS = [
    {
        "NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"
    },
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

SESSION_COOKIE_SAMESITE = "Lax"
SESSION_COOKIE_HTTPONLY = True
CSRF_COOKIE_SAMESITE = "Lax"

LANGUAGE_CODE = "en-us"
TIME_ZONE = "UTC"
USE_I18N = True
USE_TZ = True

STATIC_URL = "static/"
STATIC_ROOT = os.environ.get("DJANGO_STATIC_ROOT", str(BASE_DIR / "staticfiles"))

# Behind nginx-terminated TLS, Django must be told the original scheme or it
# builds http:// URLs and marks secure cookies as insecure.
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
SECURE_HSTS_SECONDS = int(
    os.environ.get("DJANGO_SECURE_HSTS_SECONDS", "0" if DEBUG else "31536000")
)
if SECURE_HSTS_SECONDS < 0:
    raise ImproperlyConfigured("DJANGO_SECURE_HSTS_SECONDS cannot be negative")
SECURE_HSTS_INCLUDE_SUBDOMAINS = False
SECURE_HSTS_PRELOAD = False
if not DEBUG:
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"
