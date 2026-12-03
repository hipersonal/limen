"""Listing endpoints — Router mounted at /api/listings from config/urls.py.

Reading is public and cookie-free, like the other public GETs: a client opens
the feed before it has any credentials. Publishing needs a signed-in user
(``session_auth``, which checks the assurance required by the account) and
sends the CSRF token like any other cookie-authenticated write.
"""

import json
import math
from collections import defaultdict
from datetime import timedelta

from django.conf import settings
from django.db import IntegrityError, transaction
from django.db.models import (
    Case,
    CharField,
    Count,
    Exists,
    F,
    IntegerField,
    Max,
    OuterRef,
    Prefetch,
    Q,
    Subquery,
    Value,
    When,
    Window,
)
from django.db.models.functions import RowNumber
from django.http import HttpResponse
from django.urls import reverse
from django.utils import timezone
from ninja import File, Form, Query, Router, UploadedFile

from accounts.auth import session_auth, superuser_auth
from accounts.models import User
from accounts.schemas import ErrorOut

from . import images, matching, rules
from .models import (
    BarterEvent,
    BarterMessage,
    BarterOffer,
    BarterTransaction,
    CommunityPushOffer,
    Favorite,
    Listing,
    ListingCategory,
    ListingCategoryAssignment,
    ListingImage,
    ListingMessage,
    ListingReport,
    ListingReportReview,
    ListingTag,
    ListingTransaction,
    ListingTransactionEvent,
    MarketInterest,
    MarketNeed,
    MemberBlock,
    MemberCapacity,
    MessageReport,
    MessageReportReview,
    OpportunityMessage,
    OpportunityNotice,
    OpportunityPreference,
    update_listing_tag_index,
)
from .privacy import ZONE_RADIUS_METERS, approximate_location
from .schemas import (
    BarterActionIn,
    BarterListingOut,
    BarterMessageIn,
    BarterMessageOut,
    BarterProposalIn,
    BarterTransactionOut,
    BarterTransactionPageOut,
    CommunityPushActionOut,
    CommunityPushOfferIn,
    CommunityPushOfferOut,
    CommunityPushResponseIn,
    FavoriteStateOut,
    ListingAvailabilityIn,
    ListingCategoryCatalogIn,
    ListingCategoryOut,
    ListingDensityOut,
    ListingEditIn,
    ListingIn,
    ListingLocationIn,
    ListingOut,
    ListingPageOut,
    ListingReportIn,
    ListingReportOut,
    ListingReportPageOut,
    ListingReportReviewIn,
    ListingTransactionActionIn,
    ListingTransactionCreateIn,
    ListingTransactionOut,
    ListingTransactionPageOut,
    MarketInterestIn,
    MarketInterestOut,
    MarketInterestPageOut,
    MarketInterestStatusIn,
    MarketNeedIn,
    MarketNeedOut,
    MarketNeedPageOut,
    MemberBlockPageOut,
    MemberBlockStateOut,
    MemberCapacityIn,
    MemberCapacityOut,
    MemberCapacityPageOut,
    MemberCapacityStatusIn,
    MemberListingReportPageOut,
    MemberTransactionPageOut,
    MessageConversationListOut,
    MessageConversationOut,
    MessageConversationPageOut,
    MessageIn,
    MessageOut,
    MessageReadOut,
    MessageReportIn,
    MessageReportOut,
    MessageReportPageOut,
    MessageReportReviewIn,
    OfferNoticeOut,
    OpportunityMessageOut,
    OpportunityMessagePageOut,
    OpportunityMessageReadIn,
    OpportunityNoticeOut,
    OpportunityPreferenceIn,
    OpportunityPreferenceOut,
    OpportunityReadOut,
    SellerOut,
    UnreadMessageCountOut,
)
from .search import apply_text_filter, filter_by_category, within_public_radius

router = Router(tags=["listings"])
market_router = Router(tags=["market"])

# A photo is served as an <img>, never a document: a sandboxing policy and
# nosniff make that the only thing a browser will do with it.
IMAGE_CSP = "default-src 'none'; sandbox"
PAGE_SIZE_MAX = 50
SEARCH_PAGE_SIZE_MAX = 200
SEARCH_RADIUS_MAX_KM = 50
SEARCH_TEXT_MAX = 100


def _image_url(image: ListingImage, published: bool) -> str:
    # No file extension in the path, for the reason given in server/api.py.
    path = reverse(
        "api-1.0.0:listing_image" if published else "api-1.0.0:owned_listing_image",
        kwargs={"listing_id": image.listing_id, "image_id": image.pk},
    )
    return f"{path}?v={image.version}"


def _payload(listing: Listing, *, owner_location: bool = False) -> dict:
    owner = listing.owner
    lng, lat = listing.lng, listing.lat
    radius = None
    if not owner_location:
        if lng is None or lat is None:
            lng, lat = None, None
        else:
            lng, lat = approximate_location(lng, lat)
            radius = ZONE_RADIUS_METERS
    return {
        "id": listing.pk,
        "title": listing.title,
        "kind": listing.kind,
        "category": listing.category,
        "categories": list(
            dict.fromkeys(
                [listing.category, *(item.slug for item in listing.categories.all())]
            )
        ),
        "tags": listing.tags,
        "mode": listing.mode,
        "price": None if listing.price is None else str(listing.price),
        "description": listing.description,
        "availability": listing.availability,
        "pickup": listing.pickup,
        "service_details": listing.service_details,
        "city": listing.city,
        "lng": lng,
        "lat": lat,
        "location_radius_m": radius,
        "author": _public_name(owner),
        "author_id": owner.pk,
        "is_published": listing.is_published,
        "owner_paused": listing.owner_paused,
        "fulfillment_mode": listing.fulfillment_mode,
        "transaction_state": listing.transaction_state,
        "images": [
            {
                "id": image.pk,
                "url": _image_url(
                    image,
                    listing.is_published
                    and not listing.owner_paused
                    and listing.transaction_state == Listing.TransactionState.AVAILABLE,
                ),
                "width": image.width,
                "height": image.height,
            }
            for image in listing.images.all()
        ],
        "created_at": listing.created_at,
    }


def _listing_details(queryset):
    return queryset.select_related("owner").prefetch_related(
        Prefetch("images", queryset=ListingImage.objects.defer("data")),
        "categories",
    )


def _visible():
    """Published listings with owner and photo metadata, without photo bytes."""
    return _listing_details(
        Listing.objects.filter(
            is_published=True,
            owner_paused=False,
            transaction_state=Listing.TransactionState.AVAILABLE,
        )
    )


@router.get("", response=list[ListingOut])
def list_listings(
    request,
    city: str = Query(""),
    category: str = Query(""),
    limit: int = Query(24, ge=1, le=PAGE_SIZE_MAX),
    offset: int = Query(0, ge=0),
):
    """Public: newest first."""
    queryset = _visible()
    if city:
        queryset = queryset.filter(city=city)
    if category:
        queryset = filter_by_category(queryset, category)
    return [_payload(listing) for listing in queryset[offset : offset + limit]]


@market_router.get(
    "/listings",
    response={200: ListingPageOut, 400: ErrorOut},
)
def search_listings(
    request,
    city: str = Query(""),
    category: str = Query(""),
    kind: str = Query(""),
    query: str = Query(""),
    mode: str = Query(""),
    lat: float | None = Query(None),
    lng: float | None = Query(None),
    radius_km: float | None = Query(None),
    sort: str = Query("newest"),
    limit: int = Query(24, ge=1, le=SEARCH_PAGE_SIZE_MAX),
    offset: int = Query(0, ge=0),
):
    """Search public listings with database filters and bounded page output.

    The original ``GET /listings`` response remains unchanged for older and
    generated clients. Radius calculations use the public approximate point.
    """
    query = query.strip()
    if len(query) > SEARCH_TEXT_MAX:
        return 400, {"detail": "search_text_too_long"}
    if len(city) > 40 or len(category) > 40:
        return 400, {"detail": "invalid_filter"}
    if kind and kind not in Listing.Kind.values:
        return 400, {"detail": "invalid_listing_kind"}
    if mode and mode not in {
        Listing.Mode.PESOS,
        Listing.Mode.TRUEQUE,
        Listing.Mode.BOTH,
    }:
        return 400, {"detail": "invalid_mode"}
    if sort not in {"newest", "oldest", "price_asc", "price_desc", "nearest"}:
        return 400, {"detail": "invalid_sort"}

    has_location = any(value is not None for value in (lat, lng, radius_km))
    if has_location and not all(value is not None for value in (lat, lng, radius_km)):
        return 400, {"detail": "invalid_search_location"}
    if has_location and (
        not math.isfinite(lat)
        or not math.isfinite(lng)
        or not math.isfinite(radius_km)
        or not -180 <= lng <= 180
        or not -90 <= lat <= 90
    ):
        return 400, {"detail": "invalid_search_location"}
    if has_location and not 0.1 <= radius_km <= SEARCH_RADIUS_MAX_KM:
        return 400, {"detail": "invalid_search_radius"}
    if sort == "nearest" and not has_location:
        return 400, {"detail": "location_required_for_sort"}

    queryset = _visible()
    if city:
        queryset = queryset.filter(city=city)
    if category:
        queryset = filter_by_category(queryset, category)
    if kind:
        queryset = queryset.filter(kind=kind)
    queryset = apply_text_filter(queryset, query)
    if mode == Listing.Mode.PESOS:
        queryset = queryset.filter(mode__in=[Listing.Mode.PESOS, Listing.Mode.BOTH])
    elif mode == Listing.Mode.TRUEQUE:
        queryset = queryset.filter(mode__in=[Listing.Mode.TRUEQUE, Listing.Mode.BOTH])
    elif mode == Listing.Mode.BOTH:
        queryset = queryset.filter(mode=Listing.Mode.BOTH)

    ordering = {
        "newest": ("-created_at", "-pk"),
        "oldest": ("created_at", "pk"),
        "price_asc": (F("price").asc(nulls_last=True), "pk"),
        "price_desc": (F("price").desc(nulls_last=True), "pk"),
    }
    if has_location:
        nearby_ids, _ = within_public_radius(
            queryset, lat=lat, lng=lng, radius_km=radius_km
        )
        total = len(nearby_ids)
        if sort != "nearest":
            nearby_ids = list(
                queryset.filter(pk__in=nearby_ids)
                .order_by(*ordering[sort])
                .values_list("pk", flat=True)
            )
        page_ids = nearby_ids[offset : offset + limit]
    else:
        total = queryset.count()
        page_ids = list(
            queryset.order_by(*ordering[sort]).values_list("pk", flat=True)[
                offset : offset + limit
            ]
        )

    page = queryset.filter(pk__in=page_ids)
    by_id = {listing.pk: listing for listing in page}
    items = [_payload(by_id[listing_id]) for listing_id in page_ids]
    next_offset = offset + limit if offset + limit < total else None
    return {
        "items": items,
        "total": total,
        "limit": limit,
        "offset": offset,
        "next_offset": next_offset,
    }


@market_router.get("/listing-density", response={200: ListingDensityOut, 400: ErrorOut})
def listing_density(
    request,
    city: str = Query(""),
    category: str = Query(""),
    query: str = Query(""),
):
    """Aggregate published coordinates into public privacy cells.

    The heatmap receives one point per approximate area, never the exact
    coordinates or individual listing records.
    """
    query = query.strip()
    if len(query) > SEARCH_TEXT_MAX or len(city) > 40 or len(category) > 40:
        return 400, {"detail": "invalid_filter"}

    queryset = _visible()
    if city:
        queryset = queryset.filter(city=city)
    if category:
        queryset = filter_by_category(queryset, category)
    queryset = (
        apply_text_filter(queryset, query)
        .exclude(lng__isnull=True)
        .exclude(lat__isnull=True)
    )

    counts: dict[tuple[float, float], int] = {}
    for lng, lat in queryset.values_list("lng", "lat"):
        point = approximate_location(lng, lat)
        counts[point] = counts.get(point, 0) + 1
    return {
        "items": [
            {"lng": lng, "lat": lat, "count": count}
            for (lng, lat), count in counts.items()
        ]
    }


def _category_payloads(*, include_inactive: bool) -> list[dict]:
    assignment_counts = dict(
        ListingCategoryAssignment.objects.filter(
            listing__is_published=True,
            listing__owner_paused=False,
            listing__transaction_state=Listing.TransactionState.AVAILABLE,
        )
        .values("category__slug")
        .annotate(total=Count("listing_id", distinct=True))
        .values_list("category__slug", "total")
    )
    unassigned_primary_counts = dict(
        Listing.objects.filter(
            is_published=True,
            owner_paused=False,
            transaction_state=Listing.TransactionState.AVAILABLE,
        )
        .annotate(
            has_primary=Exists(
                ListingCategoryAssignment.objects.filter(
                    listing_id=OuterRef("pk"), category__slug=OuterRef("category")
                )
            )
        )
        .filter(has_primary=False)
        .values("category")
        .annotate(total=Count("pk"))
        .values_list("category", "total")
    )
    tag_counts: dict[str, list[tuple[str, int]]] = defaultdict(list)
    for category_slug, tag, total in (
        ListingTag.objects.filter(
            listing__is_published=True,
            listing__owner_paused=False,
            listing__transaction_state=Listing.TransactionState.AVAILABLE,
        )
        .values("listing__category", "tag")
        .annotate(total=Count("listing_id"))
        .values_list("listing__category", "tag", "total")
    ):
        tag_counts[category_slug].append((tag, total))
    for category_slug, tag, total in (
        ListingTag.objects.filter(
            listing__is_published=True,
            listing__owner_paused=False,
            listing__transaction_state=Listing.TransactionState.AVAILABLE,
        )
        .exclude(listing__category_assignments__category__slug=F("listing__category"))
        .values("listing__category_assignments__category__slug", "tag")
        .annotate(total=Count("listing_id"))
        .values_list("listing__category_assignments__category__slug", "tag", "total")
    ):
        tag_counts[category_slug].append((tag, total))
    categories = ListingCategory.objects.all()
    if not include_inactive:
        categories = categories.filter(is_active=True)
    return [
        {
            "slug": category.slug,
            "name_es": category.name_es,
            "name_en": category.name_en,
            "icon": category.icon,
            "position": category.position,
            "is_active": category.is_active,
            "listing_count": assignment_counts.get(category.slug, 0)
            + unassigned_primary_counts.get(category.slug, 0),
            "tags": [
                tag
                for tag, _ in sorted(
                    tag_counts[category.slug],
                    key=lambda entry: (-entry[1], entry[0]),
                )
            ],
        }
        for category in categories
    ]


@market_router.get("/categories", response=list[ListingCategoryOut])
def listing_categories(request):
    """Public categories and real published-listing counts."""
    return _category_payloads(include_inactive=False)


@market_router.get(
    "/categories/admin", auth=superuser_auth, response=list[ListingCategoryOut]
)
def admin_listing_categories(request, response: HttpResponse):
    response["Cache-Control"] = "private, no-store"
    return _category_payloads(include_inactive=True)


@market_router.put(
    "/categories/admin",
    auth=superuser_auth,
    response={200: list[ListingCategoryOut], 400: ErrorOut},
)
def update_listing_categories(request, payload: ListingCategoryCatalogIn):
    slugs = [category.slug for category in payload.categories]
    if {"all", "trueque"}.intersection(slugs):
        return 400, {"detail": "reserved_category"}
    if len(slugs) != len(set(slugs)):
        return 400, {"detail": "duplicate_category"}
    if not any(category.is_active for category in payload.categories):
        return 400, {"detail": "active_category_required"}
    if any(
        not category.name_es.strip()
        or not category.name_en.strip()
        or not category.icon.strip()
        for category in payload.categories
    ):
        return 400, {"detail": "invalid_category"}

    with transaction.atomic():
        for category in payload.categories:
            ListingCategory.objects.update_or_create(
                slug=category.slug,
                defaults={
                    "name_es": category.name_es.strip(),
                    "name_en": category.name_en.strip(),
                    "icon": category.icon,
                    "position": category.position,
                    "is_active": category.is_active,
                },
            )
        ListingCategory.objects.exclude(slug__in=slugs).update(is_active=False)
    return _category_payloads(include_inactive=True)


