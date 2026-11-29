"""Server identity — Router mounted at /api/server from config/urls.py.

Public and cookie-free, deliberately: this is the first request a mobile
client makes, before it has any credentials or even knows what it is talking
to. Same auth shape as the public layouts GET.

Why this exists: the Flutter app ships centrally and connects to whichever
Limen server the user names, the way a Mastodon client connects to a server.
It therefore cannot compile in a city list, a tile host or a default locale —
it asks.
"""

from django.conf import settings
from django.http import HttpResponse
from django.urls import reverse
from ninja import File, Router, UploadedFile

from accounts.auth import superuser_auth
from accounts.schemas import ErrorOut

from .branding import ASSET_KINDS, BrandAssetError, content_hash, sniff_content_type
from .cities import catalog
from .models import BrandAsset, Branding
from .schemas import BrandingIn, BrandingOut, ServerInfoOut
from .tiles import tiles_path

router = Router(tags=["server"])

# Bump when a change would break a client that predates it. Clients compare
# this against the maximum they understand and refuse rather than guess.
API_VERSION = 1

SOFTWARE = "limen"


# Served with every asset. `sandbox` and `default-src 'none'` mean an SVG
# opened directly (not through <img>) can run nothing and load nothing;
# nosniff stops a browser second-guessing the type.
ASSET_CSP = "default-src 'none'; style-src 'unsafe-inline'; sandbox"


def _asset_versions() -> dict[str, BrandAsset]:
    """Uploaded assets by kind, without their bytes."""
    return {asset.kind: asset for asset in BrandAsset.objects.defer("data")}


def _asset_url(asset: BrandAsset) -> str:
    # No file extension in the path, deliberately: a reverse proxy that caches
    # by extension (the nginx example in docs/DEPLOYMENT.md does) would take
    # /api/…/logo.svg away from the API and look for it on disk.
    path = reverse("api-1.0.0:server_brand_asset", kwargs={"kind": asset.kind})
    return f"{path}?v={asset.version}"


def _branding_payload(branding: Branding) -> dict:
    assets = _asset_versions()
    return {
        "name": branding.name,
        "description": branding.description,
        "primary_color": branding.primary_color,
        "secondary_color": branding.secondary_color,
        "neutral_color": branding.neutral_color,
        "palette": branding.palette,
        **{
            kind: (
                {
                    "url": _asset_url(assets[kind]),
                    "content_type": assets[kind].content_type,
                }
                if kind in assets
                else None
            )
            for kind in ASSET_KINDS
        },
        "defaults": {
            "name": settings.LIMEN_SERVER_NAME,
            "description": settings.LIMEN_SERVER_DESCRIPTION,
        },
        "updated_at": branding.updated_at,
    }


@router.get("", response=ServerInfoOut)
def get_server_info(request):
    """Who this deployment is, and how a client should configure itself."""
    cities, default, _ = catalog()
    branding = Branding.load()
    assets = _asset_versions()
    return {
        "software": SOFTWARE,
        "api_version": API_VERSION,
        # The panel's value when an operator set one, else this deployment's
        # environment.
        "name": branding.name or settings.LIMEN_SERVER_NAME,
        "description": branding.description or settings.LIMEN_SERVER_DESCRIPTION,
        "default_locale": settings.LIMEN_DEFAULT_LOCALE,
        "locales": settings.LIMEN_LOCALES,
        "cities": cities,
        "default_city": default,
        # This server's own tiles once /admin/locality has set them up,
        # otherwise the remote host it was configured with.
        "tile_url": (
            request.build_absolute_uri(reverse("api-1.0.0:tiles_tilejson"))
            if tiles_path().is_file()
            else settings.LIMEN_TILE_URL
        ),
        "signup": settings.LIMEN_SIGNUP,
        "branding": {
            "logo_url": _asset_url(assets["logo"]) if "logo" in assets else None,
            "favicon_url": (
                _asset_url(assets["favicon"]) if "favicon" in assets else None
            ),
            "colors": {
                "primary": branding.primary_color or None,
                "secondary": branding.secondary_color or None,
                "neutral": branding.neutral_color or None,
            },
            # The ramps those colours were generated into. Sent whole rather
            # than as the seeds alone so that no client has to carry the
            # generator, and so that two clients of the same deployment
            # cannot disagree about what its brand looks like.
            "palette": branding.palette,
        },
    }


# ---- branding --------------------------------------------------------------
# Reads of the editable state and every write are session + second factor
# + CSRF + superuser, like the layouts API. The assets themselves are public.


@router.get("/branding", auth=superuser_auth, response=BrandingOut)
def get_branding(request):
    return _branding_payload(Branding.load())


@router.put("/branding", auth=superuser_auth, response=BrandingOut)
def update_branding(request, payload: BrandingIn):
    branding = Branding.load()
    branding.name = payload.name.strip()
    branding.description = payload.description.strip()
    branding.primary_color = payload.primary_color.lower()
    branding.secondary_color = payload.secondary_color.lower()
    branding.neutral_color = payload.neutral_color.lower()
    # Already bounded and lowercased by BrandingIn.
    branding.palette = payload.palette
    branding.updated_by = request.auth
    branding.save()
    return _branding_payload(branding)


@router.get("/branding/{kind}", url_name="server_brand_asset", response={404: ErrorOut})
def get_brand_asset(request, kind: str):
    asset = BrandAsset.objects.filter(kind=kind).first()
    if asset is None:
        return 404, {"detail": "not_found"}
    response = HttpResponse(bytes(asset.data), content_type=asset.content_type)
    response["Content-Security-Policy"] = ASSET_CSP
    response["X-Content-Type-Options"] = "nosniff"
    # The URL carries the content hash, so a request for the current version
    # can be cached for good. An unversioned or stale request revalidates.
    if request.GET.get("v") == asset.version:
        response["Cache-Control"] = "public, max-age=31536000, immutable"
    else:
        response["Cache-Control"] = "no-cache"
    return response


@router.post(
    "/branding/{kind}",
    auth=superuser_auth,
    response={200: BrandingOut, 400: ErrorOut, 404: ErrorOut},
)
def upload_brand_asset(request, kind: str, file: File[UploadedFile]):
    if kind not in ASSET_KINDS:
        return 404, {"detail": "unknown_asset"}
    data = file.read()
    try:
        content_type = sniff_content_type(data)
    except BrandAssetError as exc:
        return 400, {"detail": str(exc)}
    BrandAsset.objects.update_or_create(
        kind=kind,
        defaults={
            "data": data,
            "content_type": content_type,
            "sha256": content_hash(data),
        },
    )
    return 200, _branding_payload(Branding.load())


@router.delete(
    "/branding/{kind}",
    auth=superuser_auth,
    response={200: BrandingOut, 404: ErrorOut},
)
def delete_brand_asset(request, kind: str):
    if kind not in ASSET_KINDS:
        return 404, {"detail": "unknown_asset"}
    BrandAsset.objects.filter(kind=kind).delete()
    return 200, _branding_payload(Branding.load())
