"""Server identity contract.

Typed schemas rather than a loose dict on purpose: this endpoint lands in
/api/openapi.json, which the Flutter Dart client is generated from — an
untyped passthrough would degrade that client to ``Map<String, dynamic>``.
Same reasoning as layouts/schemas.py.
"""

from datetime import datetime

from ninja import Schema
from pydantic import Field, field_validator

from .branding import PaletteError, validate_palette

# A colour is #rrggbb, or blank for "keep the design system's palette".
HEX_COLOR = r"^(#[0-9a-fA-F]{6})?$"


class ServerCityOut(Schema):
    """One place this server covers.

    Mirrors apps/web/src/data/cities.ts and apps/flutter/lib/data/cities.dart,
    which are currently the same data written twice with no server copy. This
    endpoint makes the server the source of truth; both fixtures become
    fallbacks. Fields are split rather than a coordinate pair to avoid
    lng/lat order slips, matching both fixtures.
    """

    slug: str
    name: str
    country_code: str
    center_lng: float
    center_lat: float
    zoom: float
    # ~km box around the centre. A UX constraint, not a data one — the tiles
    # are worldwide. Clients compute the actual bounds.
    bounds_km: float = 50.0


class BrandColorsOut(Schema):
    """Key colours for the primary, secondary and neutral tonal palettes.
    ``null`` means the operator kept the design system's own."""

    primary: str | None = None
    secondary: str | None = None
    neutral: str | None = None


# A palette is {family: {tone: "#rrggbb"}}. A map rather than named fields
# because which families and tones exist is the design system's to decide,
# not this contract's — see server/branding.py. This is the one place the
# file's "typed, never a loose dict" rule gives way, and the Dart client
# does land on Map<String, dynamic> as a result; the mobile client bounds it
# into a real type on arrival (BrandPalette in state/server_connection.dart),
# which is where the family and tone lists are known anyway.
PaletteMap = dict[str, dict[str, str]]


class PublicBrandingOut(Schema):
    """What a client needs to present itself as this server. Asset URLs are
    paths on this server, versioned by content, so they can be cached
    indefinitely; ``null`` means none was uploaded."""

    logo_url: str | None = None
    favicon_url: str | None = None
    colors: BrandColorsOut
    # The tonal palettes generated from ``colors``. Empty when the operator
    # has generated none, which is when a client keeps the design system's
    # own. Clients drop families and tones they do not recognise.
    palette: PaletteMap = Field(default_factory=dict)


class ServerInfoOut(Schema):
    """Everything a client needs to configure itself against this deployment.

    ``software`` and ``api_version`` are the HANDSHAKE. A client typing an
    address needs to distinguish a Limen server from any URL that happens to
    return 200 with JSON, and needs to refuse a server whose contract it does
    not understand. Without these two fields a typo half-connects.
    """

    software: str
    api_version: int
    name: str
    description: str
    default_locale: str
    locales: list[str]
    cities: list[ServerCityOut]
    default_city: str
    tile_url: str
    signup: str
    # Always sent by this version. Optional in the contract because the mobile
    # client ships centrally and must still connect to servers that predate it.
    branding: PublicBrandingOut | None = None


# ---- branding (superuser) ----------------------------------------------------


class BrandAssetOut(Schema):
    url: str
    content_type: str


class BrandingDefaultsOut(Schema):
    """What a blank field falls back to: this deployment's environment."""

    name: str
    description: str


class BrandingOut(Schema):
    """The editable state. Blank strings mean "use the default", which is
    what the panel shows as each field's placeholder."""

    name: str
    description: str
    primary_color: str
    secondary_color: str
    neutral_color: str
    palette: PaletteMap = Field(default_factory=dict)
    logo: BrandAssetOut | None = None
    favicon: BrandAssetOut | None = None
    defaults: BrandingDefaultsOut
    updated_at: datetime | None = None


class BrandingIn(Schema):
    name: str = Field(default="", max_length=80)
    description: str = Field(default="", max_length=280)
    primary_color: str = Field(default="", pattern=HEX_COLOR)
    secondary_color: str = Field(default="", pattern=HEX_COLOR)
    neutral_color: str = Field(default="", pattern=HEX_COLOR)
    # Generated in the panel from the three colours above. Bounded here
    # because it is stored and then served to every client: the structure is
    # checked, the colours are checked, and the whole thing is kept small.
    palette: PaletteMap = Field(default_factory=dict)

    @field_validator("palette")
    @classmethod
    def _bound_palette(cls, value: PaletteMap) -> PaletteMap:
        try:
            return validate_palette(value)
        except PaletteError as error:
            raise ValueError(str(error)) from error


# ---- locality (superuser) ----------------------------------------------------


class CityIn(Schema):
    slug: str = Field(pattern=r"^[a-z0-9]([a-z0-9-]{0,38}[a-z0-9])?$")
    name: str = Field(min_length=1, max_length=120)
    # ISO 3166-1 alpha-2, or blank when the search did not say.
    country_code: str = Field(default="", pattern=r"^([A-Za-z]{2})?$")
    center_lng: float = Field(ge=-180, le=180)
    # Web Mercator stops at ±85°; a centre beyond it cannot be shown.
    center_lat: float = Field(ge=-85, le=85)
    zoom: float = Field(ge=0, le=20)
    bounds_km: float = Field(gt=0, le=200)


class LocalityIn(Schema):
    """The whole catalog, replacing what the panel saved before. An empty
    list hands the catalog back to LIMEN_CITIES_FILE."""

    cities: list[CityIn] = Field(max_length=20)
    default_city: str = ""


class TilesetOut(Schema):
    """The tiles this server serves itself. ``origin`` is ``download`` when it
    fetched them, ``file`` when an operator provided the file."""

    origin: str
    tilejson_url: str
    size_bytes: int
    tile_count: int
    minzoom: int
    maxzoom: int
    bounds: list[float] | None = None
    attribution: str
    updated_at: datetime


class TileDownloadOut(Schema):
    """``status`` is running, done, failed or interrupted (its process
    stopped). ``error`` is a code: too_many_tiles, too_large,
    source_unreachable, interrupted or unexpected."""

    id: int
    status: str
    tiles_total: int
    tiles_done: int
    bytes_done: int
    error: str
    started_at: datetime
    finished_at: datetime | None = None


class TileLimitsOut(Schema):
    """OpenFreeMap's offline-download terms, and this server's upload cap."""

    max_tiles: int
    max_bytes: int
    max_zoom: int
    max_upload_bytes: int


class LocalityOut(Schema):
    cities: list[ServerCityOut]
    default_city: str
    # "panel" once saved here; "file" while LIMEN_CITIES_FILE supplies them.
    source: str
    tiles: TilesetOut | None = None
    download: TileDownloadOut | None = None
    limits: TileLimitsOut
    # Where clients load tiles from while this server has none of its own.
    remote_tile_url: str
    # Where the tiles file lives on the server, for copying one in by hand.
    tiles_file: str


class GeocodeResultOut(Schema):
    name: str
    label: str
    country_code: str
    center_lng: float
    center_lat: float
    # Half-width of the place's own extent, within one download's reach.
    bounds_km: float


class GeocodeOut(Schema):
    results: list[GeocodeResultOut]