@router.post(
    "",
    auth=session_auth,
    response={201: ListingOut, 400: ErrorOut, 413: ErrorOut},
)
def create_listing(
    request,
    payload: Form[ListingIn],
    photos: File[list[UploadedFile]] = None,
):
    """Publish a listing with its photos, in one request so a failed upload
    never leaves a half-published listing behind. Photos arrive in display
    order; the first is the cover."""
    if getattr(request, "_limen_listing_upload_too_large", False):
        return 413, {"detail": "listing_upload_too_large"}
    files = photos or []
    if len(files) > images.MAX_IMAGES:
        return 400, {"detail": "too_many_images"}
    try:
        fields = rules.clean(payload)
        processed = [images.process_upload(file) for file in files]
    except (rules.ListingError, images.ImageError) as exc:
        return 400, {"detail": str(exc)}

    with transaction.atomic():
        categories = fields.pop("categories")
        listing = Listing.objects.create(owner=request.auth, **fields)
        ListingCategoryAssignment.objects.bulk_create(
            ListingCategoryAssignment(listing=listing, category=category)
            for category in ListingCategory.objects.filter(slug__in=categories)
        )
        listing._category_slug_cache = set(categories)
        ListingImage.objects.bulk_create(
            ListingImage(
                listing=listing,
                position=position,
                data=item.data,
                content_type=item.content_type,
                width=item.width,
                height=item.height,
                sha256=item.sha256,
            )
            for position, item in enumerate(processed)
        )
    matching.notify_listing_needs(listing, reconcile_pending=False)
    return 201, _payload(_visible().get(pk=listing.pk), owner_location=True)


@router.get(
    "/{listing_id}/edit",
    auth=session_auth,
    response={200: ListingOut, 404: ErrorOut},
)
def get_owned_listing(request, response: HttpResponse, listing_id: int):
    response["Cache-Control"] = "private, no-store"
    listing = (
        _listing_details(Listing.objects)
        .filter(pk=listing_id, owner=request.auth)
        .first()
    )
    if listing is None:
        return 404, {"detail": "not_found"}
    return 200, _payload(listing, owner_location=True)


@router.post(
    "/{listing_id}/edit",
    auth=session_auth,
    response={
        200: ListingOut,
        400: ErrorOut,
        404: ErrorOut,
        409: ErrorOut,
        413: ErrorOut,
    },
)
def edit_listing(
    request,
    listing_id: int,
    payload: Form[ListingEditIn],
    photos: File[list[UploadedFile]] = None,
):
    if getattr(request, "_limen_listing_upload_too_large", False):
        return 413, {"detail": "listing_upload_too_large"}
    owned = Listing.objects.filter(pk=listing_id, owner=request.auth)
    current = owned.values("category", "service_details", "transaction_state").first()
    if current is None:
        return 404, {"detail": "not_found"}
    if current["transaction_state"] != Listing.TransactionState.AVAILABLE:
        return 409, {"detail": "listing_in_transaction"}
    current_category = current["category"]
    current_categories = set(
        ListingCategoryAssignment.objects.filter(listing_id=listing_id).values_list(
            "category__slug", flat=True
        )
    )
    files = photos or []
    try:
        order = json.loads(payload.photo_order)
    except ValueError:
        return 400, {"detail": "invalid_photo_order"}
    if not isinstance(order, list) or any(type(value) is not int for value in order):
        return 400, {"detail": "invalid_photo_order"}

    if len(order) > images.MAX_IMAGES or len(files) > images.MAX_IMAGES:
        return 400, {"detail": "too_many_images"}
    if (
        len(order) != len(set(order))
        or 0 in order
        or set(value for value in order if value < 0)
        != {-i for i in range(1, len(files) + 1)}
    ):
        return 400, {"detail": "invalid_photo_order"}
    try:
        if payload.service_details is None:
            payload = payload.model_copy(
                update={"service_details": current["service_details"]}
            )
        fields = rules.clean(
            payload,
            allow_inactive_category=payload.category == current_category,
            allowed_inactive_categories=current_categories,
        )
        processed = [images.process_upload(file) for file in files]
        with transaction.atomic():
            categories = fields.pop("categories")
            # Update first to hold the write lock through the photo changes.
            if not owned.update(**fields):
                return 404, {"detail": "not_found"}
            category_ids = ListingCategory.objects.filter(
                slug__in=categories
            ).values_list("id", flat=True)
            ListingCategoryAssignment.objects.filter(listing_id=listing_id).exclude(
                category_id__in=category_ids
            ).delete()
            existing_ids = set(
                ListingCategoryAssignment.objects.filter(
                    listing_id=listing_id
                ).values_list("category_id", flat=True)
            )
            ListingCategoryAssignment.objects.bulk_create(
                ListingCategoryAssignment(
                    listing_id=listing_id, category_id=category_id
                )
                for category_id in category_ids
                if category_id not in existing_ids
            )
            update_listing_tag_index(listing_id, fields["tags"])
            original = ListingImage.objects.filter(listing_id=listing_id)
            retained = {value for value in order if value > 0}
            if not retained.issubset(original.values_list("pk", flat=True)):
                raise rules.ListingError("invalid_photo_order")
            original.exclude(pk__in=retained).delete()
            original.update(position=F("position") + images.MAX_IMAGES)
            for index, value in enumerate(order):
                if value > 0:
                    original.filter(pk=value).update(position=index)
                else:
                    item = processed[-value - 1]
                    ListingImage.objects.create(
                        listing_id=listing_id,
                        position=index,
                        data=item.data,
                        content_type=item.content_type,
                        width=item.width,
                        height=item.height,
                        sha256=item.sha256,
                    )
            updated = _listing_details(owned).get()
    except (rules.ListingError, images.ImageError) as exc:
        return 400, {"detail": str(exc)}
    matching.notify_listing_needs(updated)
    return 200, _payload(updated, owner_location=True)


@router.get("/{listing_id}", response={200: ListingOut, 404: ErrorOut})
def get_listing(request, listing_id: int):
    listing = _visible().filter(pk=listing_id).first()
    if listing is None:
        return 404, {"detail": "not_found"}
    return 200, _payload(listing)


@router.patch(
    "/{listing_id}/location",
    auth=session_auth,
    response={200: ListingOut, 400: ErrorOut, 404: ErrorOut},
)
def update_listing_location(request, listing_id: int, payload: ListingLocationIn):
    listings = _visible().filter(pk=listing_id, owner=request.auth)
    try:
        city, lng, lat = rules.clean_location(payload.city, payload.lng, payload.lat)
    except rules.ListingError as exc:
        return 400, {"detail": str(exc)}
    if not listings.update(city=city, lng=lng, lat=lat):
        return 404, {"detail": "not_found"}
    listing = listings.first()
    if listing is None:
        return 404, {"detail": "not_found"}
    matching.notify_listing_needs(listing)
    return 200, _payload(listing, owner_location=True)


@router.get(
    "/{listing_id}/images/{image_id}",
    url_name="listing_image",
    response={404: ErrorOut},
)
def get_listing_image(request, listing_id: int, image_id: int):
    image = ListingImage.objects.filter(
        pk=image_id,
        listing_id=listing_id,
        listing__is_published=True,
        listing__owner_paused=False,
        listing__transaction_state=Listing.TransactionState.AVAILABLE,
    ).first()
    if image is None:
        return 404, {"detail": "not_found"}
    return _image_response(request, image, published=True)


@router.get(
    "/{listing_id}/owned-images/{image_id}",
    url_name="owned_listing_image",
    auth=session_auth,
    response={404: ErrorOut},
)
def get_owned_listing_image(request, listing_id: int, image_id: int):
    image = ListingImage.objects.filter(
        pk=image_id, listing_id=listing_id, listing__owner=request.auth
    ).first()
    if image is None:
        return 404, {"detail": "not_found"}
    return _image_response(request, image, published=False)


def _image_response(request, image: ListingImage, *, published: bool):
    response = HttpResponse(bytes(image.data), content_type=image.content_type)
    response["Content-Security-Policy"] = IMAGE_CSP
    response["X-Content-Type-Options"] = "nosniff"
    # The URL carries the content hash, so a request for the current version
    # can be cached for good.
    if not published:
        response["Cache-Control"] = "private, no-store"
    elif request.GET.get("v") == image.version:
        response["Cache-Control"] = "public, max-age=31536000, immutable"
    else:
        response["Cache-Control"] = "no-cache"
    return response


@router.delete(
    "/{listing_id}",
    auth=session_auth,
    response={204: None, 404: ErrorOut, 409: ErrorOut},
)
def delete_listing(request, listing_id: int):
    """The owner's, or an operator's."""
    listing = Listing.objects.filter(pk=listing_id).first()
    if listing is None or not (
        listing.owner_id == request.auth.pk or request.auth.is_superuser
    ):
        # The same answer for "not yours" and "not there": ids reveal nothing.
        return 404, {"detail": "not_found"}
    if listing.transaction_state == Listing.TransactionState.RESERVED:
        return 409, {"detail": "listing_in_transaction"}
    listing.delete()
    return 204, None


@router.patch(
    "/{listing_id}/availability",
    auth=session_auth,
    response={200: ListingOut, 404: ErrorOut, 409: ErrorOut},
)
def set_listing_paused(request, listing_id: int, payload: ListingAvailabilityIn):
    """Let only the owner pause or reactivate, independent of moderation."""
    paused = payload.paused
    listing = _listing_details(
        Listing.objects.filter(pk=listing_id, owner=request.auth)
    ).first()
    if listing is None:
        return 404, {"detail": "not_found"}
    if listing.transaction_state != Listing.TransactionState.AVAILABLE:
        return 409, {"detail": "listing_in_transaction"}
    Listing.objects.filter(pk=listing.pk).update(owner_paused=paused)
    listing.owner_paused = paused
    matching.notify_listing_needs(listing)
    return 200, _payload(listing, owner_location=True)


def _public_name(user):
    return user.get_full_name() or user.username


@market_router.get("/sellers/{seller}", response={200: SellerOut, 404: ErrorOut})
def seller_profile(request, seller: str, include_listings: bool = Query(True)):
    sellers = (
        User.objects.filter(is_active=True)
        .filter(
            Q(groups__name="Sellers")
            | Q(
                listings__is_published=True,
                listings__owner_paused=False,
                listings__transaction_state=Listing.TransactionState.AVAILABLE,
            )
        )
        .distinct()
    )
    lookup = (
        {"pk": int(seller)}
        if seller.isascii() and seller.isdecimal() and len(seller) <= 18
        else {"username": seller, "groups__name": "Sellers"}
    )
    user = sellers.filter(**lookup).first()
    if user is None:
        return 404, {"detail": "not_found"}
    return 200, {
        "id": user.pk,
        "name": _public_name(user),
        "listings": (
            [
                _payload(item)
                for item in _visible()
                .filter(owner=user)
                .order_by("-created_at", "-pk")[:PAGE_SIZE_MAX]
            ]
            if include_listings
            else []
        ),
    }


@market_router.get(
    "/sellers/{seller}/listings",
    response={200: ListingPageOut, 404: ErrorOut},
)
def seller_listings(
    request,
    seller: str,
    offset: int = Query(0, ge=0),
    limit: int = Query(24, ge=1, le=PAGE_SIZE_MAX),
):
    """Return every public seller listing through bounded, stable pages."""
    sellers = (
        User.objects.filter(is_active=True)
        .filter(
            Q(groups__name="Sellers")
            | Q(
                listings__is_published=True,
                listings__owner_paused=False,
                listings__transaction_state=Listing.TransactionState.AVAILABLE,
            )
        )
        .distinct()
    )
    lookup = (
        {"pk": int(seller)}
        if seller.isascii() and seller.isdecimal() and len(seller) <= 18
        else {"username": seller, "groups__name": "Sellers"}
    )
    user = sellers.filter(**lookup).first()
    if user is None:
        return 404, {"detail": "not_found"}
    queryset = _visible().filter(owner=user).order_by("-created_at", "-pk")
    total = queryset.count()
    page = queryset[offset : offset + limit]
    response = {
        "items": [_payload(item) for item in page],
        "total": total,
        "limit": limit,
        "offset": offset,
        "next_offset": offset + limit if offset + limit < total else None,
    }
    return response


@market_router.get("/my-listings", auth=session_auth, response=list[ListingOut])
def my_listings(request, response: HttpResponse, offset: int = Query(0, ge=0)):
    response["Cache-Control"] = "private, no-store"
    owned = _listing_details(Listing.objects.filter(owner=request.auth))
    return [
        _payload(item, owner_location=True)
        for item in owned[offset : offset + PAGE_SIZE_MAX]
    ]


@market_router.get(
    "/favorites/page",
    auth=session_auth,
    response={200: ListingPageOut, 400: ErrorOut},
)
def favorite_page(
    request,
    response: HttpResponse,
    query: str = Query(""),
    sort: str = Query("newest"),
    limit: int = Query(24, ge=1, le=SEARCH_PAGE_SIZE_MAX),
    offset: int = Query(0, ge=0),
):
    """Search and paginate only this session user's visible favorites."""
    query = query.strip()
    if len(query) > SEARCH_TEXT_MAX:
        return 400, {"detail": "search_text_too_long"}
    if sort not in {"newest", "oldest", "price_asc", "price_desc"}:
        return 400, {"detail": "invalid_sort"}

    ordering = {
        "newest": ("-created_at", "-pk"),
        "oldest": ("created_at", "pk"),
        "price_asc": (F("price").asc(nulls_last=True), "pk"),
        "price_desc": (F("price").desc(nulls_last=True), "pk"),
    }
    queryset = apply_text_filter(
        _visible().filter(favorite__user=request.auth), query
    ).distinct()
    total = queryset.count()
    page_ids = list(
        queryset.order_by(*ordering[sort]).values_list("pk", flat=True)[
            offset : offset + limit
        ]
    )
    page = queryset.filter(pk__in=page_ids)
    by_id = {listing.pk: listing for listing in page}
    items = [_payload(by_id[listing_id]) for listing_id in page_ids]
    response["Cache-Control"] = "private, no-store"
    next_offset = offset + limit if offset + limit < total else None
    return {
        "items": items,
        "total": total,
        "limit": limit,
        "offset": offset,
        "next_offset": next_offset,
    }


@market_router.get("/favorites", auth=session_auth, response=list[ListingOut])
def favorites(request, response: HttpResponse):
    response["Cache-Control"] = "private, no-store"
    return [
        _payload(item)
        for item in _visible()
        .filter(favorite__user=request.auth)
        .order_by("-favorite__created_at", "-favorite__id")[:100]
    ]


@market_router.get(
    "/favorites/{listing_id}", auth=session_auth, response=FavoriteStateOut
)
def favorite_state(request, response: HttpResponse, listing_id: int):
    response["Cache-Control"] = "private, no-store"
    return {
        "saved": Favorite.objects.filter(
            user=request.auth,
            listing_id=listing_id,
            listing__is_published=True,
            listing__owner_paused=False,
            listing__transaction_state=Listing.TransactionState.AVAILABLE,
        ).exists()
    }


@market_router.put(
    "/favorites/{listing_id}",
    auth=session_auth,
    response={200: FavoriteStateOut, 404: ErrorOut},
)
def save_favorite(request, listing_id: int):
    with transaction.atomic():
        listing = (
            Listing.objects.select_for_update()
            .filter(
                pk=listing_id,
                is_published=True,
                owner_paused=False,
                transaction_state=Listing.TransactionState.AVAILABLE,
            )
            .first()
        )
        if listing is None:
            return 404, {"detail": "not_found"}
        Favorite.objects.get_or_create(user=request.auth, listing=listing)
    return 200, {"saved": True}


@market_router.delete(
    "/favorites/{listing_id}", auth=session_auth, response=FavoriteStateOut
)
def delete_favorite(request, listing_id: int):
    Favorite.objects.filter(user=request.auth, listing_id=listing_id).delete()
    return {"saved": False}


def _members_blocked_between(first_id: int, second_id: int) -> bool:
    if first_id == second_id:
        return False
    return MemberBlock.objects.filter(
        Q(blocker_id=first_id, blocked_id=second_id)
        | Q(blocker_id=second_id, blocked_id=first_id)
    ).exists()


def _exclude_blocked_notice_pairs(queryset, user):
    blocked_by_user = MemberBlock.objects.filter(blocker=user).values("blocked_id")
    blocking_user = MemberBlock.objects.filter(blocked=user).values("blocker_id")
    return queryset.exclude(
        Q(need__owner_id__in=blocked_by_user)
        | Q(need__owner_id__in=blocking_user)
        | Q(listing__owner_id__in=blocked_by_user)
        | Q(listing__owner_id__in=blocking_user)
        | Q(push_offer__owner_id__in=blocked_by_user)
        | Q(push_offer__owner_id__in=blocking_user)
    )


