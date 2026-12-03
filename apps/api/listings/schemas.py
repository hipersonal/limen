"""The listings API contract.

Frontend counterparts: apps/web/src/lib/api.ts (hand-written types) and
apps/flutter/lib/api (generated from /api/openapi.json).
"""

from datetime import datetime
from decimal import Decimal

from ninja import Field, Schema


class ListingIn(Schema):
    """Sent as multipart form fields beside the photo files.

    Loosely typed on purpose: every value is checked in ``rules.py`` and
    refused with a short error code a client can switch on, rather than with a
    framework validation message.
    """

    title: str
    kind: str = "goods"  # "goods" | "services"
    category: str
    # Optional for older clients; the primary ``category`` remains required.
    categories: list[str] | None = None
    tags: list[str] = []
    mode: str  # "pesos" | "trueque" | "both"
    price: str = ""  # a decimal such as "1800" or "1800.50"; blank for barter only
    description: str = ""
    availability: str  # "now" | "today" | "week"
    fulfillment_mode: str = "ongoing"  # "one_time" | "ongoing"
    pickup: str = ""
    service_details: str = ""
    city: str = ""
    lng: float | None = None
    lat: float | None = None


class ListingEditIn(ListingIn):
    photo_order: str
    # Omission by an older editor means "keep the saved value".
    service_details: str | None = None


class ListingLocationIn(Schema):
    city: str
    lng: float | None
    lat: float | None


class ListingAvailabilityIn(Schema):
    paused: bool


class ListingImageOut(Schema):
    id: int
    url: str
    width: int
    height: int


class ListingOut(Schema):
    id: int
    title: str
    kind: str
    category: str
    categories: list[str] = []
    tags: list[str]
    mode: str
    price: str | None
    description: str
    availability: str
    pickup: str
    service_details: str = ""
    city: str
    lng: float | None
    lat: float | None
    location_radius_m: int | None = None
    author: str
    author_id: int
    is_published: bool
    owner_paused: bool = False
    fulfillment_mode: str = "ongoing"
    transaction_state: str = "available"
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


class ListingCategoryOut(Schema):
    slug: str
    name_es: str
    name_en: str
    icon: str
    position: int
    is_active: bool
    listing_count: int
    tags: list[str]


