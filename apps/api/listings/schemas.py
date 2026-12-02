"""The listings API contract.

Frontend counterparts: apps/web/src/lib/api.ts (hand-written types) and
apps/flutter/lib/api (generated from /api/openapi.json).
"""

from datetime import datetime

from ninja import Schema


class ListingIn(Schema):
    """Sent as multipart form fields beside the photo files.

    Loosely typed on purpose: every value is checked in ``rules.py`` and
    refused with a short error code a client can switch on, rather than with a
    framework validation message.
    """

    title: str
    category: str
    tags: list[str] = []
    mode: str  # "pesos" | "trueque" | "both"
    price: str = ""  # a decimal such as "1800" or "1800.50"; blank for barter only
    description: str = ""
    availability: str  # "now" | "today" | "week"
    pickup: str = ""
    city: str = ""
    lng: float | None = None
    lat: float | None = None


class ListingEditIn(ListingIn):
    photo_order: str


class ListingLocationIn(Schema):
    city: str
    lng: float | None
    lat: float | None


class ListingImageOut(Schema):
    id: int
    url: str
    width: int
    height: int


class ListingOut(Schema):
    id: int
    title: str
    category: str
    tags: list[str]
    mode: str
    price: str | None
    description: str
    availability: str
    pickup: str
    city: str
    lng: float | None
    lat: float | None
    location_radius_m: int | None = None
    author: str
    author_id: int
    is_published: bool
    images: list[ListingImageOut]
    created_at: datetime


class ListingPageOut(Schema):
    items: list[ListingOut]
    total: int
    limit: int
    offset: int
    next_offset: int | None


class ListingDensityPointOut(Schema):
    lng: float
    lat: float
    count: int


class ListingDensityOut(Schema):
    items: list[ListingDensityPointOut]


class SellerOut(Schema):
    id: int
    name: str
    listings: list[ListingOut]


class FavoriteStateOut(Schema):
    saved: bool


class MessageIn(Schema):
    body: str
    reply_to: int | None = None


class MessageOut(Schema):
    id: int
    listing_id: int | None
    listing_title: str
    sender_id: int
    sender: str
    recipient: str
    body: str
    created_at: datetime