@market_router.get("/blocks", auth=session_auth, response=MemberBlockPageOut)
def member_blocks(
    request,
    response: HttpResponse,
    offset: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
):
    response["Cache-Control"] = "private, no-store"
    page = list(
        MemberBlock.objects.filter(blocker=request.auth).select_related("blocked")[
            offset : offset + limit + 1
        ]
    )
    items = page[:limit]
    return {
        "items": [
            {
                "id": block.pk,
                "blocked_id": block.blocked_id,
                "blocked_name": _public_name(block.blocked),
                "created_at": block.created_at,
            }
            for block in items
        ],
        "offset": offset,
        "limit": limit,
        "next_offset": offset + limit if len(page) > limit else None,
    }


@market_router.get(
    "/blocks/{member_id}", auth=session_auth, response=MemberBlockStateOut
)
def member_block_state(request, member_id: int, response: HttpResponse):
    response["Cache-Control"] = "private, no-store"
    return {
        "blocked": MemberBlock.objects.filter(
            blocker=request.auth, blocked_id=member_id
        ).exists()
    }


@market_router.put(
    "/blocks/{member_id}",
    auth=session_auth,
    response={200: MemberBlockStateOut, 400: ErrorOut, 404: ErrorOut},
)
@transaction.atomic
def block_member(request, member_id: int, response: HttpResponse):
    response["Cache-Control"] = "private, no-store"
    if member_id == request.auth.pk:
        return 400, {"detail": "cannot_block_self"}
    User.objects.select_for_update().get(pk=request.auth.pk)
    target = User.objects.filter(pk=member_id, is_active=True).first()
    if target is None:
        return 404, {"detail": "not_found"}
    _, created = MemberBlock.objects.get_or_create(blocker=request.auth, blocked=target)
    if created:
        OpportunityNotice.objects.filter(
            Q(recipient_id=request.auth.pk, need__owner_id=target.pk)
            | Q(recipient_id=target.pk, need__owner_id=request.auth.pk)
            | Q(recipient_id=request.auth.pk, listing__owner_id=target.pk)
            | Q(recipient_id=target.pk, listing__owner_id=request.auth.pk)
            | Q(recipient_id=request.auth.pk, push_offer__owner_id=target.pk)
            | Q(recipient_id=target.pk, push_offer__owner_id=request.auth.pk)
        ).delete()
    return {"blocked": True}


@market_router.delete(
    "/blocks/{member_id}", auth=session_auth, response=MemberBlockStateOut
)
def unblock_member(request, member_id: int, response: HttpResponse):
    response["Cache-Control"] = "private, no-store"
    MemberBlock.objects.filter(blocker=request.auth, blocked_id=member_id).delete()
    return {"blocked": False}


def _clean_opportunity_fields(payload, *, kind_choices):
    title = payload.title.strip()
    description = payload.description.strip()
    if not title or len(title) > 80 or len(description) > 500:
        raise ValueError("invalid_title_or_description")
    return {
        "title": title,
        "description": description,
        **_clean_opportunity_matching_fields(payload, kind_choices=kind_choices),
    }


def _clean_opportunity_matching_fields(payload, *, kind_choices):
    if payload.kind not in kind_choices:
        raise ValueError("invalid_kind")
    if payload.mode not in Listing.Mode.values:
        raise ValueError("invalid_mode")
    if not ListingCategory.objects.filter(
        slug=payload.category, is_active=True
    ).exists():
        raise ValueError("invalid_category")
    if not 1 <= payload.radius_km <= SEARCH_RADIUS_MAX_KM:
        raise ValueError("invalid_radius")
    if len(payload.tags) > 8:
        raise ValueError("too_many_tags")
    tags = []
    for tag in payload.tags:
        tag = tag.strip()
        if not tag or len(tag) > 30 or not rules._SLUG.fullmatch(tag):
            raise ValueError("invalid_tag")
        if tag not in tags:
            tags.append(tag)
    city, lng, lat = rules.clean_location(payload.city, payload.lng, payload.lat)
    return {
        "kind": payload.kind,
        "mode": payload.mode,
        "category": payload.category,
        "tags": tags,
        "city": city,
        "lng": lng,
        "lat": lat,
        "radius_km": payload.radius_km,
    }


def _need_payload(need: MarketNeed, *, owner_location: bool) -> dict:
    lng, lat = need.lng, need.lat
    radius = None
    if not owner_location and lng is not None and lat is not None:
        lng, lat = approximate_location(lng, lat)
        radius = ZONE_RADIUS_METERS
    return {
        "id": need.pk,
        "title": need.title,
        "description": need.description,
        "kind": need.kind,
        "mode": need.mode,
        "category": need.category,
        "tags": need.tags,
        "city": need.city,
        "lng": lng,
        "lat": lat,
        "location_radius_m": radius,
        "radius_km": need.radius_km,
        "status": (
            "expired"
            if need.status == MarketNeed.Status.OPEN
            and need.expires_at <= timezone.now()
            else need.status
        ),
        "expires_at": need.expires_at,
        "created_at": need.created_at,
        "owner_id": need.owner_id,
        "owner": _public_name(need.owner),
    }


def _capacity_payload(capacity: MemberCapacity) -> dict:
    return {
        "id": capacity.pk,
        "title": capacity.title,
        "description": capacity.description,
        "kind": capacity.kind,
        "mode": capacity.mode,
        "category": capacity.category,
        "tags": capacity.tags,
        "city": capacity.city,
        "lng": capacity.lng,
        "lat": capacity.lat,
        "radius_km": capacity.radius_km,
        "is_active": capacity.is_active,
        "created_at": capacity.created_at,
    }


@market_router.get("/needs", auth=session_auth, response=list[MarketNeedOut])
def my_needs(request, response: HttpResponse):
    response["Cache-Control"] = "private, no-store"
    return [
        _need_payload(need, owner_location=True)
        for need in MarketNeed.objects.filter(owner=request.auth).select_related(
            "owner"
        )[:100]
    ]


@market_router.get("/needs/page", auth=session_auth, response=MarketNeedPageOut)
def my_needs_page(
    request,
    response: HttpResponse,
    offset: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
):
    response["Cache-Control"] = "private, no-store"
    needs = MarketNeed.objects.filter(owner=request.auth).select_related("owner")
    page = list(needs[offset : offset + limit + 1])
    items = page[:limit]
    return {
        "items": [_need_payload(need, owner_location=True) for need in items],
        "offset": offset,
        "limit": limit,
        "next_offset": offset + limit if len(page) > limit else None,
    }


def _message_report_payload(report):
    return {
        "id": report.pk,
        "target_type": report.target_type,
        "message_id": report.message_id_snapshot,
        "message_body": report.body_snapshot,
        "sender_name": report.sender_name,
        "recipient_name": report.recipient_name,
        "reporter": _public_name(report.reporter),
        "reason": report.reason,
        "details": report.details,
        "status": report.status,
        "reviewer": _public_name(report.reviewer) if report.reviewer else None,
        "created_at": report.created_at,
        "reviewed_at": report.reviewed_at,
        "message_hidden_by_report": report.message_hidden_by_report,
        "reviews": [
            {
                "id": review.pk,
                "reviewer": review.reviewer_name,
                "action": review.action,
                "created_at": review.created_at,
            }
            for review in report.reviews.all()
        ],
    }


def _member_report_count_since(user, since):
    return (
        ListingReport.objects.filter(reporter=user, created_at__gte=since).count()
        + MessageReport.objects.filter(reporter=user, created_at__gte=since).count()
    )


def _create_message_report(request, message, target_type, payload, *, recipient=None):
    if message.is_hidden:
        return 404, {"detail": "not_found"}
    if payload.reason not in ListingReport.Reason.values:
        return 400, {"detail": "invalid_report_reason"}
    details = payload.details.strip()
    if len(details) > 500:
        return 400, {"detail": "report_details_too_long"}
    User.objects.select_for_update().get(pk=request.auth.pk)
    if MessageReport.objects.filter(
        reporter=request.auth,
        target_type=target_type,
        message_id_snapshot=message.pk,
        status=MessageReport.Status.OPEN,
    ).exists():
        return 409, {"detail": "report_already_open"}
    if (
        _member_report_count_since(request.auth, timezone.now() - timedelta(days=1))
        >= settings.LIMEN_LISTING_REPORTS_PER_DAY
    ):
        return 429, {"detail": "listing_report_rate_limited"}
    related_fields = {
        "listing": "message",
        "barter": "barter_message",
        "opportunity": "opportunity_message",
    }
    report = MessageReport.objects.create(
        target_type=target_type,
        message_id_snapshot=message.pk,
        body_snapshot=message.body,
        sender_name=_public_name(message.sender),
        recipient_name=_public_name(recipient or message.recipient),
        reporter=request.auth,
        reason=payload.reason,
        details=details,
        **{related_fields[target_type]: message},
    )
    return 201, _message_report_payload(report)


@market_router.get(
    "/message-reports/admin",
    auth=superuser_auth,
    response={200: MessageReportPageOut, 400: ErrorOut},
)
def admin_message_reports(
    request,
    response: HttpResponse,
    status: str = Query("open"),
    offset: int = Query(0, ge=0),
    limit: int = Query(PAGE_SIZE_MAX, ge=1, le=PAGE_SIZE_MAX),
):
    response["Cache-Control"] = "private, no-store"
    if status not in {"open", "dismissed", "actioned", "restored", "all"}:
        return 400, {"detail": "invalid_report_status"}
    reports = MessageReport.objects.select_related(
        "reporter", "reviewer"
    ).prefetch_related("reviews")
    if status != "all":
        reports = reports.filter(status=status)
    page = list(reports[offset : offset + limit + 1])
    items = page[:limit]
    return {
        "items": [_message_report_payload(item) for item in items],
        "offset": offset,
        "limit": limit,
        "next_offset": offset + limit if len(page) > limit else None,
    }


@market_router.post(
    "/message-reports/{report_id}/admin",
    auth=superuser_auth,
    response={200: MessageReportOut, 400: ErrorOut, 404: ErrorOut},
)
@transaction.atomic
def review_message_report(request, report_id: int, payload: MessageReportReviewIn):
    report = MessageReport.objects.select_for_update().filter(pk=report_id).first()
    if report is None:
        return 404, {"detail": "not_found"}
    if payload.action not in {"hide", "dismiss", "restore"}:
        return 400, {"detail": "invalid_report_action"}
    target = {
        "listing": (ListingMessage, report.message_id),
        "barter": (BarterMessage, report.barter_message_id),
        "opportunity": (OpportunityMessage, report.opportunity_message_id),
    }.get(report.target_type)
    if payload.action == "restore":
        if (
            report.status != MessageReport.Status.ACTIONED
            or not report.message_hidden_by_report
            or target is None
            or target[1] is None
        ):
            return 400, {"detail": "report_not_restorable"}
        target[0].objects.filter(pk=target[1]).update(is_hidden=False)
        report.message_hidden_by_report = False
        report.status = MessageReport.Status.RESTORED
    elif report.status != MessageReport.Status.OPEN:
        return 400, {"detail": "report_already_reviewed"}
    elif payload.action == "hide":
        report.message_hidden_by_report = (
            target is not None
            and target[1] is not None
            and target[0]
            .objects.filter(pk=target[1], is_hidden=False)
            .update(is_hidden=True)
            > 0
        )
        report.status = MessageReport.Status.ACTIONED
    else:
        report.status = MessageReport.Status.DISMISSED
    MessageReportReview.objects.create(
        report=report,
        reviewer=request.auth,
        reviewer_name=_public_name(request.auth),
        action=payload.action,
    )
    report.reviewer = request.auth
    report.reviewed_at = timezone.now()
    report.save(
        update_fields=["status", "reviewer", "reviewed_at", "message_hidden_by_report"]
    )
    return _message_report_payload(report)


@market_router.post(
    "/needs",
    auth=session_auth,
    response={201: MarketNeedOut, 400: ErrorOut, 429: ErrorOut},
)
def create_need(request, payload: MarketNeedIn):
    if not 1 <= payload.expires_in_days <= 30:
        return 400, {"detail": "invalid_expiry"}
    try:
        fields = _clean_opportunity_fields(payload, kind_choices=MarketNeed.Kind.values)
    except (ValueError, rules.ListingError) as exc:
        return 400, {"detail": str(exc)}
    with transaction.atomic():
        User.objects.select_for_update().get(pk=request.auth.pk)
        if (
            MarketNeed.objects.filter(
                owner=request.auth,
                created_at__gte=timezone.now() - timedelta(days=1),
            ).count()
            >= settings.LIMEN_OPPORTUNITY_NEEDS_PER_DAY
        ):
            return 429, {"detail": "opportunity_need_rate_limited"}
        need = MarketNeed.objects.create(
            owner=request.auth,
            expires_at=timezone.now() + timedelta(days=payload.expires_in_days),
            **fields,
        )
    matching.notify_need(need)
    return 201, _need_payload(need, owner_location=True)


@market_router.post(
    "/needs/{need_id}/close",
    auth=session_auth,
    response={200: MarketNeedOut, 404: ErrorOut},
)
def close_need(request, need_id: int):
    need = (
        MarketNeed.objects.filter(owner=request.auth, pk=need_id)
        .select_related("owner")
        .first()
    )
    if need is None:
        return 404, {"detail": "not_found"}
    need.status = MarketNeed.Status.CLOSED
    need.save(update_fields=["status"])
    return 200, _need_payload(need, owner_location=True)


@market_router.get("/capacities", auth=session_auth, response=list[MemberCapacityOut])
def my_capacities(request, response: HttpResponse):
    response["Cache-Control"] = "private, no-store"
    return [
        _capacity_payload(capacity)
        for capacity in MemberCapacity.objects.filter(owner=request.auth)[:100]
    ]


@market_router.get(
    "/capacities/page", auth=session_auth, response=MemberCapacityPageOut
)
def my_capacities_page(
    request,
    response: HttpResponse,
    offset: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
):
    response["Cache-Control"] = "private, no-store"
    page = list(
        MemberCapacity.objects.filter(owner=request.auth)[offset : offset + limit + 1]
    )
    items = page[:limit]
    return {
        "items": [_capacity_payload(capacity) for capacity in items],
        "offset": offset,
        "limit": limit,
        "next_offset": offset + limit if len(page) > limit else None,
    }


@market_router.post(
    "/capacities",
    auth=session_auth,
    response={201: MemberCapacityOut, 400: ErrorOut, 429: ErrorOut},
)
def create_capacity(request, payload: MemberCapacityIn):
    try:
        fields = _clean_opportunity_fields(
            payload, kind_choices=MemberCapacity.Kind.values
        )
    except (ValueError, rules.ListingError) as exc:
        return 400, {"detail": str(exc)}
    with transaction.atomic():
        User.objects.select_for_update().get(pk=request.auth.pk)
        if (
            MemberCapacity.objects.filter(
                owner=request.auth,
                created_at__gte=timezone.now() - timedelta(days=1),
            ).count()
            >= settings.LIMEN_OPPORTUNITY_CAPACITIES_PER_DAY
        ):
            return 429, {"detail": "opportunity_capacity_rate_limited"}
        capacity = MemberCapacity.objects.create(owner=request.auth, **fields)
    if payload.is_active:
        matching.notify_capacity(capacity)
    return 201, _capacity_payload(capacity)


@market_router.patch(
    "/capacities/{capacity_id}/active",
    auth=session_auth,
    response={200: MemberCapacityOut, 404: ErrorOut},
)
def set_capacity_active(request, capacity_id: int, payload: MemberCapacityStatusIn):
    capacity = MemberCapacity.objects.filter(owner=request.auth, pk=capacity_id).first()
    if capacity is None:
        return 404, {"detail": "not_found"}
    capacity.is_active = payload.is_active
    capacity.save(update_fields=["is_active"])
    if capacity.is_active:
        matching.notify_capacity(capacity)
    return 200, _capacity_payload(capacity)


def _interest_payload(interest: MarketInterest) -> dict:
    return {
        "id": interest.pk,
        "kind": interest.kind,
        "mode": interest.mode,
        "category": interest.category,
        "tags": interest.tags,
        "city": interest.city,
        "lng": interest.lng,
        "lat": interest.lat,
        "radius_km": interest.radius_km,
        "is_active": interest.is_active,
        "created_at": interest.created_at,
    }


@market_router.get("/interests", auth=session_auth, response=list[MarketInterestOut])
def my_interests(request, response: HttpResponse):
    response["Cache-Control"] = "private, no-store"
    return [
        _interest_payload(interest)
        for interest in MarketInterest.objects.filter(owner=request.auth)[:100]
    ]


@market_router.get("/interests/page", auth=session_auth, response=MarketInterestPageOut)
def my_interests_page(
    request,
    response: HttpResponse,
    offset: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
):
    response["Cache-Control"] = "private, no-store"
    page = list(
        MarketInterest.objects.filter(owner=request.auth)[offset : offset + limit + 1]
    )
    items = page[:limit]
    return {
        "items": [_interest_payload(interest) for interest in items],
        "offset": offset,
        "limit": limit,
        "next_offset": offset + limit if len(page) > limit else None,
    }


