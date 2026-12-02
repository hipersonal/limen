"""Deterministic, local matching between needs and the existing marketplace."""

from math import asin, cos, radians, sin, sqrt

from django.utils import timezone

from .models import (
    Listing,
    MarketNeed,
    MemberCapacity,
    OpportunityNotice,
)
from .privacy import approximate_location


def _distance_km(first: tuple[float, float], second: tuple[float, float]) -> float:
    lng1, lat1 = first
    lng2, lat2 = second
    dlat = radians(lat2 - lat1)
    dlng = radians(lng2 - lng1)
    value = (
        sin(dlat / 2) ** 2
        + cos(radians(lat1)) * cos(radians(lat2)) * sin(dlng / 2) ** 2
    )
    return 6371 * 2 * asin(sqrt(min(1, value)))


def _fits_need(
    need: MarketNeed,
    *,
    kind: str,
    category: str,
    tags: list,
    city: str,
    lng: float | None,
    lat: float | None,
    reach_km: int | None = None,
) -> bool:
    if need.kind != kind or need.category != category or need.city != city:
        return False
    if need.tags and tags and not set(need.tags).intersection(tags):
        return False
    need_has_point = need.lng is not None and need.lat is not None
    provider_has_point = lng is not None and lat is not None
    if need_has_point and not provider_has_point:
        # A request bounded to a radius cannot safely include an unlocated
        # provider. A city-wide need can include an ordinary located listing.
        return False
    if need_has_point and provider_has_point:
        need_point = approximate_location(need.lng, need.lat)
        provider_point = approximate_location(lng, lat)
        distance = _distance_km(need_point, provider_point)
        if distance > need.radius_km:
            return False
        if reach_km is not None and distance > reach_km:
            return False
    elif reach_km is not None and provider_has_point:
        # A geographically limited service cannot be matched to a city-wide
        # request whose point is unknown.
        return False
    return True


def notify_need(need: MarketNeed) -> int:
    """Notify distinct suppliers when a member opens a need.

    Listing supply covers goods; private member capacities cover goods or
    services. Exact provider coordinates are compared only in this module and
    never copied to an opportunity notice.
    """
    if need.status != MarketNeed.Status.OPEN or need.expires_at <= timezone.now():
        return 0

    providers: set[int] = set()
    listings = (
        Listing.objects.filter(
            is_published=True,
            city=need.city,
            category=need.category,
            owner__opportunity_preferences__receive_listing_matches=True,
        )
        .exclude(owner_id=need.owner_id)
        .distinct()
    )
    if need.kind == MarketNeed.Kind.GOODS:
        for owner_id, tags, lng, lat in listings.values_list(
            "owner_id", "tags", "lng", "lat"
        ).iterator(chunk_size=1000):
            if _fits_need(
                need,
                kind=MarketNeed.Kind.GOODS,
                category=need.category,
                tags=tags,
                city=need.city,
                lng=lng,
                lat=lat,
            ):
                providers.add(owner_id)

    capacities = MemberCapacity.objects.filter(
        is_active=True, city=need.city, category=need.category, kind=need.kind
    ).exclude(owner_id=need.owner_id)
    for owner_id, tags, lng, lat, reach_km in capacities.values_list(
        "owner_id", "tags", "lng", "lat", "radius_km"
    ).iterator(chunk_size=1000):
        if _fits_need(
            need,
            kind=need.kind,
            category=need.category,
            tags=tags,
            city=need.city,
            lng=lng,
            lat=lat,
            reach_km=reach_km,
        ):
            providers.add(owner_id)

    return _notify(need, providers)


def notify_listing(listing: Listing) -> int:
    """Circulate a newly created/updated goods listing to matching open needs."""
    if not listing.is_published:
        return 0
    needs = MarketNeed.objects.filter(
        status=MarketNeed.Status.OPEN,
        expires_at__gt=timezone.now(),
        kind=MarketNeed.Kind.GOODS,
        category=listing.category,
        city=listing.city,
    ).exclude(owner_id=listing.owner_id)
    created = 0
    for need in needs.iterator(chunk_size=500):
        if _fits_need(
            need,
            kind=MarketNeed.Kind.GOODS,
            category=listing.category,
            tags=listing.tags,
            city=listing.city,
            lng=listing.lng,
            lat=listing.lat,
        ):
            created += _notify(need, {need.owner_id})
    return created


def notify_listing_supplier(listing: Listing) -> int:
    """Notify an opted-in listing owner about already-open matching needs."""
    if not listing.is_published:
        return 0
    needs = MarketNeed.objects.filter(
        status=MarketNeed.Status.OPEN,
        expires_at__gt=timezone.now(),
        kind=MarketNeed.Kind.GOODS,
        category=listing.category,
        city=listing.city,
    ).exclude(owner_id=listing.owner_id)
    created = 0
    for need in needs.iterator(chunk_size=500):
        if _fits_need(
            need,
            kind=MarketNeed.Kind.GOODS,
            category=listing.category,
            tags=listing.tags,
            city=listing.city,
            lng=listing.lng,
            lat=listing.lat,
        ):
            created += _notify(need, {listing.owner_id})
    return created


def notify_capacity(capacity: MemberCapacity) -> int:
    """Notify a new capacity owner about already-open matching needs."""
    if not capacity.is_active:
        return 0
    needs = MarketNeed.objects.filter(
        status=MarketNeed.Status.OPEN,
        expires_at__gt=timezone.now(),
        kind=capacity.kind,
        category=capacity.category,
        city=capacity.city,
    ).exclude(owner_id=capacity.owner_id)
    created = 0
    for need in needs.iterator(chunk_size=500):
        if _fits_need(
            need,
            kind=capacity.kind,
            category=capacity.category,
            tags=capacity.tags,
            city=capacity.city,
            lng=capacity.lng,
            lat=capacity.lat,
            reach_km=capacity.radius_km,
        ):
            created += _notify(need, {capacity.owner_id})
    return created


def _notify(need: MarketNeed, recipients: set[int]) -> int:
    if not recipients:
        return 0
    before = OpportunityNotice.objects.filter(
        need=need, recipient_id__in=recipients
    ).count()
    OpportunityNotice.objects.bulk_create(
        [OpportunityNotice(need=need, recipient_id=user_id) for user_id in recipients],
        ignore_conflicts=True,
    )
    after = OpportunityNotice.objects.filter(
        need=need, recipient_id__in=recipients
    ).count()
    return max(0, after - before)