class ListingCategoryIn(Schema):
    slug: str = Field(pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$", max_length=40)
    name_es: str = Field(min_length=1, max_length=80)
    name_en: str = Field(min_length=1, max_length=80)
    icon: str = Field(min_length=1, max_length=16)
    position: int = Field(ge=0, le=255)
    is_active: bool = True


class ListingCategoryCatalogIn(Schema):
    categories: list[ListingCategoryIn] = Field(min_length=1, max_length=50)


class SellerOut(Schema):
    id: int
    name: str
    listings: list[ListingOut]


class FavoriteStateOut(Schema):
    saved: bool


class MemberBlockOut(Schema):
    id: int
    blocked_id: int
    blocked_name: str
    created_at: datetime


class MemberBlockStateOut(Schema):
    blocked: bool


class MemberBlockPageOut(Schema):
    items: list[MemberBlockOut]
    offset: int
    limit: int
    next_offset: int | None


class MessageIn(Schema):
    body: str
    reply_to: int | None = None


class MessageOut(Schema):
    id: int
    listing_id: int | None
    listing_owner_id: int | None = None
    listing_mode: str | None = None
    listing_title: str
    sender_id: int
    sender: str
    recipient: str
    body: str
    created_at: datetime
    read_at: datetime | None = None


class MessageConversationOut(Schema):
    participant_id: int
    participant: str
    last_message: MessageOut | None
    last_activity_at: datetime
    last_activity_kind: str
    last_activity_body: str
    last_activity_listing_title: str
    last_activity_need_id: int | None = None
    last_activity_need_title: str = ""
    unread_count: int


class MessageConversationListOut(Schema):
    items: list[MessageConversationOut]
    has_more: bool
    next_offset: int | None


class MessageConversationPageOut(Schema):
    items: list[MessageOut]
    has_more: bool
    next_before_id: int | None


class UnreadMessageCountOut(Schema):
    messages: int


class MessageReadOut(Schema):
    read: bool


class ListingReportIn(Schema):
    reason: str
    details: str = ""


class ListingReportReviewIn(Schema):
    action: str


class MessageReportIn(Schema):
    reason: str
    details: str = ""


class MessageReportReviewIn(Schema):
    action: str


class MessageReportReviewOut(Schema):
    id: int
    reviewer: str
    action: str
    created_at: datetime


class MessageReportOut(Schema):
    id: int
    target_type: str
    message_id: int
    message_body: str
    sender_name: str
    recipient_name: str
    reporter: str
    reason: str
    details: str
    status: str
    reviewer: str | None
    created_at: datetime
    reviewed_at: datetime | None
    message_hidden_by_report: bool
    reviews: list[MessageReportReviewOut]


class MessageReportPageOut(Schema):
    items: list[MessageReportOut]
    offset: int
    limit: int
    next_offset: int | None


class ListingReportReviewOut(Schema):
    id: int
    reviewer_id: int | None
    reviewer: str
    action: str
    created_at: datetime


class ListingReportOut(Schema):
    id: int
    listing_id: int
    listing_title: str
    listing_owner_name: str
    reporter_id: int
    reporter: str
    reason: str
    details: str
    status: str
    reviewer: str | None
    created_at: datetime
    reviewed_at: datetime | None
    listing_hidden_by_report: bool
    reviews: list[ListingReportReviewOut]


class ListingReportPageOut(Schema):
    items: list[ListingReportOut]
    offset: int
    limit: int
    next_offset: int | None


class MemberListingReportOut(Schema):
    """A submitter's own status without moderator or reporter metadata."""

    id: int
    target_type: str
    message_type: str | None = None
    message_id: int | None = None
    listing_id: int | None
    listing_title: str
    reason: str
    details: str
    status: str
    created_at: datetime
    reviewed_at: datetime | None


class MemberListingReportPageOut(Schema):
    items: list[MemberListingReportOut]
    offset: int
    limit: int
    next_offset: int | None


class BarterProposalIn(Schema):
    offered_listing_id: int


class BarterListingOut(Schema):
    id: int
    title: str


class BarterActionIn(Schema):
    offered_listing_id: int | None = None


class BarterMessageIn(Schema):
    body: str


class BarterMessageOut(Schema):
    id: int
    sender_id: int
    sender: str
    body: str
    created_at: datetime
    read_at: datetime | None = None


class BarterOfferOut(Schema):
    id: int
    proposed_by_id: int
    proposed_by: str
    offered_listing_id: int | None
    offered_title: str
    status: str
    created_at: datetime


class BarterEventOut(Schema):
    id: int
    actor_id: int | None
    actor: str
    action: str
    from_status: str
    to_status: str
    offer_id: int | None
    created_at: datetime
    read_at: datetime | None = None


class BarterTransactionOut(Schema):
    id: int
    target_listing_id: int | None
    target_title: str
    requester_id: int
    requester: str
    listing_owner_id: int
    listing_owner: str
    status: str
    requester_confirmed: bool
    owner_confirmed: bool
    offers: list[BarterOfferOut]
    events: list[BarterEventOut]
    messages: list[BarterMessageOut]
    created_at: datetime
    updated_at: datetime


class BarterTransactionPageOut(Schema):
    items: list[BarterTransactionOut]
    offset: int
    limit: int
    next_offset: int | None


class ListingTransactionCreateIn(Schema):
    buyer_id: int


class ListingTransactionActionIn(Schema):
    action: str


class ListingTransactionEventOut(Schema):
    id: int
    actor_id: int | None
    actor: str
    action: str
    created_at: datetime
    read_at: datetime | None = None


class ListingTransactionOut(Schema):
    id: int
    listing_id: int | None
    listing_title: str
    fulfillment_mode: str
    seller_id: int
    seller: str
    buyer_id: int
    buyer: str
    status: str
    seller_confirmed: bool
    buyer_confirmed: bool
    events: list[ListingTransactionEventOut]
    created_at: datetime
    updated_at: datetime


class ListingTransactionPageOut(Schema):
    items: list[ListingTransactionOut]
    offset: int
    limit: int
    next_offset: int | None


class MemberTransactionSummaryOut(Schema):
    id: int
    kind: str
    title: str
    listing_id: int | None
    participant_id: int
    participant: str
    role: str
    status: str
    fulfillment_mode: str | None
    created_at: datetime
    updated_at: datetime


class MemberTransactionPageOut(Schema):
    items: list[MemberTransactionSummaryOut]
    offset: int
    limit: int
    next_offset: int | None


class MarketNeedIn(Schema):
    title: str
    description: str = ""
    kind: str = "goods"
    mode: str = "both"
    category: str
    tags: list[str] = []
    city: str = ""
    lng: float | None = None
    lat: float | None = None
    radius_km: int = 5
    expires_in_days: int = 14


class MarketNeedOut(Schema):
    id: int
    title: str
    description: str
    kind: str
    mode: str = "both"
    category: str
    tags: list[str]
    city: str
    lng: float | None
    lat: float | None
    location_radius_m: int | None = None
    radius_km: int
    status: str
    expires_at: datetime
    created_at: datetime
    owner_id: int
    owner: str


class MarketNeedPageOut(Schema):
    items: list[MarketNeedOut]
    offset: int
    limit: int
    next_offset: int | None


class MarketNeedStatusIn(Schema):
    status: str


class MemberCapacityIn(Schema):
    title: str
    description: str = ""
    kind: str = "goods"
    mode: str = "both"
    category: str
    tags: list[str] = []
    city: str = ""
    lng: float | None = None
    lat: float | None = None
    radius_km: int = 5
    is_active: bool = True


class MemberCapacityOut(Schema):
    id: int
    title: str
    description: str
    kind: str
    mode: str = "both"
    category: str
    tags: list[str]
    city: str
    lng: float | None
    lat: float | None
    radius_km: int
    is_active: bool
    created_at: datetime


class MemberCapacityPageOut(Schema):
    items: list[MemberCapacityOut]
    offset: int
    limit: int
    next_offset: int | None


class MemberCapacityStatusIn(Schema):
    is_active: bool


class OpportunityReadOut(Schema):
    read: bool


class OpportunityMessageReadIn(Schema):
    through_id: int = Field(gt=0)


class OpportunityMessageOut(Schema):
    id: int
    need_id: int
    need_title: str
    sender_id: int
    recipient_id: int
    sender: str
    recipient: str
    body: str
    read_at: datetime | None = None
    created_at: datetime


class OpportunityMessagePageOut(Schema):
    items: list[OpportunityMessageOut]
    has_more: bool
    next_before_id: int | None


class OpportunityPreferenceIn(Schema):
    receive_listing_matches: bool
    # Older web/mobile clients send only the original preference. Omission
    # preserves the stored value; new clients can explicitly enable/disable it.
    receive_offers: bool | None = None
    receive_community_offers: bool | None = None
    community_offer_radius_km: int | None = Field(None, ge=1, le=50)


class OpportunityPreferenceOut(Schema):
    receive_listing_matches: bool
    receive_offers: bool
    receive_community_offers: bool
    community_offer_radius_km: int


class CommunityPushOfferIn(Schema):
    listing_id: int | None = Field(None, gt=0)
    title: str = ""
    description: str = ""
    kind: str = "goods"
    mode: str = "both"
    price: Decimal | None = None
    category: str = ""
    tags: list[str] = []
    city: str = ""
    lng: float | None = None
    lat: float | None = None


class CommunityPushOfferOut(Schema):
    id: int
    title: str
    description: str
    kind: str
    mode: str
    price: Decimal | None
    category: str
    tags: list[str]
    city: str
    lng: float | None
    lat: float | None
    location_radius_m: int | None = None
    owner_id: int
    owner: str
    listing_id: int | None
    created_at: datetime
    read_at: datetime | None = None


class CommunityPushActionOut(Schema):
    accepted: bool = True
    message_id: int | None = None


class CommunityPushResponseIn(Schema):
    body: str


class MarketInterestIn(Schema):
    kind: str = "goods"
    mode: str = "both"
    category: str
    tags: list[str] = []
    city: str = ""
    lng: float | None = None
    lat: float | None = None
    radius_km: int = Field(5, ge=1, le=50)
    is_active: bool = True


class MarketInterestStatusIn(Schema):
    is_active: bool


class MarketInterestOut(Schema):
    id: int
    kind: str
    mode: str = "both"
    category: str
    tags: list[str]
    city: str
    lng: float | None
    lat: float | None
    radius_km: int
    is_active: bool
    created_at: datetime


class MarketInterestPageOut(Schema):
    items: list[MarketInterestOut]
    offset: int
    limit: int
    next_offset: int | None


class OpportunityNoticeOut(Schema):
    id: int
    need_id: int
    title: str
    description: str
    kind: str
    mode: str = "both"
    category: str
    tags: list[str]
    city: str
    lng: float | None
    lat: float | None
    location_radius_m: int | None = None
    radius_km: int
    owner_id: int
    owner: str
    created_at: datetime
    read_at: datetime | None
    is_community_offer: bool = False


class OfferNoticeOut(Schema):
    id: int
    listing_id: int
    title: str
    description: str
    kind: str
    mode: str = "both"
    category: str
    tags: list[str]
    city: str
    lng: float | None
    lat: float | None
    location_radius_m: int | None = None
    owner_id: int
    owner: str
    created_at: datetime
    read_at: datetime | None
    is_community_offer: bool = False