@market_router.post(
    "/interests",
    auth=session_auth,
    response={201: MarketInterestOut, 400: ErrorOut, 429: ErrorOut},
)
@transaction.atomic
def create_interest(request, payload: MarketInterestIn, response: HttpResponse):
    response["Cache-Control"] = "private, no-store"
    try:
        fields = _clean_opportunity_matching_fields(
            payload, kind_choices=MarketInterest.Kind.values
        )
    except (ValueError, rules.ListingError) as exc:
        return 400, {"detail": str(exc)}
    User.objects.select_for_update().get(pk=request.auth.pk)
    if payload.is_active and (
        MarketInterest.objects.filter(owner=request.auth, is_active=True).count()
        >= settings.LIMEN_OPPORTUNITY_INTERESTS_PER_MEMBER
    ):
        return 429, {"detail": "opportunity_interest_limit_reached"}
    interest = MarketInterest.objects.create(
        owner=request.auth, is_active=payload.is_active, **fields
    )
    return 201, _interest_payload(interest)


@market_router.patch(
    "/interests/{interest_id}/active",
    auth=session_auth,
    response={200: MarketInterestOut, 404: ErrorOut, 429: ErrorOut},
)
@transaction.atomic
def set_interest_active(
    request,
    interest_id: int,
    payload: MarketInterestStatusIn,
    response: HttpResponse,
):
    response["Cache-Control"] = "private, no-store"
    User.objects.select_for_update().get(pk=request.auth.pk)
    interest = (
        MarketInterest.objects.select_for_update()
        .filter(owner=request.auth, pk=interest_id)
        .first()
    )
    if interest is None:
        return 404, {"detail": "not_found"}
    if (
        payload.is_active
        and not interest.is_active
        and (
            MarketInterest.objects.filter(owner=request.auth, is_active=True).count()
            >= settings.LIMEN_OPPORTUNITY_INTERESTS_PER_MEMBER
        )
    ):
        return 429, {"detail": "opportunity_interest_limit_reached"}
    interest.is_active = payload.is_active
    interest.save(update_fields=["is_active"])
    if not interest.is_active:
        matching.prune_pending_offer_notices(request.auth.pk)
        matching.prune_pending_community_pushes(request.auth.pk)
    return 200, _interest_payload(interest)


@market_router.delete(
    "/interests/{interest_id}",
    auth=session_auth,
    response={204: None, 404: ErrorOut},
)
@transaction.atomic
def delete_interest(request, interest_id: int, response: HttpResponse):
    response["Cache-Control"] = "private, no-store"
    User.objects.select_for_update().get(pk=request.auth.pk)
    interest = (
        MarketInterest.objects.select_for_update()
        .filter(owner=request.auth, pk=interest_id)
        .first()
    )
    if interest is None:
        return 404, {"detail": "not_found"}
    interest.delete()
    matching.prune_pending_offer_notices(request.auth.pk)
    matching.prune_pending_community_pushes(request.auth.pk)
    return 204, None


@market_router.get(
    "/opportunity-preferences",
    auth=session_auth,
    response=OpportunityPreferenceOut,
)
def get_opportunity_preferences(request, response: HttpResponse):
    response["Cache-Control"] = "private, no-store"
    preference = OpportunityPreference.objects.filter(user=request.auth).first()
    return {
        "receive_listing_matches": bool(
            preference and preference.receive_listing_matches
        ),
        "receive_offers": bool(preference and preference.receive_offers),
        "receive_community_offers": bool(
            preference and preference.receive_community_offers
        ),
        "community_offer_radius_km": (
            preference.community_offer_radius_km if preference else 5
        ),
    }


@market_router.put(
    "/opportunity-preferences",
    auth=session_auth,
    response=OpportunityPreferenceOut,
)
@transaction.atomic
def set_opportunity_preferences(
    request, payload: OpportunityPreferenceIn, response: HttpResponse
):
    response["Cache-Control"] = "private, no-store"
    User.objects.select_for_update().get(pk=request.auth.pk)
    previous = (
        OpportunityPreference.objects.select_for_update()
        .filter(user=request.auth)
        .first()
    )
    old_listing_matches = bool(previous and previous.receive_listing_matches)
    old_offer_matches = bool(previous and previous.receive_offers)
    old_community_offers = bool(previous and previous.receive_community_offers)
    old_community_radius = previous.community_offer_radius_km if previous else 5
    requested_offer_matches = (
        payload.receive_offers
        if payload.receive_offers is not None
        else old_offer_matches
    )
    requested_community_offers = (
        payload.receive_community_offers
        if payload.receive_community_offers is not None
        else old_community_offers
    )
    requested_community_radius = (
        payload.community_offer_radius_km
        if payload.community_offer_radius_km is not None
        else old_community_radius
    )
    preference, created = OpportunityPreference.objects.get_or_create(
        user=request.auth,
        defaults={
            "receive_listing_matches": payload.receive_listing_matches,
            "receive_offers": requested_offer_matches,
            "receive_community_offers": requested_community_offers,
            "community_offer_radius_km": requested_community_radius,
        },
    )
    if not created and (
        preference.receive_listing_matches != payload.receive_listing_matches
        or preference.receive_offers != requested_offer_matches
        or preference.receive_community_offers != requested_community_offers
        or preference.community_offer_radius_km != requested_community_radius
    ):
        preference.receive_listing_matches = payload.receive_listing_matches
        preference.receive_offers = requested_offer_matches
        preference.receive_community_offers = requested_community_offers
        preference.community_offer_radius_km = requested_community_radius
        preference.save(
            update_fields=[
                "receive_listing_matches",
                "receive_offers",
                "receive_community_offers",
                "community_offer_radius_km",
                "updated_at",
            ]
        )
    if preference.receive_listing_matches and not old_listing_matches:
        listings = (
            Listing.objects.filter(
                owner=request.auth,
                is_published=True,
                owner_paused=False,
                transaction_state=Listing.TransactionState.AVAILABLE,
            )
            .prefetch_related("categories")
            .order_by("pk")
        )
        for listing in listings.iterator(chunk_size=500):
            matching.notify_listing_supplier(listing)
    if old_listing_matches and not preference.receive_listing_matches:
        OpportunityNotice.objects.filter(
            recipient=request.auth,
            need__isnull=False,
            delivered_at__isnull=True,
        ).delete()
    if old_offer_matches and not preference.receive_offers:
        matching.reset_pending_interest_offers(request.auth.pk)
        matching.prune_pending_community_pushes(request.auth.pk)
    if (
        old_community_offers != preference.receive_community_offers
        or old_community_radius != preference.community_offer_radius_km
    ):
        matching.reset_pending_community_offers(request.auth.pk)
    return {
        "receive_listing_matches": preference.receive_listing_matches,
        "receive_offers": preference.receive_offers,
        "receive_community_offers": preference.receive_community_offers,
        "community_offer_radius_km": preference.community_offer_radius_km,
    }


def _push_offer_payload(offer, notice=None):
    lng, lat = offer.lng, offer.lat
    if lng is not None and lat is not None:
        lng, lat = approximate_location(lng, lat)
    return {
        "id": notice.pk if notice else offer.pk,
        "title": offer.title,
        "description": offer.description,
        "kind": offer.kind,
        "mode": offer.mode,
        "price": str(offer.price) if offer.price is not None else None,
        "category": offer.category,
        "tags": offer.tags,
        "city": offer.city,
        "lng": lng,
        "lat": lat,
        "location_radius_m": ZONE_RADIUS_METERS if lng is not None else None,
        "owner_id": offer.owner_id,
        "owner": _public_name(offer.owner),
        "listing_id": offer.listing_id,
        "created_at": offer.created_at,
        "read_at": notice.read_at if notice else None,
    }


@market_router.post(
    "/push", auth=session_auth,
    response={201: CommunityPushActionOut, 400: ErrorOut, 404: ErrorOut, 429: ErrorOut},
)
@transaction.atomic
def send_community_push(request, payload: CommunityPushOfferIn, response: HttpResponse):
    response["Cache-Control"] = "private, no-store"
    User.objects.select_for_update().get(pk=request.auth.pk)
    if CommunityPushOffer.objects.filter(
        owner=request.auth,
        created_at__gte=timezone.now() - timedelta(days=1),
    ).count() >= settings.LIMEN_OPPORTUNITY_NEEDS_PER_DAY:
        return 429, {"detail": "community_push_rate_limited"}

    listing = None
    if payload.listing_id is not None:
        listing = Listing.objects.filter(
            pk=payload.listing_id, owner=request.auth, is_published=True,
            owner_paused=False,
            transaction_state=Listing.TransactionState.AVAILABLE,
        ).first()
        if listing is None:
            return 404, {"detail": "listing_not_available"}
        values = {
            "title": listing.title, "description": listing.description,
            "kind": listing.kind, "mode": listing.mode,
            "price": listing.price,
            "category": listing.category, "tags": listing.tags,
            "city": listing.city, "lng": listing.lng, "lat": listing.lat,
        }
    else:
        title, description = payload.title.strip(), payload.description.strip()
        if not title or len(title) > 80 or len(description) > 500:
            return 400, {"detail": "invalid_title_or_description"}
        if payload.kind not in Listing.Kind.values:
            return 400, {"detail": "invalid_kind"}
        if payload.mode not in Listing.Mode.values:
            return 400, {"detail": "invalid_mode"}
        try:
            price = rules._clean_price(
                str(payload.price) if payload.price is not None else "", payload.mode
            )
        except rules.ListingError as exc:
            return 400, {"detail": str(exc)}
        if not ListingCategory.objects.filter(slug=payload.category, is_active=True).exists():
            return 400, {"detail": "invalid_category"}
        if len(payload.tags) > 8:
            return 400, {"detail": "too_many_tags"}
        tags = []
        for tag in payload.tags:
            tag = tag.strip()
            if not tag or len(tag) > 30 or not rules._SLUG.fullmatch(tag):
                return 400, {"detail": "invalid_tag"}
            if tag not in tags:
                tags.append(tag)
        try:
            city, lng, lat = rules.clean_location(payload.city, payload.lng, payload.lat)
        except rules.ListingError as exc:
            return 400, {"detail": str(exc)}
        values = {
            "title": title, "description": description, "kind": payload.kind,
            "mode": payload.mode, "price": price, "category": payload.category, "tags": tags,
            "city": city, "lng": lng, "lat": lat,
        }
    offer = CommunityPushOffer.objects.create(owner=request.auth, listing=listing, **values)
    matching.send_community_push(offer)
    return 201, {"accepted": True}


@market_router.get("/push/received", auth=session_auth, response=list[CommunityPushOfferOut])
def received_community_pushes(
    request, response: HttpResponse,
    offset: int = Query(0, ge=0), limit: int = Query(50, ge=1, le=100),
):
    response["Cache-Control"] = "private, no-store"
    _deliver_pending_notices(request.auth, now=timezone.now())
    blocked = MemberBlock.objects.filter(
        Q(blocker_id=request.auth.pk, blocked_id=OuterRef("push_offer__owner_id"))
        | Q(blocked_id=request.auth.pk, blocker_id=OuterRef("push_offer__owner_id"))
    )
    notices = (
        OpportunityNotice.objects.filter(
            recipient=request.auth, push_offer__isnull=False,
            delivered_at__isnull=False, dismissed_at__isnull=True,
            responded_at__isnull=True,
            push_offer__status=CommunityPushOffer.Status.ACTIVE,
        )
        .annotate(_blocked=Exists(blocked)).filter(_blocked=False)
        .select_related("push_offer", "push_offer__owner")
        .order_by("-created_at", "-pk")[offset : offset + limit]
    )
    return [_push_offer_payload(row.push_offer, row) for row in notices]


@market_router.post(
    "/push/{notice_id}/ignore", auth=session_auth,
    response={200: OpportunityReadOut, 404: ErrorOut},
)
def ignore_community_push(request, notice_id: int):
    query = OpportunityNotice.objects.filter(
        pk=notice_id, recipient=request.auth, push_offer__isnull=False,
        delivered_at__isnull=False, dismissed_at__isnull=True,
    )
    if not query.exists():
        return 404, {"detail": "not_found"}
    query.update(read_at=timezone.now(), dismissed_at=timezone.now())
    return {"read": True}


@market_router.post(
    "/push/{notice_id}/respond", auth=session_auth,
    response={201: CommunityPushActionOut, 400: ErrorOut, 404: ErrorOut, 409: ErrorOut, 429: ErrorOut},
)
@transaction.atomic
def respond_to_community_push(
    request, notice_id: int, payload: CommunityPushResponseIn, response: HttpResponse
):
    response["Cache-Control"] = "private, no-store"
    body = payload.body.strip()
    if not 1 <= len(body) <= 1000:
        return 400, {"detail": "invalid_message"}
    notice = (
        OpportunityNotice.objects.select_for_update().select_related("push_offer", "push_offer__owner")
        .filter(
            pk=notice_id, recipient=request.auth, push_offer__isnull=False,
            delivered_at__isnull=False, dismissed_at__isnull=True,
            push_offer__status=CommunityPushOffer.Status.ACTIVE,
        ).first()
    )
    if notice is None:
        return 404, {"detail": "not_found"}
    if notice.responded_at is not None:
        return 409, {"detail": "push_already_answered"}
    if _members_blocked_between(request.auth.pk, notice.push_offer.owner_id):
        return 404, {"detail": "not_found"}
    sent_last_hour = (
        ListingMessage.objects.filter(
            sender=request.auth,
            created_at__gte=timezone.now() - timedelta(hours=1),
        ).count()
        + OpportunityMessage.objects.filter(
            sender=request.auth,
            created_at__gte=timezone.now() - timedelta(hours=1),
        ).count()
    )
    if sent_last_hour >= settings.LIMEN_OPPORTUNITY_MESSAGES_PER_HOUR:
        return 429, {"detail": "opportunity_message_rate_limited"}
    message = ListingMessage.objects.create(
        listing=None, listing_title=f"Push: {notice.push_offer.title}",
        sender=request.auth, recipient=notice.push_offer.owner, body=body,
    )
    notice.read_at = timezone.now()
    notice.responded_at = timezone.now()
    notice.save(update_fields=["read_at", "responded_at"])
    return 201, {"accepted": True, "message_id": message.pk}


@market_router.get(
    "/opportunities", auth=session_auth, response=list[OpportunityNoticeOut]
)
def my_opportunities(
    request,
    response: HttpResponse,
    offset: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=100),
):
    response["Cache-Control"] = "private, no-store"
    now = timezone.now()
    _deliver_pending_notices(request.auth, now=now)
    notices = (
        _exclude_blocked_notice_pairs(
            OpportunityNotice.objects.filter(
                recipient=request.auth,
                need__isnull=False,
                delivered_at__isnull=False,
                need__status=MarketNeed.Status.OPEN,
                need__expires_at__gt=now,
            ),
            request.auth,
        )
        .select_related("need", "need__owner")
        .order_by("-created_at", "-pk")[offset : offset + limit]
    )
    output = []
    for notice in notices:
        need = _need_payload(notice.need, owner_location=False)
        output.append(
            {
                "id": notice.pk,
                "need_id": notice.need_id,
                "title": need["title"],
                "description": need["description"],
                "kind": need["kind"],
                "mode": need["mode"],
                "category": need["category"],
                "tags": need["tags"],
                "city": need["city"],
                "lng": need["lng"],
                "lat": need["lat"],
                "location_radius_m": need["location_radius_m"],
                "radius_km": need["radius_km"],
                "owner_id": need["owner_id"],
                "owner": need["owner"],
                "created_at": notice.created_at,
                "read_at": notice.read_at,
                "is_community_offer": False,
            }
        )
    return output


def _deliver_pending_notices(user, *, now):
    with transaction.atomic():
        User.objects.select_for_update().get(pk=user.pk)
        window_start = now - timedelta(days=1)
        delivered_today = OpportunityNotice.objects.filter(
            recipient=user, delivered_at__gte=window_start
        ).count()
        remaining = max(0, settings.LIMEN_OPPORTUNITY_DAILY_LIMIT - delivered_today)
        if remaining:
            pending = OpportunityNotice.objects.filter(
                recipient=user,
                delivered_at__isnull=True,
            ).filter(
                Q(
                    need__status=MarketNeed.Status.OPEN,
                    need__expires_at__gt=now,
                )
                | Q(
                    push_offer__status=CommunityPushOffer.Status.ACTIVE,
                    recipient__opportunity_preferences__receive_offers=True,
                )
            )
            pending = _exclude_blocked_notice_pairs(pending, user)
            pending_ids = list(
                pending.order_by("created_at", "pk").values_list("pk", flat=True)[
                    :remaining
                ]
            )
            OpportunityNotice.objects.filter(pk__in=pending_ids).update(
                delivered_at=now,
                read_at=None,
            )


