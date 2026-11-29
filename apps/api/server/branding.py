"""Validation for what /admin/design/branding stores: uploaded assets and the
tonal palettes generated from the key colours.

Assets are PNG or SVG only, and the type is decided by the file's bytes, never
by its name or the browser's claimed content type, both of which the uploader
controls.

SVG is a document format that can carry scripts, so it is checked twice. Here,
uploads with scripts, event handlers or entity declarations are refused. When
served, the response carries a sandboxing Content-Security-Policy (see
api.py), so even an SVG that slipped past this check cannot run anything
when opened directly. As an <img>, browsers never run SVG scripts at all.
"""

import hashlib
import re
from xml.etree import ElementTree

ASSET_KINDS = ("logo", "favicon")

# Generous for a logo, small enough that the database copy stays cheap.
MAX_ASSET_BYTES = 512 * 1024

PNG_SIGNATURE = b"\x89PNG\r\n\x1a\n"

# Elements that execute, or embed something that can.
_UNSAFE_SVG_ELEMENTS = {"script", "foreignobject", "iframe", "embed", "object"}


class BrandAssetError(ValueError):
    """Carries the API's error code (``detail``) as its message."""


def _local_name(qualified: str) -> str:
    """'{http://www.w3.org/2000/svg}svg' -> 'svg'."""
    return qualified.rsplit("}", 1)[-1].lower()


def _check_svg(data: bytes) -> None:
    lowered = data.lower()
    # Entity declarations are how XML bombs and external-entity reads work.
    # A logo never needs one.
    if b"<!doctype" in lowered or b"<!entity" in lowered:
        raise BrandAssetError("unsafe_svg")
    try:
        root = ElementTree.fromstring(data)
    except ElementTree.ParseError:
        raise BrandAssetError("unsupported_type") from None
    if _local_name(root.tag) != "svg":
        raise BrandAssetError("unsupported_type")
    for element in root.iter():
        if _local_name(element.tag) in _UNSAFE_SVG_ELEMENTS:
            raise BrandAssetError("unsafe_svg")
        for attribute, value in element.attrib.items():
            name = _local_name(attribute)
            if name.startswith("on"):
                raise BrandAssetError("unsafe_svg")
            if name == "href" and value.strip().lower().startswith("javascript:"):
                raise BrandAssetError("unsafe_svg")


def sniff_content_type(data: bytes) -> str:
    """The asset's content type, or BrandAssetError with the reason."""
    if not data:
        raise BrandAssetError("empty_file")
    if len(data) > MAX_ASSET_BYTES:
        raise BrandAssetError("too_large")
    if data.startswith(PNG_SIGNATURE):
        return "image/png"
    stripped = data.lstrip(b"\xef\xbb\xbf \t\r\n")
    if stripped.startswith(b"<"):
        _check_svg(data)
        return "image/svg+xml"
    raise BrandAssetError("unsupported_type")


def content_hash(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


# ---- generated palettes ------------------------------------------------------
# The tonal palettes /admin/design/branding generates from the key colours.
#
# The design system owns which families exist and which tones each one
# declares (packages/ui/tokens/primitive/color.json, read by
# packages/ui/src/lib/palette.ts). This server deliberately does NOT keep a
# copy of those lists: it would be a second source of truth for the same
# tokens, and it would reject a palette every time the design system gained a
# tone until someone remembered to update it here too.
#
# What this server owns is the bound. A stored palette is served to every
# client by the public GET /api/server and applied by them as CSS custom
# properties and as Flutter colours, so it is checked to be nothing but a
# small, flat map of names to #rrggbb. Clients drop families and tones they do
# not recognise on top of this (see parsePalette in palette.ts).

PALETTE_COLOR = re.compile(r"^#[0-9a-fA-F]{6}$")

# A family name as the token pipeline emits it, e.g. "neutral-variant".
PALETTE_FAMILY = re.compile(r"^[a-z][a-z0-9]*(-[a-z0-9]+)*$")
PALETTE_FAMILY_MAX_LENGTH = 24

# A tone is a CIE lightness, so 0-100. Written without leading zeros, which
# is how both the token JSON and the generator key them.
PALETTE_TONE = re.compile(r"^(0|[1-9][0-9]?|100)$")

# Headroom over the design system's six families and its longest ramp
# (neutral, 24 tones), so a palette gaining a family or a few elevation
# stops needs no change here.
MAX_PALETTE_FAMILIES = 16
MAX_PALETTE_TONES = 48


class PaletteError(ValueError):
    """Carries the API's error code (``detail``) as its message."""


def validate_palette(raw: object) -> dict[str, dict[str, str]]:
    """A stored-ready palette, or PaletteError with the reason.

    Colours are lowercased so a palette compares equal however the client
    that generated it cased its hex.
    """
    if not isinstance(raw, dict):
        raise PaletteError("palette_invalid")
    if len(raw) > MAX_PALETTE_FAMILIES:
        raise PaletteError("palette_too_large")
    palette: dict[str, dict[str, str]] = {}
    for family, ramp in raw.items():
        if (
            not isinstance(family, str)
            or len(family) > PALETTE_FAMILY_MAX_LENGTH
            or not PALETTE_FAMILY.match(family)
        ):
            raise PaletteError("palette_invalid")
        if not isinstance(ramp, dict):
            raise PaletteError("palette_invalid")
        if len(ramp) > MAX_PALETTE_TONES:
            raise PaletteError("palette_too_large")
        tones: dict[str, str] = {}
        for tone, color in ramp.items():
            if not isinstance(tone, str) or not PALETTE_TONE.match(tone):
                raise PaletteError("palette_invalid")
            if not isinstance(color, str) or not PALETTE_COLOR.match(color):
                raise PaletteError("palette_invalid")
            tones[tone] = color.lower()
        palette[family] = tones
    return palette
