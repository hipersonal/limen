"""Server-side validation of a new listing.

A client is never trusted to have checked. Each failure is a short snake_case
code (``accounts.schemas.ErrorOut.detail``), so a client can show its own copy.
"""

import re
from decimal import Decimal, InvalidOperation

from server.cities import catalog

from .models import Listing, ListingCategory
from .schemas import ListingIn

TITLE_MAX = 60
DESCRIPTION_MAX = 400
PICKUP_MAX = 120
SERVICE_DETAILS_MAX = 240
TAG_MAX = 30
TAGS_MAX = 8
PRICE_MAX = Decimal("9999999999.99")

_SLUG = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")


class ListingError(ValueError):
    """Carries the API's error code (``detail``) as its message."""


def clean(
    payload: ListingIn,
    *,
    allow_inactive_category: bool = False,
    allowed_inactive_categories: set[str] | None = None,
) -> dict:
    """The model fields for a valid listing, or ListingError with the reason."""
    title = payload.title.strip()
    if not title:
        raise ListingError("title_required")
    if len(title) > TITLE_MAX:
        raise ListingError("title_too_long")

    if payload.kind not in Listing.Kind.values:
        raise ListingError("invalid_listing_kind")

    category = payload.category.strip()
    if not category or len(category) > 40 or not _SLUG.match(category):
        raise ListingError("invalid_category")

    allowed_inactive_categories = allowed_inactive_categories or set()
    submitted_categories = payload.categories
    if submitted_categories is None:
        submitted_categories = sorted(allowed_inactive_categories or {category})
    if len(submitted_categories) > 10:
        raise ListingError("too_many_categories")
    categories = list(
        dict.fromkeys([category, *(value.strip() for value in submitted_categories)])
    )
    if len(categories) > 10:
        raise ListingError("too_many_categories")
    if any(not slug or len(slug) > 40 or not _SLUG.match(slug) for slug in categories):
        raise ListingError("invalid_category")
    active_categories = set(
        ListingCategory.objects.filter(slug__in=categories, is_active=True).values_list(
            "slug", flat=True
        )
    )
    for slug in categories:
        if slug not in active_categories and not (
            (allow_inactive_category and slug == category)
            or slug in allowed_inactive_categories
        ):
            raise ListingError("invalid_category")

    tags: list[str] = []
    for tag in payload.tags:
        tag = tag.strip()
        if not tag:
            continue
        if len(tag) > TAG_MAX or not _SLUG.match(tag):
            raise ListingError("invalid_tag")
        if tag not in tags:
            tags.append(tag)
    if len(tags) > TAGS_MAX:
        raise ListingError("too_many_tags")

    if payload.mode not in Listing.Mode.values:
        raise ListingError("invalid_mode")
    price = _clean_price(payload.price, payload.mode)

    if payload.availability not in Listing.Availability.values:
        raise ListingError("invalid_availability")

    if payload.fulfillment_mode not in Listing.FulfillmentMode.values:
        raise ListingError("invalid_fulfillment_mode")

    description = payload.description.strip()
    if len(description) > DESCRIPTION_MAX:
        raise ListingError("description_too_long")
    pickup = payload.pickup.strip()
    if len(pickup) > PICKUP_MAX:
        raise ListingError("pickup_too_long")
    service_details = payload.service_details.strip()
    if len(service_details) > SERVICE_DETAILS_MAX:
        raise ListingError("service_details_too_long")
    if payload.kind != Listing.Kind.SERVICES:
        service_details = ""

    city, lng, lat = clean_location(payload.city, payload.lng, payload.lat)

    return {
        "title": title,
        "kind": payload.kind,
        "category": category,
        "categories": categories,
        "tags": tags,
        "mode": payload.mode,
        "price": price,
        "description": description,
        "availability": payload.availability,
        "fulfillment_mode": payload.fulfillment_mode,
        "pickup": pickup,
        "service_details": service_details,
        "city": city,
        "lng": lng,
        "lat": lat,
    }


def clean_location(
    city: str, lng: float | None, lat: float | None
) -> tuple[str, float | None, float | None]:
    city = city.strip()
    if city and city not in {entry.slug for entry in catalog()[0]}:
        raise ListingError("unknown_city")
    if (lng is None) != (lat is None):
        raise ListingError("invalid_location")
    if (
        lng is not None
        and lat is not None
        and not (-180 <= lng <= 180 and -90 <= lat <= 90)
    ):
        raise ListingError("invalid_location")
    return city, lng, lat


def _clean_price(raw: str, mode: str) -> Decimal | None:
    """A price is required when cash is accepted, and ignored for barter only."""
    raw = raw.strip().replace(",", "")
    if mode == Listing.Mode.TRUEQUE:
        return None
    if not raw:
        raise ListingError("price_required")
    try:
        price = Decimal(raw)
    except InvalidOperation:
        raise ListingError("invalid_price") from None
    if not price.is_finite() or price < 0 or price > PRICE_MAX:
        raise ListingError("invalid_price")
    return price.quantize(Decimal("0.01"))