@market_router.get("/offers", auth=session_auth, response=list[OfferNoticeOut])
def my_offer_notices(
    request,
    response: HttpResponse,
    offset: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=100),
):
    response["Cache-Control"] = "private, no-store"
    now = timezone.now()
    _deliver_pending_notices(request.auth, now=now)
    notices = (
        _exclude_blocked_notice_pairs(
            OpportunityNotice.objects.filter(
                recipient=request.auth,
                listing__isnull=False,
                delivered_at__isnull=False,
                listing__is_published=True,
                listing__owner_paused=False,
                listing__transaction_state=Listing.TransactionState.AVAILABLE,
            ),
            request.auth,
        )
        .select_related("listing", "listing__owner")
        .prefetch_related(
            Prefetch("listing__images", queryset=ListingImage.objects.defer("data")),
            "listing__categories",
        )
        .order_by("-created_at", "-pk")[offset : offset + limit]
    )
    output = []
    for notice in notices:
        listing = notice.listing
        offer = _payload(listing)
        output.append(
            {
                "id": notice.pk,
                "listing_id": listing.pk,
                "title": offer["title"],
                "description": offer["description"],
                "kind": offer["kind"],
                "mode": offer["mode"],
                "category": offer["category"],
                "tags": offer["tags"],
                "city": offer["city"],
                "lng": offer["lng"],
                "lat": offer["lat"],
                "location_radius_m": offer["location_radius_m"],
                "owner_id": offer["author_id"],
                "owner": offer["author"],
                "created_at": notice.created_at,
                "read_at": notice.read_at,
                "is_community_offer": notice.is_community_offer,
            }
        )
    return output


@market_router.put(
    "/opportunities/{notice_id}/read",
    auth=session_auth,
    response={200: OpportunityReadOut, 404: ErrorOut},
)
def mark_opportunity_read(request, notice_id: int):
    delivered = OpportunityNotice.objects.filter(
        recipient=request.auth,
        pk=notice_id,
        delivered_at__isnull=False,
    )
    updated = delivered.filter(read_at__isnull=True).update(read_at=timezone.now())
    if not updated and not delivered.filter(read_at__isnull=False).exists():
        return 404, {"detail": "not_found"}
    return {"read": True}


def _opportunity_messages_for(need: MarketNeed, user: User):
    return (
        OpportunityMessage.objects.filter(need=need, is_hidden=False)
        .filter(Q(sender=user) | Q(recipient=user))
        .select_related("need", "sender", "recipient")
    )


def _opportunity_message_payload(message: OpportunityMessage) -> dict:
    return {
        "id": message.pk,
        "need_id": message.need_id,
        "need_title": message.need.title,
        "sender_id": message.sender_id,
        "recipient_id": message.recipient_id,
        "sender": _public_name(message.sender),
        "recipient": _public_name(message.recipient),
        "body": message.body,
        "read_at": message.read_at,
        "created_at": message.created_at,
    }


def _can_view_need(need: MarketNeed, user: User) -> bool:
    if _members_blocked_between(need.owner_id, user.pk):
        return False
    if need.owner_id == user.pk:
        return True
    if OpportunityNotice.objects.filter(
        need=need, recipient=user, delivered_at__isnull=False
    ).exists():
        return True
    # Keep an existing discussion available even if its need later closes or
    # its historical notice predates delivery tracking. Pending matches alone
    # must not reveal a need before the daily delivery cap allows it.
    return (
        OpportunityMessage.objects.filter(need=need)
        .filter(Q(sender=user) | Q(recipient=user))
        .exists()
    )


@market_router.get(
    "/needs/{need_id}/messages",
    auth=session_auth,
    response={200: list[OpportunityMessageOut], 404: ErrorOut},
)
def opportunity_messages(request, response: HttpResponse, need_id: int):
    response["Cache-Control"] = "private, no-store"
    need = MarketNeed.objects.filter(pk=need_id).first()
    if need is None or not _can_view_need(need, request.auth):
        return 404, {"detail": "not_found"}
    return [
        _opportunity_message_payload(message)
        for message in _opportunity_messages_for(need, request.auth)[:200]
    ]


@market_router.put(
    "/needs/{need_id}/messages/{message_id}/read",
    auth=session_auth,
    response={200: OpportunityReadOut, 404: ErrorOut},
)
def mark_opportunity_message_read(request, need_id: int, message_id: int):
    message = (
        OpportunityMessage.objects.filter(
            pk=message_id,
            need_id=need_id,
            recipient=request.auth,
            is_hidden=False,
        )
        .select_related("need")
        .first()
    )
    if message is None or not _can_view_need(message.need, request.auth):
        return 404, {"detail": "not_found"}
    OpportunityMessage.objects.filter(pk=message.pk, read_at__isnull=True).update(
        read_at=timezone.now()
    )
    return {"read": True}


@market_router.put(
    "/needs/{need_id}/messages/read",
    auth=session_auth,
    response={200: OpportunityReadOut, 404: ErrorOut},
)
def mark_opportunity_messages_read(
    request, need_id: int, payload: OpportunityMessageReadIn
):
    need = MarketNeed.objects.filter(pk=need_id).first()
    if need is None or not _can_view_need(need, request.auth):
        return 404, {"detail": "not_found"}
    OpportunityMessage.objects.filter(
        need=need,
        recipient=request.auth,
        pk__lte=payload.through_id,
        read_at__isnull=True,
        is_hidden=False,
    ).update(read_at=timezone.now())
    return {"read": True}


@market_router.post(
    "/needs/{need_id}/messages",
    auth=session_auth,
    response={201: OpportunityMessageOut, 400: ErrorOut, 404: ErrorOut, 429: ErrorOut},
)
def send_opportunity_message(request, need_id: int, payload: MessageIn):
    body = payload.body.strip()
    if not 1 <= len(body) <= 1000:
        return 400, {"detail": "invalid_message"}
    need = MarketNeed.objects.select_related("owner").filter(pk=need_id).first()
    if need is None:
        return 404, {"detail": "not_found"}

    if payload.reply_to is not None:
        previous = (
            _opportunity_messages_for(need, request.auth)
            .filter(pk=payload.reply_to)
            .first()
        )
        if previous is None:
            return 404, {"detail": "not_found"}
        recipient = (
            previous.recipient
            if previous.sender_id == request.auth.pk
            else previous.sender
        )
    else:
        if (
            need.status != MarketNeed.Status.OPEN
            or need.expires_at <= timezone.now()
            or need.owner_id == request.auth.pk
            or not OpportunityNotice.objects.filter(
                need=need,
                recipient=request.auth,
                delivered_at__isnull=False,
            ).exists()
        ):
            return 404, {"detail": "not_found"}
        recipient = need.owner

    if recipient.pk == request.auth.pk or not recipient.is_active:
        return 400, {"detail": "invalid_recipient"}
    if _members_blocked_between(request.auth.pk, recipient.pk):
        return 404, {"detail": "not_found"}
    with transaction.atomic():
        User.objects.select_for_update().get(pk=request.auth.pk)
        if (
            OpportunityMessage.objects.filter(
                sender=request.auth,
                created_at__gte=timezone.now() - timedelta(hours=1),
            ).count()
            >= settings.LIMEN_OPPORTUNITY_MESSAGES_PER_HOUR
        ):
            return 429, {"detail": "opportunity_message_rate_limited"}
        message = OpportunityMessage.objects.create(
            need=need,
            sender=request.auth,
            recipient=recipient,
            reply_to_id=payload.reply_to,
            body=body,
        )
        OpportunityNotice.objects.update_or_create(
            recipient=recipient,
            need=need,
            defaults={
                "read_at": None,
                "delivered_at": None,
                "created_at": timezone.now(),
            },
        )
    return 201, _opportunity_message_payload(message)


def _messages_for(user):
    return ListingMessage.objects.filter(
        Q(sender=user) | Q(recipient=user), is_hidden=False
    ).select_related("sender", "recipient", "listing")


def _opportunity_messages_with_participant(user):
    blocked_members = (
        MemberBlock.objects.filter(Q(blocker=user) | Q(blocked=user))
        .annotate(
            other_id=Case(
                When(blocker=user, then=F("blocked_id")),
                default=F("blocker_id"),
                output_field=IntegerField(),
            )
        )
        .values("other_id")
    )
    return (
        OpportunityMessage.objects.filter(Q(sender=user) | Q(recipient=user))
        .filter(is_hidden=False)
        .annotate(
            participant_id=Case(
                When(sender=user, then=F("recipient_id")),
                default=F("sender_id"),
                output_field=IntegerField(),
            )
        )
        .exclude(participant_id__in=Subquery(blocked_members))
    )


def _message_payload(message):
    return {
        "id": message.pk,
        "listing_id": message.listing_id,
        "listing_owner_id": message.listing.owner_id if message.listing_id else None,
        "listing_mode": message.listing.mode if message.listing_id else None,
        "listing_title": message.listing_title,
        "sender_id": message.sender_id,
        "sender": _public_name(message.sender),
        "recipient": _public_name(message.recipient),
        "body": "[Mensaje oculto por moderación]"
        if message.is_hidden
        else message.body,
        "created_at": message.created_at,
        "read_at": message.read_at,
    }


@market_router.get(
    "/unread-count",
    auth=session_auth,
    response=UnreadMessageCountOut,
)
def unread_message_count(request, response: HttpResponse):
    response["Cache-Control"] = "private, no-store"
    return {
        "messages": ListingMessage.objects.filter(
            recipient=request.auth, read_at__isnull=True, is_hidden=False
        ).count()
        + BarterMessage.objects.filter(
            Q(transaction__requester=request.auth)
            | Q(transaction__listing_owner=request.auth),
            read_at__isnull=True,
            is_hidden=False,
        )
        .exclude(sender=request.auth)
        .count()
        + BarterEvent.objects.filter(
            Q(transaction__requester=request.auth)
            | Q(transaction__listing_owner=request.auth),
            read_at__isnull=True,
        )
        .exclude(actor=request.auth)
        .count()
        + ListingTransactionEvent.objects.filter(
            Q(transaction__seller=request.auth) | Q(transaction__buyer=request.auth),
            read_at__isnull=True,
        )
        .exclude(actor=request.auth)
        .count()
        + _opportunity_messages_with_participant(request.auth)
        .filter(recipient=request.auth, read_at__isnull=True)
        .count()
    }


@market_router.get("/messages", auth=session_auth, response=list[MessageOut])
def messages(request, response: HttpResponse):
    response["Cache-Control"] = "private, no-store"
    return [_message_payload(message) for message in _messages_for(request.auth)[:100]]


def _message_conversation_rows(user, candidate_limit: int):
    messages_with_participant = _messages_for(user).annotate(
        participant_id=Case(
            When(sender=user, then=F("recipient_id")),
            default=F("sender_id"),
            output_field=IntegerField(),
        )
    )
    conversations = list(
        messages_with_participant.values("participant_id")
        .annotate(
            last_created_at=Max("created_at"),
            unread_count=Count("pk", filter=Q(recipient=user, read_at__isnull=True)),
        )
        .order_by("-last_created_at", "-participant_id")[:candidate_limit]
    )
    participant_ids = [row["participant_id"] for row in conversations]
    latest_message_ids = (
        messages_with_participant.filter(participant_id__in=participant_ids)
        .annotate(
            conversation_position=Window(
                expression=RowNumber(),
                partition_by=[F("participant_id")],
                order_by=[F("created_at").desc(), F("pk").desc()],
            )
        )
        .filter(conversation_position=1)
        .values("pk")
    )
    latest_messages = ListingMessage.objects.filter(
        pk__in=Subquery(latest_message_ids)
    ).select_related("sender", "recipient", "listing")
    latest_by_participant = {}
    for message in latest_messages:
        peer_id = (
            message.recipient_id if message.sender_id == user.pk else message.sender_id
        )
        latest_by_participant[peer_id] = message
    participants = User.objects.in_bulk(participant_ids)
    result_by_participant = {}
    for conversation in conversations:
        participant_id = conversation["participant_id"]
        participant = participants.get(participant_id)
        last_message = latest_by_participant.get(participant_id)
        if participant is None or last_message is None:
            continue
        result_by_participant[participant.pk] = {
            "participant_id": participant.pk,
            "participant": _public_name(participant),
            "last_message": _message_payload(last_message),
            "last_activity_at": last_message.created_at,
            "last_activity_kind": "listing",
            "last_activity_body": _message_payload(last_message)["body"],
            "last_activity_listing_title": last_message.listing_title,
            "last_activity_need_id": None,
            "last_activity_need_title": "",
            "unread_count": conversation["unread_count"],
        }

    barter_activity = list(
        BarterTransaction.objects.filter(Q(requester=user) | Q(listing_owner=user))
        .annotate(
            participant_id=Case(
                When(requester=user, then=F("listing_owner_id")),
                default=F("requester_id"),
                output_field=IntegerField(),
            ),
        )
        .values("participant_id")
        .annotate(
            last_activity_at=Max("updated_at"),
            unread_barter_count=Count(
                "messages",
                filter=Q(
                    messages__read_at__isnull=True,
                    messages__is_hidden=False,
                )
                & ~Q(messages__sender=user),
                distinct=True,
            ),
            unread_barter_event_count=Count(
                "events",
                filter=Q(events__read_at__isnull=True) & ~Q(events__actor=user),
                distinct=True,
            ),
        )
        .order_by("-last_activity_at", "-participant_id")[:candidate_limit]
    )
    barter_participant_ids = [
        activity["participant_id"] for activity in barter_activity
    ]
    latest_barter_transactions = (
        BarterTransaction.objects.filter(
            Q(requester=user, listing_owner_id__in=barter_participant_ids)
            | Q(listing_owner=user, requester_id__in=barter_participant_ids)
        )
        .annotate(
            participant_id=Case(
                When(requester=user, then=F("listing_owner_id")),
                default=F("requester_id"),
                output_field=IntegerField(),
            ),
            conversation_position=Window(
                expression=RowNumber(),
                partition_by=[F("participant_id")],
                order_by=[F("updated_at").desc(), F("pk").desc()],
            ),
        )
        .filter(conversation_position=1)
        .order_by()
        .select_related("requester", "listing_owner")
    )
    latest_barter_by_participant = {
        exchange.participant_id: exchange for exchange in latest_barter_transactions
    }
    for activity in barter_activity:
        participant_id = activity["participant_id"]
        exchange = latest_barter_by_participant.get(participant_id)
        if exchange is None:
            continue
        row = result_by_participant.get(participant_id)
        if row is None:
            participant = (
                exchange.listing_owner
                if exchange.requester_id == user.pk
                else exchange.requester
            )
            row = {
                "participant_id": participant.pk,
                "participant": _public_name(participant),
                "last_message": None,
                "last_activity_at": exchange.updated_at,
                "last_activity_kind": "barter",
                "last_activity_body": "",
                "last_activity_listing_title": exchange.target_title,
                "last_activity_need_id": None,
                "last_activity_need_title": "",
                "unread_count": 0,
            }
            result_by_participant[participant_id] = row
        row["unread_count"] += (
            activity["unread_barter_count"] + activity["unread_barter_event_count"]
        )
        if exchange.updated_at > row["last_activity_at"]:
            row.update(
                last_message=None,
                last_activity_at=exchange.updated_at,
                last_activity_kind="barter",
                last_activity_body="",
                last_activity_listing_title=exchange.target_title,
                last_activity_need_id=None,
                last_activity_need_title="",
            )

    listing_transaction_activity = list(
        ListingTransaction.objects.filter(Q(seller=user) | Q(buyer=user))
        .annotate(
            participant_id=Case(
                When(seller=user, then=F("buyer_id")),
                default=F("seller_id"),
                output_field=IntegerField(),
            ),
        )
        .values("participant_id")
        .annotate(
            last_activity_at=Max("updated_at"),
            unread_transaction_count=Count(
                "events",
                filter=Q(events__read_at__isnull=True) & ~Q(events__actor=user),
                distinct=True,
            ),
        )
        .order_by("-last_activity_at", "-participant_id")[:candidate_limit]
    )
    listing_transaction_peer_ids = [
        activity["participant_id"] for activity in listing_transaction_activity
    ]
    latest_listing_transactions = (
        ListingTransaction.objects.filter(
            Q(seller=user, buyer_id__in=listing_transaction_peer_ids)
            | Q(buyer=user, seller_id__in=listing_transaction_peer_ids)
        )
        .annotate(
            participant_id=Case(
                When(seller=user, then=F("buyer_id")),
                default=F("seller_id"),
                output_field=IntegerField(),
            ),
            conversation_position=Window(
                expression=RowNumber(),
                partition_by=[F("participant_id")],
                order_by=[F("updated_at").desc(), F("pk").desc()],
            ),
        )
        .filter(conversation_position=1)
        .order_by()
        .select_related("seller", "buyer")
    )
    latest_listing_transaction_by_participant = {
        record.participant_id: record for record in latest_listing_transactions
    }
    for activity in listing_transaction_activity:
        participant_id = activity["participant_id"]
        record = latest_listing_transaction_by_participant.get(participant_id)
        if record is None:
            continue
        row = result_by_participant.get(participant_id)
        if row is None:
            participant = record.buyer if record.seller_id == user.pk else record.seller
            row = {
                "participant_id": participant.pk,
                "participant": _public_name(participant),
                "last_message": None,
                "last_activity_at": record.updated_at,
                "last_activity_kind": "transaction",
                "last_activity_body": "",
                "last_activity_listing_title": record.listing_title,
                "last_activity_need_id": None,
                "last_activity_need_title": "",
                "unread_count": 0,
            }
            result_by_participant[participant_id] = row
        row["unread_count"] += activity["unread_transaction_count"]
        if record.updated_at > row["last_activity_at"]:
            row.update(
                last_message=None,
                last_activity_at=record.updated_at,
                last_activity_kind="transaction",
                last_activity_body="",
                last_activity_listing_title=record.listing_title,
                last_activity_need_id=None,
                last_activity_need_title="",
            )

    opportunity_messages = _opportunity_messages_with_participant(user)
    opportunity_activity = list(
        opportunity_messages.values("participant_id")
        .annotate(
            last_created_at=Max("created_at"),
            unread_opportunity_count=Count(
                "pk", filter=Q(recipient=user, read_at__isnull=True)
            ),
        )
        .order_by("-last_created_at", "-participant_id")[:candidate_limit]
    )
    opportunity_participant_ids = [
        activity["participant_id"] for activity in opportunity_activity
    ]
    latest_opportunity_message_ids = (
        opportunity_messages.filter(participant_id__in=opportunity_participant_ids)
        .annotate(
            conversation_position=Window(
                expression=RowNumber(),
                partition_by=[F("participant_id")],
                order_by=[F("created_at").desc(), F("pk").desc()],
            )
        )
        .filter(conversation_position=1)
        .values("pk")
    )
    latest_opportunity_messages = OpportunityMessage.objects.filter(
        pk__in=Subquery(latest_opportunity_message_ids)
    ).select_related("need", "sender")
    latest_opportunity_by_participant = {}
    for message in latest_opportunity_messages:
        participant_id = (
            message.recipient_id if message.sender_id == user.pk else message.sender_id
        )
        latest_opportunity_by_participant[participant_id] = message

    participants = User.objects.in_bulk(opportunity_participant_ids)
    for activity in opportunity_activity:
        participant_id = activity["participant_id"]
        message = latest_opportunity_by_participant.get(participant_id)
        participant = participants.get(participant_id)
        if participant is None or message is None:
            continue
        row = result_by_participant.get(participant_id)
        if row is None:
            row = {
                "participant_id": participant.pk,
                "participant": _public_name(participant),
                "last_message": None,
                "last_activity_at": message.created_at,
                "last_activity_kind": "opportunity",
                "last_activity_body": message.body,
                "last_activity_listing_title": "",
                "last_activity_need_id": message.need_id,
                "last_activity_need_title": message.need.title,
                "unread_count": 0,
            }
            result_by_participant[participant_id] = row
        row["unread_count"] += activity["unread_opportunity_count"]
        if message.created_at > row["last_activity_at"]:
            row.update(
                last_activity_at=message.created_at,
                last_activity_kind="opportunity",
                last_activity_body=message.body,
                last_activity_listing_title="",
                last_activity_need_id=message.need_id,
                last_activity_need_title=message.need.title,
            )

    return sorted(
        result_by_participant.values(),
        key=lambda row: (row["last_activity_at"], row["participant_id"]),
        reverse=True,
    )


