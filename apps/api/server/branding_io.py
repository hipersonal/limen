"""Branding as a file: the Branding row and its two assets, to JSON and back.

A deployment's identity lives in its database, which makes it the one part of
a marketplace that a fresh deploy does not get from git. This is how an
instance carries it across: ``branding_export`` writes the file, the instance
keeps it in its own repository (Limen never edits it), and ``branding_import``
restores it on a new server.

The file is data from outside the process, so the import checks it as strictly
as the panel checks an upload: the fields and palette go through the same
``BrandingIn`` the PUT endpoint uses, and each asset is sniffed by its bytes,
never by what the file claims about itself.
"""

import base64
import binascii
from dataclasses import dataclass

from django.db import transaction
from pydantic import ValidationError

from .branding import ASSET_KINDS, BrandAssetError, content_hash, sniff_content_type
from .models import BrandAsset, Branding
from .schemas import BrandingIn

FORMAT = "limen-branding"
VERSION = 1

# The fields that BrandingIn owns, in the order the file lists them.
_FIELDS = (
    "name",
    "description",
    "primary_color",
    "secondary_color",
    "neutral_color",
    "palette",
)


class BrandingFileError(ValueError):
    """The file cannot be imported. The message says why, for a person."""


@dataclass
class ImportSummary:
    fields: BrandingIn
    assets: dict[str, tuple[bytes, str]]


def export_branding() -> dict:
    branding = Branding.load()
    assets = {
        asset.kind: {
            "content_type": asset.content_type,
            "data": base64.b64encode(bytes(asset.data)).decode("ascii"),
        }
        for asset in BrandAsset.objects.filter(kind__in=ASSET_KINDS)
    }
    return {
        "format": FORMAT,
        "version": VERSION,
        "branding": {field: getattr(branding, field) for field in _FIELDS},
        "assets": assets,
    }


def parse_branding(document: object) -> ImportSummary:
    """Check a decoded file without touching the database."""
    if not isinstance(document, dict) or document.get("format") != FORMAT:
        raise BrandingFileError("This is not a Limen branding file.")
    if document.get("version") != VERSION:
        raise BrandingFileError(
            f"Branding file version {document.get('version')!r} is not supported "
            f"(this Limen reads version {VERSION})."
        )

    values = document.get("branding")
    if not isinstance(values, dict):
        raise BrandingFileError("The file has no 'branding' section.")
    unknown = set(values) - set(_FIELDS)
    if unknown:
        raise BrandingFileError(
            f"Unknown branding fields: {', '.join(sorted(unknown))}."
        )
    try:
        fields = BrandingIn.model_validate(values)
    except ValidationError as error:
        first = error.errors()[0]
        where = ".".join(str(part) for part in first["loc"]) or "branding"
        raise BrandingFileError(f"Invalid {where}: {first['msg']}") from error

    raw_assets = document.get("assets", {})
    if not isinstance(raw_assets, dict):
        raise BrandingFileError("'assets' must be an object.")
    assets: dict[str, tuple[bytes, str]] = {}
    for kind, entry in raw_assets.items():
        if kind not in ASSET_KINDS:
            raise BrandingFileError(f"Unknown asset {kind!r}.")
        if not isinstance(entry, dict) or not isinstance(entry.get("data"), str):
            raise BrandingFileError(f"Asset {kind!r} has no data.")
        try:
            data = base64.b64decode(entry["data"], validate=True)
            content_type = sniff_content_type(data)
        except (binascii.Error, ValueError) as error:
            # BrandAssetError is a ValueError, and carries the API's code.
            reason = str(error) if isinstance(error, BrandAssetError) else "not base64"
            raise BrandingFileError(
                f"Asset {kind!r} is not usable: {reason}."
            ) from error
        assets[kind] = (data, content_type)
    return ImportSummary(fields=fields, assets=assets)


def import_branding(document: object) -> ImportSummary:
    """Replace this deployment's branding with the file's, atomically.

    The file is the whole truth: an asset it does not carry is removed, so the
    result is the same server the file was exported from.
    """
    summary = parse_branding(document)
    with transaction.atomic():
        branding = Branding.load()
        branding.name = summary.fields.name.strip()
        branding.description = summary.fields.description.strip()
        branding.primary_color = summary.fields.primary_color.lower()
        branding.secondary_color = summary.fields.secondary_color.lower()
        branding.neutral_color = summary.fields.neutral_color.lower()
        branding.palette = summary.fields.palette
        branding.updated_by = None
        branding.save()
        BrandAsset.objects.exclude(kind__in=summary.assets).delete()
        for kind, (data, content_type) in summary.assets.items():
            BrandAsset.objects.update_or_create(
                kind=kind,
                defaults={
                    "data": data,
                    "content_type": content_type,
                    "sha256": content_hash(data),
                },
            )
    return summary