@market_router.get(
    "/messages/conversations",
    auth=session_auth,
    response=list[MessageConversationOut],
)
def message_conversations(request, response: HttpResponse):
    """Return the legacy bounded inbox list for existing clients."""
    response["Cache-Control"] = "private, no-store"
    return _message_conversation_rows(request.auth, 100)[:100]


@market_router.get(
    "/messages/conversation-list",
    auth=session_auth,
    response=MessageConversationListOut,
)
def message_conversation_list(
    request,
    response: HttpResponse,
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
):
    """Return a page of inbox contacts ordered by latest activity."""
    response["Cache-Control"] = "private, no-store"
    candidates = _message_conversation_rows(request.auth, offset + limit + 1)
    page = candidates[offset : offset + limit]
    next_offset = offset + len(page) if len(candidates) > offset + limit else None
    return {
        "items": page,
        "has_more": next_offset is not None,
        "next_offset": next_offset,
    }


@market_router.get(
    "/messages/conversations/{participant_id}",
    auth=session_auth,
    response=MessageConversationPageOut,
)
def message_conversation(
    request,
    response: HttpResponse,
    participant_id: int,
    before_id: int | None = None,
    limit: int = 50,
):
    """Read one person's chronological message history, newest page first."""
    response["Cache-Control"] = "private, no-store"
    if (
        participant_id == request.auth.pk
        or not User.objects.filter(pk=participant_id).exists()
    ):
        return {"items": [], "has_more": False, "next_before_id": None}
    query = _messages_for(request.auth).filter(
        Q(sender_id=request.auth.pk, recipient_id=participant_id)
        | Q(sender_id=participant_id, recipient_id=request.auth.pk)
    )
    if before_id is not None:
        query = query.filter(pk__lt=before_id)
    rows = list(query.order_by("-created_at", "-pk")[: min(max(limit, 1), 100) + 1])
    has_more = len(rows) > min(max(limit, 1), 100)
    rows = rows[: min(max(limit, 1), 100)]
    rows.reverse()
    return {
        "items": [_message_payload(message) for message in rows],
        "has_more": has_more,
        "next_before_id": rows[0].pk if has_more and rows else None,
    }


@market_router.get(
    "/messages/conversations/{participant_id}/opportunity-messages",
    auth=session_auth,
    response=OpportunityMessagePageOut,
)
def opportunity_message_conversation(
    request,
    response: HttpResponse,
    participant_id: int,
    before_id: int | None = None,
    limit: int = Query(50, ge=1, le=100),
):
    """Return one participant's need discussions, newest page first."""
    response["Cache-Control"] = "private, no-store"
    if (
        participant_id == request.auth.pk
        or not User.objects.filter(pk=participant_id).exists()
        or _members_blocked_between(request.auth.pk, participant_id)
    ):
        return {"items": [], "has_more": False, "next_before_id": None}
    query = _opportunity_messages_with_participant(request.auth).filter(
        participant_id=participant_id
    )
    if before_id is not None:
        query = query.filter(pk__lt=before_id)
    rows = list(
        query.select_related("need", "sender", "recipient").order_by(
            "-created_at", "-pk"
        )[: limit + 1]
    )
    has_more = len(rows) > limit
    rows = rows[:limit]
    rows.reverse()
    return {
        "items": [_opportunity_message_payload(message) for message in rows],
        "has_more": has_more,
        "next_before_id": rows[0].pk if has_more and rows else None,
    }


@market_router.post(
    "/messages/conversations/{participant_id}",
    auth=session_auth,
    response={201: MessageOut, 400: ErrorOut, 404: ErrorOut},
)
def send_general_message(
    request,
    response: HttpResponse,
    participant_id: int,
    payload: MessageIn,
):
    """Send an unlinked message to a person already in the user's inbox."""
    response["Cache-Control"] = "private, no-store"
    body = payload.body.strip()
    if not 1 <= len(body) <= 1000:
        return 400, {"detail": "invalid_message"}

    sender = request.auth
    recipient = User.objects.filter(pk=participant_id, is_active=True).first()
    if recipient is None or recipient.pk == sender.pk:
        return 404, {"detail": "not_found"}
    if _members_blocked_between(sender.pk, recipient.pk):
        return 404, {"detail": "not_found"}

    has_message_history = (
        _messages_for(sender)
        .filter(
            Q(sender=sender, recipient=recipient)
            | Q(sender=recipient, recipient=sender)
        )
        .exists()
    )
    has_barter_history = BarterTransaction.objects.filter(
        Q(requester=sender, listing_owner=recipient)
        | Q(requester=recipient, listing_owner=sender)
    ).exists()
    has_opportunity_history = OpportunityMessage.objects.filter(
        Q(sender=sender, recipient=recipient) | Q(sender=recipient, recipient=sender),
        is_hidden=False,
    ).exists()
    if (
        not has_message_history
        and not has_barter_history
        and not has_opportunity_history
    ):
        return 404, {"detail": "not_found"}

    message = ListingMessage.objects.create(
        listing=None,
        listing_title="",
        sender=sender,
        recipient=recipient,
        body=body,
    )
    return 201, _message_payload(message)


@market_router.put(
    "/messages/{message_id}/read",
    auth=session_auth,
    response={200: MessageReadOut, 404: ErrorOut},
)
def mark_message_read(request, message_id: int):
    updated = ListingMessage.objects.filter(
        pk=message_id,
        recipient=request.auth,
        is_hidden=False,
        read_at__isnull=True,
    ).update(read_at=timezone.now())
    exists = ListingMessage.objects.filter(
        pk=message_id, recipient=request.auth, is_hidden=False
    ).exists()
    if not exists:
        return 404, {"detail": "not_found"}
    return {"read": bool(updated) or exists}


@market_router.post(
    "/messages/{listing_id}",
    auth=session_auth,
    response={201: MessageOut, 400: ErrorOut, 404: ErrorOut},
)
def send_message(request, listing_id: int, payload: MessageIn):
    body = payload.body.strip()
    if not 1 <= len(body) <= 1000:
        return 400, {"detail": "invalid_message"}

    if payload.reply_to is not None:
        previous = _messages_for(request.auth).filter(pk=payload.reply_to).first()
        if previous is None or (previous.listing_id or 0) != listing_id:
            return 404, {"detail": "not_found"}
        listing_id, title = previous.listing_id, previous.listing_title
        recipient = (
            previous.recipient
            if previous.sender_id == request.auth.pk
            else previous.sender
        )
    else:
        listing = (
            Listing.objects.select_related("owner")
            .filter(
                pk=listing_id,
                is_published=True,
                owner_paused=False,
                transaction_state=Listing.TransactionState.AVAILABLE,
            )
            .first()
        )
        if listing is None:
            return 404, {"detail": "not_found"}
        title, recipient = listing.title, listing.owner

    if recipient.pk == request.auth.pk or not recipient.is_active:
        return 400, {"detail": "invalid_recipient"}
    if _members_blocked_between(request.auth.pk, recipient.pk):
        return 404, {"detail": "not_found"}
    message = ListingMessage.objects.create(
        listing_id=listing_id,
        listing_title=title,
        sender=request.auth,
        recipient=recipient,
        body=body,
    )
    return 201, _message_payload(message)


@market_router.post(
    "/messages/{message_id}/reports",
    auth=session_auth,
    response={
        201: MessageReportOut,
        400: ErrorOut,
        404: ErrorOut,
        409: ErrorOut,
        429: ErrorOut,
    },
)
@transaction.atomic
def create_message_report(request, message_id: int, payload: MessageReportIn):
    message = (
        _messages_for(request.auth)
        .select_related("sender", "recipient")
        .filter(pk=message_id)
        .first()
    )
    if message is None or message.is_hidden:
        return 404, {"detail": "not_found"}
    return _create_message_report(request, message, "listing", payload)


@market_router.post(
    "/barters/messages/{message_id}/reports",
    auth=session_auth,
    response={
        201: MessageReportOut,
        400: ErrorOut,
        404: ErrorOut,
        409: ErrorOut,
        429: ErrorOut,
    },
)
@transaction.atomic
def create_barter_message_report(request, message_id: int, payload: MessageReportIn):
    message = (
        BarterMessage.objects.filter(pk=message_id)
        .filter(
            Q(transaction__requester=request.auth)
            | Q(transaction__listing_owner=request.auth)
        )
        .select_related(
            "sender", "transaction__requester", "transaction__listing_owner"
        )
        .first()
    )
    if message is None:
        return 404, {"detail": "not_found"}
    transaction = message.transaction
    recipient = (
        transaction.listing_owner
        if message.sender_id == transaction.requester_id
        else transaction.requester
    )
    return _create_message_report(
        request, message, "barter", payload, recipient=recipient
    )


@market_router.post(
    "/opportunity-messages/{message_id}/reports",
    auth=session_auth,
    response={
        201: MessageReportOut,
        400: ErrorOut,
        404: ErrorOut,
        409: ErrorOut,
        429: ErrorOut,
    },
)
@transaction.atomic
def create_opportunity_message_report(
    request, message_id: int, payload: MessageReportIn
):
    message = (
        OpportunityMessage.objects.filter(pk=message_id)
        .filter(Q(sender=request.auth) | Q(recipient=request.auth))
        .select_related("sender", "recipient")
        .first()
    )
    if message is None:
        return 404, {"detail": "not_found"}
    return _create_message_report(request, message, "opportunity", payload)


def _record_barter_event(exchange, actor, action, from_status, *, offer=None):
    return BarterEvent.objects.create(
        transaction=exchange,
        actor=actor,
        actor_name=_public_name(actor),
        action=action,
        from_status=from_status,
        to_status=exchange.status,
        offer=offer,
    )


def _barter_payload(exchange):
    events = exchange.events.all()
    if "events" not in getattr(exchange, "_prefetched_objects_cache", {}):
        events = events.select_related("actor")
    offers = getattr(exchange, "visible_offers", None)
    if offers is None:
        offers = exchange.offers.select_related("proposed_by").all()
    messages = getattr(exchange, "visible_messages", None)
    if messages is None:
        messages = exchange.messages.filter(is_hidden=False).select_related("sender")
    return {
        "id": exchange.pk,
        "target_listing_id": exchange.target_listing_id,
        "target_title": exchange.target_title,
        "requester_id": exchange.requester_id,
        "requester": _public_name(exchange.requester),
        "listing_owner_id": exchange.listing_owner_id,
        "listing_owner": _public_name(exchange.listing_owner),
        "status": exchange.status,
        "requester_confirmed": exchange.requester_confirmed_at is not None,
        "owner_confirmed": exchange.owner_confirmed_at is not None,
        "offers": [
            {
                "id": offer.pk,
                "proposed_by_id": offer.proposed_by_id,
                "proposed_by": _public_name(offer.proposed_by),
                "offered_listing_id": offer.offered_listing_id,
                "offered_title": offer.offered_title,
                "status": offer.status,
                "created_at": offer.created_at,
            }
            for offer in offers
        ],
        "events": [
            {
                "id": event.pk,
                "actor_id": event.actor_id,
                "actor": event.actor_name,
                "action": event.action,
                "from_status": event.from_status,
                "to_status": event.to_status,
                "offer_id": event.offer_id,
                "created_at": event.created_at,
                "read_at": event.read_at,
            }
            for event in events
        ],
        "messages": [
            {
                "id": message.pk,
                "sender_id": message.sender_id,
                "sender": _public_name(message.sender),
                "body": message.body,
                "created_at": message.created_at,
                "read_at": message.read_at,
            }
            for message in messages
        ],
        "created_at": exchange.created_at,
        "updated_at": exchange.updated_at,
    }


def _barter_for_user(exchange_id, user, *, lock=False):
    exchanges = BarterTransaction.objects.filter(pk=exchange_id).filter(
        Q(requester=user) | Q(listing_owner=user)
    )
    if lock:
        exchanges = exchanges.select_for_update()
    else:
        exchanges = exchanges.select_related(
            "requester", "listing_owner", "target_listing"
        )
    return exchanges.first()


def _lock_barter_listing_pair(exchange, offer, *, require_both):
    target_id = exchange.target_listing_id
    offered_id = offer.offered_listing_id if offer else None
    listing_ids = {listing_id for listing_id in (target_id, offered_id) if listing_id}
    if require_both and (not target_id or not offered_id or len(listing_ids) != 2):
        return None
    listings = list(
        Listing.objects.select_for_update().filter(pk__in=listing_ids).order_by("pk")
    )
    if require_both and {listing.pk for listing in listings} != listing_ids:
        return None
    return listings


def _has_competing_accepted_barter(exchange, listing_ids):
    if not listing_ids:
        return False
    return (
        BarterTransaction.objects.filter(status=BarterTransaction.Status.ACCEPTED)
        .exclude(pk=exchange.pk)
        .filter(
            Q(target_listing_id__in=listing_ids)
            | Q(
                offers__status=BarterOffer.Status.ACCEPTED,
                offers__offered_listing_id__in=listing_ids,
            )
        )
        .exists()
    )


def _barter_transactions_for(user, participant_id):
    participant_filter = Q(requester=user) | Q(listing_owner=user)
    if participant_id is not None:
        if participant_id == user.pk:
            return BarterTransaction.objects.none()
        participant_filter &= Q(
            Q(requester=user, listing_owner_id=participant_id)
            | Q(listing_owner=user, requester_id=participant_id)
        )
    return (
        BarterTransaction.objects.filter(participant_filter)
        .select_related("requester", "listing_owner", "target_listing")
        .prefetch_related(
            Prefetch(
                "offers",
                queryset=BarterOffer.objects.select_related("proposed_by"),
                to_attr="visible_offers",
            ),
            "events__actor",
            Prefetch(
                "messages",
                queryset=BarterMessage.objects.filter(is_hidden=False).select_related(
                    "sender"
                ),
                to_attr="visible_messages",
            ),
        )
    )


@market_router.get(
    "/barters/page", auth=session_auth, response=BarterTransactionPageOut
)
def barter_page(
    request,
    response: HttpResponse,
    participant_id: int | None = None,
    offset: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=PAGE_SIZE_MAX),
):
    response["Cache-Control"] = "private, no-store"
    page = list(
        _barter_transactions_for(request.auth, participant_id)[
            offset : offset + limit + 1
        ]
    )
    items = page[:limit]
    return {
        "items": [_barter_payload(exchange) for exchange in items],
        "offset": offset,
        "limit": limit,
        "next_offset": offset + limit if len(page) > limit else None,
    }


@market_router.get("/barters", auth=session_auth, response=list[BarterTransactionOut])
def barters(request, response: HttpResponse, participant_id: int | None = None):
    response["Cache-Control"] = "private, no-store"
    exchanges = _barter_transactions_for(request.auth, participant_id)[:100]
    return [_barter_payload(exchange) for exchange in exchanges]


@market_router.put(
    "/barters/messages/{message_id}/read",
    auth=session_auth,
    response={200: MessageReadOut, 404: ErrorOut},
)
def mark_barter_message_read(request, message_id: int):
    updated = (
        BarterMessage.objects.filter(
            pk=message_id,
            is_hidden=False,
            read_at__isnull=True,
        )
        .filter(
            Q(transaction__requester=request.auth)
            | Q(transaction__listing_owner=request.auth)
        )
        .exclude(sender=request.auth)
        .update(read_at=timezone.now())
    )
    exists = (
        BarterMessage.objects.filter(
            pk=message_id,
            is_hidden=False,
        )
        .filter(
            Q(transaction__requester=request.auth)
            | Q(transaction__listing_owner=request.auth)
        )
        .exclude(sender=request.auth)
        .exists()
    )
    if not exists:
        return 404, {"detail": "not_found"}
    return {"read": bool(updated) or exists}


@market_router.put(
    "/barters/events/{event_id}/read",
    auth=session_auth,
    response={200: MessageReadOut, 404: ErrorOut},
)
def mark_barter_event_read(request, event_id: int):
    updated = (
        BarterEvent.objects.filter(
            pk=event_id,
            read_at__isnull=True,
        )
        .filter(
            Q(transaction__requester=request.auth)
            | Q(transaction__listing_owner=request.auth)
        )
        .exclude(actor=request.auth)
        .update(read_at=timezone.now())
    )
    exists = (
        BarterEvent.objects.filter(
            pk=event_id,
        )
        .filter(
            Q(transaction__requester=request.auth)
            | Q(transaction__listing_owner=request.auth)
        )
        .exclude(actor=request.auth)
        .exists()
    )
    if not exists:
        return 404, {"detail": "not_found"}
    return {"read": bool(updated) or exists}


@market_router.get(
    "/barter-listings", auth=session_auth, response=list[BarterListingOut]
)
def barter_listings(request, response: HttpResponse, offset: int = Query(0, ge=0)):
    response["Cache-Control"] = "private, no-store"
    return list(
        Listing.objects.filter(
            owner=request.auth,
            is_published=True,
            owner_paused=False,
            transaction_state=Listing.TransactionState.AVAILABLE,
        )
        .order_by("-created_at", "-pk")
        .values("id", "title")[offset : offset + PAGE_SIZE_MAX]
    )


@market_router.post(
    "/barters/{target_listing_id}",
    auth=session_auth,
    response={201: BarterTransactionOut, 400: ErrorOut, 404: ErrorOut},
)
@transaction.atomic
def create_barter(request, target_listing_id: int, payload: BarterProposalIn):
    listing_ids = {target_listing_id, payload.offered_listing_id}
    if len(listing_ids) != 2:
        return 400, {"detail": "invalid_barter"}
    listings = {
        listing.pk: listing
        for listing in Listing.objects.select_for_update()
        .filter(pk__in=listing_ids)
        .order_by("pk")
    }
    target = listings.get(target_listing_id)
    offered = listings.get(payload.offered_listing_id)
    if target is None or offered is None:
        return 404, {"detail": "not_found"}
    if (
        not target.is_published
        or target.owner_paused
        or target.transaction_state != Listing.TransactionState.AVAILABLE
        or offered.owner_id != request.auth.pk
        or not offered.is_published
        or offered.owner_paused
        or offered.transaction_state != Listing.TransactionState.AVAILABLE
    ):
        return 404, {"detail": "not_found"}
    if target.owner_id == request.auth.pk or target.mode == Listing.Mode.PESOS:
        return 400, {"detail": "invalid_barter"}
    if _members_blocked_between(request.auth.pk, target.owner_id):
        return 404, {"detail": "not_found"}
    exchange = BarterTransaction.objects.create(
        target_listing=target,
        target_title=target.title,
        requester=request.auth,
        listing_owner=target.owner,
    )
    offer_record = BarterOffer.objects.create(
        transaction=exchange,
        proposed_by=request.auth,
        offered_listing=offered,
        offered_title=offered.title,
    )
    _record_barter_event(
        exchange,
        request.auth,
        BarterEvent.Action.OFFER_CREATED,
        "",
        offer=offer_record,
    )
    return 201, _barter_payload(exchange)


@market_router.post(
    "/barters/{exchange_id}/offers",
    auth=session_auth,
    response={200: BarterTransactionOut, 400: ErrorOut, 404: ErrorOut},
)
@transaction.atomic
def barter_offer_action(request, exchange_id: int, payload: BarterActionIn):
    exchange = _barter_for_user(exchange_id, request.auth, lock=True)
    if exchange is None:
        return 404, {"detail": "not_found"}
    if _members_blocked_between(exchange.requester_id, exchange.listing_owner_id):
        return 404, {"detail": "not_found"}
    if (
        payload.offered_listing_id is None
        or exchange.status != BarterTransaction.Status.PENDING
    ):
        return 400, {"detail": "invalid_barter_state"}
    current = exchange.offers.filter(status=BarterOffer.Status.PENDING).last()
    if current is None or current.proposed_by_id == request.auth.pk:
        return 400, {"detail": "invalid_barter_state"}
    offered = (
        Listing.objects.select_for_update()
        .filter(
            pk=payload.offered_listing_id,
            owner=request.auth,
            is_published=True,
            owner_paused=False,
            transaction_state=Listing.TransactionState.AVAILABLE,
        )
        .first()
    )
    if offered is None or offered.pk == exchange.target_listing_id:
        return 400, {"detail": "invalid_listing"}
    current.status = BarterOffer.Status.SUPERSEDED
    current.save(update_fields=["status"])
    offer_record = BarterOffer.objects.create(
        transaction=exchange,
        proposed_by=request.auth,
        offered_listing=offered,
        offered_title=offered.title,
    )
    _record_barter_event(
        exchange,
        request.auth,
        BarterEvent.Action.COUNTEROFFER,
        exchange.status,
        offer=offer_record,
    )
    exchange.updated_at = timezone.now()
    exchange.save(update_fields=["updated_at"])
    return _barter_payload(_barter_for_user(exchange_id, request.auth))


@market_router.post(
    "/barters/{exchange_id}/actions/{action}",
    auth=session_auth,
    response={200: BarterTransactionOut, 400: ErrorOut, 404: ErrorOut},
)
@transaction.atomic
def barter_action(request, exchange_id: int, action: str):
    exchange = _barter_for_user(exchange_id, request.auth, lock=True)
    if exchange is None:
        return 404, {"detail": "not_found"}
    if action in {"accept", "confirm"} and _members_blocked_between(
        exchange.requester_id, exchange.listing_owner_id
    ):
        return 404, {"detail": "not_found"}
    from_status = exchange.status
    current = exchange.offers.filter(status=BarterOffer.Status.PENDING).last()
    if action in {"accept", "reject"}:
        if (
            exchange.status != BarterTransaction.Status.PENDING
            or current is None
            or current.proposed_by_id == request.auth.pk
        ):
            return 400, {"detail": "invalid_barter_state"}
        reserved_listings = []
        if action == "accept":
            listings = _lock_barter_listing_pair(exchange, current, require_both=True)
            if listings is None or any(
                listing.transaction_state != Listing.TransactionState.AVAILABLE
                for listing in listings
            ):
                return 400, {"detail": "barter_listing_unavailable"}
            reserved_listings = [
                listing
                for listing in listings
                if listing.fulfillment_mode == Listing.FulfillmentMode.ONE_TIME
            ]
            if _has_competing_accepted_barter(
                exchange, {listing.pk for listing in reserved_listings}
            ):
                return 400, {"detail": "barter_listing_unavailable"}
        current.status = (
            BarterOffer.Status.ACCEPTED
            if action == "accept"
            else BarterOffer.Status.REJECTED
        )
        current.save(update_fields=["status"])
        exchange.status = (
            BarterTransaction.Status.ACCEPTED
            if action == "accept"
            else BarterTransaction.Status.REJECTED
        )
        if action == "accept":
            exchange.listings_reserved = bool(reserved_listings)
            for listing in reserved_listings:
                listing.transaction_state = Listing.TransactionState.RESERVED
                listing.save(update_fields=["transaction_state"])
                matching.notify_listing_needs(listing)
    elif action == "cancel":
        if exchange.status not in {
            BarterTransaction.Status.PENDING,
            BarterTransaction.Status.ACCEPTED,
        }:
            return 400, {"detail": "invalid_barter_state"}
        if (
            exchange.status == BarterTransaction.Status.ACCEPTED
            and exchange.listings_reserved
        ):
            accepted_offer = exchange.offers.filter(
                status=BarterOffer.Status.ACCEPTED
            ).last()
            listings = _lock_barter_listing_pair(
                exchange, accepted_offer, require_both=False
            )
            if any(
                listing.fulfillment_mode == Listing.FulfillmentMode.ONE_TIME
                and listing.transaction_state != Listing.TransactionState.RESERVED
                for listing in listings
            ):
                return 400, {"detail": "barter_listing_unavailable"}
            for listing in listings:
                if listing.fulfillment_mode == Listing.FulfillmentMode.ONE_TIME:
                    listing.transaction_state = Listing.TransactionState.AVAILABLE
                    listing.save(update_fields=["transaction_state"])
                    matching.notify_listing_needs(listing)
            exchange.listings_reserved = False
        exchange.status = BarterTransaction.Status.CANCELLED
    elif action == "confirm":
        if exchange.status != BarterTransaction.Status.ACCEPTED:
            return 400, {"detail": "invalid_barter_state"}
        field = (
            "requester_confirmed_at"
            if exchange.requester_id == request.auth.pk
            else "owner_confirmed_at"
        )
        if getattr(exchange, field) is not None:
            return 400, {"detail": "invalid_barter_state"}
        setattr(exchange, field, timezone.now())
        if exchange.requester_confirmed_at and exchange.owner_confirmed_at:
            accepted_offer = exchange.offers.filter(
                status=BarterOffer.Status.ACCEPTED
            ).last()
            listings = _lock_barter_listing_pair(
                exchange, accepted_offer, require_both=False
            )
            one_time_listings = [
                listing
                for listing in listings
                if listing.fulfillment_mode == Listing.FulfillmentMode.ONE_TIME
            ]
            expected_state = (
                Listing.TransactionState.RESERVED
                if exchange.listings_reserved
                else Listing.TransactionState.AVAILABLE
            )
            if any(
                listing.transaction_state != expected_state
                for listing in one_time_listings
            ) or _has_competing_accepted_barter(
                exchange, {listing.pk for listing in one_time_listings}
            ):
                return 400, {"detail": "barter_listing_unavailable"}
            exchange.status = BarterTransaction.Status.COMPLETED
            for listing in one_time_listings:
                listing.transaction_state = Listing.TransactionState.SOLD
                listing.save(update_fields=["transaction_state"])
                matching.notify_listing_needs(listing)
            exchange.listings_reserved = False
    else:
        return 400, {"detail": "invalid_action"}
    exchange.save()
    event_action = {
        "accept": BarterEvent.Action.ACCEPTED,
        "reject": BarterEvent.Action.REJECTED,
        "cancel": BarterEvent.Action.CANCELLED,
        "confirm": BarterEvent.Action.COMPLETION_CONFIRMED,
    }[action]
    _record_barter_event(exchange, request.auth, event_action, from_status)
    return _barter_payload(_barter_for_user(exchange_id, request.auth))


@market_router.post(
    "/barters/{exchange_id}/messages",
    auth=session_auth,
    response={201: BarterMessageOut, 400: ErrorOut, 404: ErrorOut, 429: ErrorOut},
)
@transaction.atomic
def barter_message(request, exchange_id: int, payload: BarterMessageIn):
    exchange = _barter_for_user(exchange_id, request.auth, lock=True)
    body = payload.body.strip()
    if exchange is None:
        return 404, {"detail": "not_found"}
    if _members_blocked_between(exchange.requester_id, exchange.listing_owner_id):
        return 404, {"detail": "not_found"}
    if (
        not body
        or len(body) > 1000
        or exchange.status
        in {
            BarterTransaction.Status.REJECTED,
            BarterTransaction.Status.CANCELLED,
            BarterTransaction.Status.COMPLETED,
        }
    ):
        return 400, {"detail": "invalid_message"}
    User.objects.select_for_update().get(pk=request.auth.pk)
    if (
        BarterMessage.objects.filter(
            sender=request.auth,
            created_at__gte=timezone.now() - timedelta(hours=1),
        ).count()
        >= settings.LIMEN_BARTER_MESSAGES_PER_HOUR
    ):
        return 429, {"detail": "barter_message_rate_limited"}
    message = BarterMessage.objects.create(
        transaction=exchange, sender=request.auth, body=body
    )
    exchange.updated_at = timezone.now()
    exchange.save(update_fields=["updated_at"])
    return 201, {
        "id": message.pk,
        "sender_id": message.sender_id,
        "sender": _public_name(message.sender),
        "body": message.body,
        "created_at": message.created_at,
        "read_at": message.read_at,
    }


def _report_payload(report):
    return {
        "id": report.pk,
        "listing_id": report.listing_id_snapshot,
        "listing_title": report.listing_title,
        "listing_owner_name": report.listing_owner_name,
        "reporter_id": report.reporter_id,
        "reporter": _public_name(report.reporter),
        "reason": report.reason,
        "details": report.details,
        "status": report.status,
        "reviewer": _public_name(report.reviewer) if report.reviewer_id else None,
        "created_at": report.created_at,
        "reviewed_at": report.reviewed_at,
        "listing_hidden_by_report": report.listing_hidden_by_report,
        "reviews": [
            {
                "id": review.pk,
                "reviewer_id": review.reviewer_id,
                "reviewer": review.reviewer_name,
                "action": review.action,
                "created_at": review.created_at,
            }
            for review in report.reviews.all()
        ],
    }


def _listing_transaction_payload(record):
    events = record.events.all()
    if "events" not in getattr(record, "_prefetched_objects_cache", {}):
        events = events.select_related("actor")
    return {
        "id": record.pk,
        "listing_id": record.listing_id,
        "listing_title": record.listing_title,
        "fulfillment_mode": record.fulfillment_mode,
        "seller_id": record.seller_id,
        "seller": _public_name(record.seller),
        "buyer_id": record.buyer_id,
        "buyer": _public_name(record.buyer),
        "status": record.status,
        "seller_confirmed": record.seller_confirmed_at is not None,
        "buyer_confirmed": record.buyer_confirmed_at is not None,
        "events": [
            {
                "id": event.pk,
                "actor_id": event.actor_id,
                "actor": event.actor_name,
                "action": event.action,
                "created_at": event.created_at,
                "read_at": event.read_at,
            }
            for event in events
        ],
        "created_at": record.created_at,
        "updated_at": record.updated_at,
    }


def _listing_transactions_for(user, participant_id):
    if participant_id == user.pk:
        return ListingTransaction.objects.none()
    return (
        ListingTransaction.objects.filter(
            Q(seller=user, buyer_id=participant_id)
            | Q(buyer=user, seller_id=participant_id)
        )
        .select_related("seller", "buyer", "listing")
        .prefetch_related("events")
        .order_by("created_at", "pk")
    )


@market_router.get(
    "/my-transactions/page",
    auth=session_auth,
    response=MemberTransactionPageOut,
)
def member_transaction_page(
    request,
    response: HttpResponse,
    offset: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
):
    """A private, compact history across barter and cash/service closures."""
    response["Cache-Control"] = "private, no-store"
    user = request.auth
    common_fields = (
        "id",
        "kind",
        "title",
        "listing_id",
        "participant_id",
        "participant_first",
        "participant_last",
        "participant_username",
        "role",
        "status",
        "fulfillment_mode",
        "created_at",
        "updated_at",
    )
    barter_rows = (
        BarterTransaction.objects.filter(Q(requester=user) | Q(listing_owner=user))
        .order_by()
        .annotate(
            kind=Value("barter", output_field=CharField(max_length=8)),
            title=F("target_title"),
            listing_id=F("target_listing_id"),
            participant_id=Case(
                When(requester=user, then=F("listing_owner_id")),
                default=F("requester_id"),
                output_field=IntegerField(),
            ),
            participant_first=Case(
                When(requester=user, then=F("listing_owner__first_name")),
                default=F("requester__first_name"),
                output_field=CharField(),
            ),
            participant_last=Case(
                When(requester=user, then=F("listing_owner__last_name")),
                default=F("requester__last_name"),
                output_field=CharField(),
            ),
            participant_username=Case(
                When(requester=user, then=F("listing_owner__username")),
                default=F("requester__username"),
                output_field=CharField(),
            ),
            role=Case(
                When(requester=user, then=Value("requester")),
                default=Value("owner"),
                output_field=CharField(max_length=16),
            ),
            fulfillment_mode=Value(None, output_field=CharField(max_length=12)),
        )
        .values(*common_fields)
    )
    listing_rows = (
        ListingTransaction.objects.filter(Q(seller=user) | Q(buyer=user))
        .order_by()
        .annotate(
            kind=Value("sale", output_field=CharField(max_length=8)),
            title=F("listing_title"),
            participant_id=Case(
                When(seller=user, then=F("buyer_id")),
                default=F("seller_id"),
                output_field=IntegerField(),
            ),
            participant_first=Case(
                When(seller=user, then=F("buyer__first_name")),
                default=F("seller__first_name"),
                output_field=CharField(),
            ),
            participant_last=Case(
                When(seller=user, then=F("buyer__last_name")),
                default=F("seller__last_name"),
                output_field=CharField(),
            ),
            participant_username=Case(
                When(seller=user, then=F("buyer__username")),
                default=F("seller__username"),
                output_field=CharField(),
            ),
            role=Case(
                When(seller=user, then=Value("seller")),
                default=Value("buyer"),
                output_field=CharField(max_length=16),
            ),
        )
        .values(*common_fields)
    )
    page = list(
        barter_rows.union(listing_rows, all=True).order_by(
            "-updated_at", "-kind", "-id"
        )[offset : offset + limit + 1]
    )
    has_more = len(page) > limit
    page = page[:limit]
    for item in page:
        full_name = (
            f"{item.pop('participant_first')} {item.pop('participant_last')}".strip()
        )
        username = item.pop("participant_username")
        item["participant"] = full_name or username
    return {
        "items": page,
        "offset": offset,
        "limit": limit,
        "next_offset": offset + limit if has_more else None,
    }


@market_router.get(
    "/listing-transactions/conversations/{participant_id}",
    auth=session_auth,
    response=ListingTransactionPageOut,
)
def listing_transaction_page(
    request,
    response: HttpResponse,
    participant_id: int,
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
):
    response["Cache-Control"] = "private, no-store"
    page = _listing_transactions_for(request.auth, participant_id)
    rows = list(page[offset : offset + limit + 1])
    has_more = len(rows) > limit
    rows = rows[:limit]
    return {
        "items": [_listing_transaction_payload(record) for record in rows],
        "offset": offset,
        "limit": limit,
        "next_offset": offset + limit if has_more else None,
    }


@market_router.post(
    "/listing-transactions/listings/{listing_id}",
    auth=session_auth,
    response={201: ListingTransactionOut, 400: ErrorOut, 404: ErrorOut, 409: ErrorOut},
)
@transaction.atomic
def report_listing_transaction(
    request, listing_id: int, payload: ListingTransactionCreateIn
):
    seller = request.auth
    buyer = User.objects.filter(pk=payload.buyer_id, is_active=True).first()
    if buyer is None or buyer.pk == seller.pk:
        return 404, {"detail": "not_found"}
    if _members_blocked_between(seller.pk, buyer.pk):
        return 404, {"detail": "not_found"}

    listing = (
        Listing.objects.select_for_update()
        .filter(
            pk=listing_id,
            owner=seller,
            is_published=True,
            owner_paused=False,
            transaction_state=Listing.TransactionState.AVAILABLE,
        )
        .first()
    )
    if listing is None:
        return 404, {"detail": "not_found"}
    if listing.mode == Listing.Mode.TRUEQUE:
        return 400, {"detail": "listing_requires_barter"}
    has_context = (
        ListingMessage.objects.filter(
            listing=listing,
            is_hidden=False,
        )
        .filter(Q(sender=seller, recipient=buyer) | Q(sender=buyer, recipient=seller))
        .exists()
    )
    if not has_context:
        return 404, {"detail": "not_found"}

    try:
        with transaction.atomic():
            record = ListingTransaction.objects.create(
                listing=listing,
                listing_title=listing.title,
                fulfillment_mode=listing.fulfillment_mode,
                seller=seller,
                buyer=buyer,
                seller_confirmed_at=timezone.now(),
            )
    except IntegrityError:
        return 409, {"detail": "listing_transaction_pending"}

    if listing.fulfillment_mode == Listing.FulfillmentMode.ONE_TIME:
        listing.transaction_state = Listing.TransactionState.RESERVED
        listing.save(update_fields=["transaction_state"])
        matching.notify_listing_needs(listing)
    ListingTransactionEvent.objects.create(
        transaction=record,
        actor=seller,
        actor_name=_public_name(seller),
        action=ListingTransactionEvent.Action.SELLER_REPORTED,
    )
    record = _listing_transactions_for(seller, buyer.pk).get(pk=record.pk)
    return 201, _listing_transaction_payload(record)


@market_router.post(
    "/listing-transactions/{transaction_id}/actions",
    auth=session_auth,
    response={200: ListingTransactionOut, 400: ErrorOut, 404: ErrorOut},
)
@transaction.atomic
def act_on_listing_transaction(
    request, transaction_id: int, payload: ListingTransactionActionIn
):
    record = (
        # Lock only this row: `listing` is nullable and its select_related()
        # join is outer, which PostgreSQL does not allow FOR UPDATE to lock.
        ListingTransaction.objects.select_for_update(of=("self",))
        .filter(pk=transaction_id)
        .filter(Q(seller=request.auth) | Q(buyer=request.auth))
        .select_related("seller", "buyer", "listing")
        .first()
    )
    if record is None or _members_blocked_between(record.seller_id, record.buyer_id):
        return 404, {"detail": "not_found"}
    if record.status != ListingTransaction.Status.PENDING:
        return 400, {"detail": "invalid_listing_transaction_state"}

    action = payload.action
    now = timezone.now()
    if request.auth.pk == record.buyer_id and action == "confirm":
        record.status = ListingTransaction.Status.COMPLETED
        record.buyer_confirmed_at = now
        event_action = ListingTransactionEvent.Action.BUYER_CONFIRMED
    elif request.auth.pk == record.buyer_id and action == "not_completed":
        record.status = ListingTransaction.Status.NOT_COMPLETED
        event_action = ListingTransactionEvent.Action.BUYER_NOT_COMPLETED
    elif request.auth.pk == record.seller_id and action == "cancel":
        record.status = ListingTransaction.Status.CANCELLED
        event_action = ListingTransactionEvent.Action.SELLER_CANCELLED
    else:
        return 400, {"detail": "invalid_listing_transaction_action"}

    record.save(update_fields=["status", "buyer_confirmed_at", "updated_at"])
    listing = None
    if record.listing_id:
        listing = (
            Listing.objects.select_for_update().filter(pk=record.listing_id).first()
        )
    if listing and record.fulfillment_mode == Listing.FulfillmentMode.ONE_TIME:
        listing.transaction_state = (
            Listing.TransactionState.SOLD
            if record.status == ListingTransaction.Status.COMPLETED
            else Listing.TransactionState.AVAILABLE
        )
        listing.save(update_fields=["transaction_state"])
        matching.notify_listing_needs(listing)
    ListingTransactionEvent.objects.create(
        transaction=record,
        actor=request.auth,
        actor_name=_public_name(request.auth),
        action=event_action,
    )
    participant_id = (
        record.buyer_id if record.seller_id == request.auth.pk else record.seller_id
    )
    record = _listing_transactions_for(request.auth, participant_id).get(pk=record.pk)
    return 200, _listing_transaction_payload(record)


@market_router.put(
    "/listing-transactions/events/{event_id}/read",
    auth=session_auth,
    response={200: MessageReadOut, 404: ErrorOut},
)
def mark_listing_transaction_event_read(request, event_id: int):
    query = (
        ListingTransactionEvent.objects.filter(pk=event_id)
        .filter(
            Q(transaction__seller=request.auth) | Q(transaction__buyer=request.auth)
        )
        .exclude(actor=request.auth)
    )
    updated = query.filter(read_at__isnull=True).update(read_at=timezone.now())
    exists = query.exists()
    if not exists:
        return 404, {"detail": "not_found"}
    return {"read": bool(updated) or exists}


@market_router.post(
    "/listings/{listing_id}/reports",
    auth=session_auth,
    response={
        201: ListingReportOut,
        400: ErrorOut,
        404: ErrorOut,
        409: ErrorOut,
        429: ErrorOut,
    },
)
@transaction.atomic
def create_listing_report(request, listing_id: int, payload: ListingReportIn):
    listing = (
        Listing.objects.filter(
            pk=listing_id,
            is_published=True,
            owner_paused=False,
            transaction_state=Listing.TransactionState.AVAILABLE,
        )
        .select_related("owner")
        .first()
    )
    if listing is None:
        return 404, {"detail": "not_found"}
    if listing.owner_id == request.auth.pk:
        return 400, {"detail": "cannot_report_own_listing"}
    if payload.reason not in ListingReport.Reason.values:
        return 400, {"detail": "invalid_report_reason"}
    details = payload.details.strip()
    if len(details) > 500:
        return 400, {"detail": "report_details_too_long"}
    User.objects.select_for_update().get(pk=request.auth.pk)
    previous = ListingReport.objects.filter(
        reporter=request.auth,
        listing_id_snapshot=listing.pk,
        status=ListingReport.Status.OPEN,
    ).first()
    if previous:
        return 409, {"detail": "report_already_open"}
    if (
        _member_report_count_since(request.auth, timezone.now() - timedelta(days=1))
        >= settings.LIMEN_LISTING_REPORTS_PER_DAY
    ):
        return 429, {"detail": "listing_report_rate_limited"}
    report = ListingReport.objects.create(
        listing=listing,
        listing_id_snapshot=listing.pk,
        listing_title=listing.title,
        listing_owner_name=_public_name(listing.owner),
        reporter=request.auth,
        reason=payload.reason,
        details=details,
    )
    return 201, _report_payload(report)


@market_router.get(
    "/my-reports",
    auth=session_auth,
    response=MemberListingReportPageOut,
)
def member_listing_reports(
    request,
    response: HttpResponse,
    offset: int = Query(0, ge=0),
    limit: int = Query(25, ge=1, le=100),
):
    """Return only the signed-in member's own reports and moderation status."""
    response["Cache-Control"] = "private, no-store"
    take = offset + limit + 1
    listings = list(
        ListingReport.objects.filter(reporter=request.auth).order_by(
            "-created_at", "-pk"
        )[:take]
    )
    messages = list(
        MessageReport.objects.filter(reporter=request.auth).order_by(
            "-created_at", "-pk"
        )[:take]
    )
    combined = [
        {
            "id": report.pk,
            "target_type": "listing",
            "message_type": None,
            "message_id": None,
            "listing_id": report.listing_id_snapshot,
            "listing_title": report.listing_title,
            "reason": report.reason,
            "details": report.details,
            "status": report.status,
            "created_at": report.created_at,
            "reviewed_at": report.reviewed_at,
            "_sort": (report.created_at, report.pk, "listing"),
        }
        for report in listings
    ]
    combined.extend(
        {
            "id": report.pk,
            "target_type": "message",
            "message_type": report.target_type,
            "message_id": report.message_id_snapshot,
            "listing_id": None,
            "listing_title": "",
            "reason": report.reason,
            "details": report.details,
            "status": report.status,
            "created_at": report.created_at,
            "reviewed_at": report.reviewed_at,
            "_sort": (report.created_at, report.pk, "message"),
        }
        for report in messages
    )
    combined.sort(key=lambda report: report["_sort"], reverse=True)
    page = combined[offset : offset + limit + 1]
    items = page[:limit]
    for item in items:
        item.pop("_sort")
    return {
        "items": items,
        "offset": offset,
        "limit": limit,
        "next_offset": offset + limit if len(page) > limit else None,
    }


@market_router.get(
    "/reports/admin",
    auth=superuser_auth,
    response={200: ListingReportPageOut, 400: ErrorOut},
)
def admin_listing_reports(
    request,
    response: HttpResponse,
    status: str = Query("open"),
    offset: int = Query(0, ge=0),
    limit: int = Query(PAGE_SIZE_MAX, ge=1, le=PAGE_SIZE_MAX),
):
    response["Cache-Control"] = "private, no-store"
    if status not in {"open", "dismissed", "actioned", "restored", "all"}:
        return 400, {"detail": "invalid_report_status"}
    reports = ListingReport.objects.select_related(
        "reporter", "reviewer", "listing"
    ).prefetch_related("reviews")
    if status != "all":
        reports = reports.filter(status=status)
    page = list(reports[offset : offset + limit + 1])
    items = page[:limit]
    return 200, {
        "items": [_report_payload(report) for report in items],
        "offset": offset,
        "limit": limit,
        "next_offset": offset + limit if len(page) > limit else None,
    }


@market_router.post(
    "/reports/{report_id}/admin",
    auth=superuser_auth,
    response={200: ListingReportOut, 400: ErrorOut, 404: ErrorOut},
)
@transaction.atomic
def review_listing_report(request, report_id: int, payload: ListingReportReviewIn):
    report = ListingReport.objects.select_for_update().filter(pk=report_id).first()
    if report is None:
        return 404, {"detail": "not_found"}
    if payload.action not in {"hide", "dismiss", "restore"}:
        return 400, {"detail": "invalid_report_action"}
    if payload.action == "restore":
        if (
            report.status != ListingReport.Status.ACTIONED
            or not report.listing_hidden_by_report
            or report.listing_id is None
        ):
            return 400, {"detail": "report_not_restorable"}
        Listing.objects.filter(pk=report.listing_id).update(is_published=True)
        listing = Listing.objects.filter(pk=report.listing_id).first()
        if listing is not None:
            matching.notify_listing_needs(listing)
        report.listing_hidden_by_report = False
        report.status = ListingReport.Status.RESTORED
    elif report.status != ListingReport.Status.OPEN:
        return 400, {"detail": "report_already_reviewed"}
    elif payload.action == "hide":
        if report.listing_id:
            hidden = Listing.objects.filter(
                pk=report.listing_id, is_published=True
            ).update(is_published=False)
            report.listing_hidden_by_report = hidden > 0
            if hidden:
                listing = Listing.objects.get(pk=report.listing_id)
                matching.notify_listing_needs(listing)
        report.status = ListingReport.Status.ACTIONED
    else:
        report.status = ListingReport.Status.DISMISSED
    ListingReportReview.objects.create(
        report=report,
        reviewer=request.auth,
        reviewer_name=_public_name(request.auth),
        action=payload.action,
    )
    report.reviewer = request.auth
    report.reviewed_at = timezone.now()
    report.save(
        update_fields=["status", "reviewer", "reviewed_at", "listing_hidden_by_report"]
    )
    return _report_payload(report)
