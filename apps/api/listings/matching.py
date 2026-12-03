"""Deterministic, local matching between needs and the existing marketplace."""

from math import asin, cos, radians, sin, sqrt

from django.db import transaction
from django.db.models import Exists, OuterRef, Q
from django.utils import timezone

from accounts.models import MapSearchOrigin, User

from .models import (
    CommunityPushOffer,
    Listing,
    ListingCategoryAssignment,
    ListingTag,
    MarketInterest,
    MarketInterestTag,
    MarketNeed,
    MemberBlock,
    MemberCapacity,
    OpportunityNotice,
    OpportunityPreference,
)
from .privacy import approximate_location

# Pair lookups use two bound parameters per row, staying below SQLite's
# traditional 999-parameter ceiling while reducing round trips on fan-out.
NOTICE_BATCH_SIZE = 400


def _fits_push_interest(interest: MarketInterest, offer: CommunityPushOffer) -> bool:
    if (
        interest.kind != offer.kind
        or not _exchange_modes_overlap(interest.mode, offer.mode)
        or interest.category != offer.category
        or (interest.city and interest.city != offer.city)
    ):
        return False
    if interest.tags and offer.tags and not set(interest.tags).intersection(offer.tags):
        return False
    has_interest_point = interest.lng is not None and interest.lat is not None
    has_offer_point = offer.lng is not None and offer.lat is not None
    if has_interest_point and not has_offer_point:
        return False
    if has_interest_point and has_offer_point:
        first = approximate_location(interest.lng, interest.lat)
        second = approximate_location(offer.lng, offer.lat)
        if _distance_km(first, second) > interest.radius_km:
            return False
    return True


@transaction.atomic
def send_community_push(offer: CommunityPushOffer) -> int:
    """Fan out an explicit offer only to opted-in members with a matching interest."""
    candidates = MarketInterest.objects.filter(
        owner__opportunity_preferences__receive_offers=True,
        owner__is_active=True,
        is_active=True,
        kind=offer.kind,
        mode__in=_compatible_exchange_modes(offer.mode),
        category=offer.category,
        city__in=["", offer.city],
    ).exclude(owner_id=offer.owner_id)
    if offer.tags:
        matching_tags = MarketInterestTag.objects.filter(
            interest_id=OuterRef("pk"), tag__in=offer.tags
        )
        candidates = candidates.filter(Q(tags=[]) | Exists(matching_tags))

    recipient_ids = set()
    for interest in candidates.select_related("owner").iterator(chunk_size=500):
        if _fits_push_interest(interest, offer):
            recipient_ids.add(interest.owner_id)
    if not recipient_ids:
        return 0

    blocks = MemberBlock.objects.filter(
        Q(blocker_id=offer.owner_id, blocked_id=OuterRef("owner_id"))
        | Q(blocked_id=offer.owner_id, blocker_id=OuterRef("owner_id"))
    )
    eligible_ids = set(
        MarketInterest.objects.filter(owner_id__in=recipient_ids, is_active=True)
        .annotate(_blocked=Exists(blocks))
        .filter(_blocked=False)
        .values_list("owner_id", flat=True)
    )
    # Match again after acquiring recipient row locks so an opt-out or block
    # committed concurrently cannot recreate an undelivered notice.
    eligible_ids = _lock_interest_recipients(eligible_ids)
    if not eligible_ids:
        return 0
    allowed = set(
        OpportunityPreference.objects.select_for_update()
        .filter(user_id__in=eligible_ids, receive_offers=True)
        .values_list("user_id", flat=True)
    )
    matching_ids = {
        interest.owner_id
        for interest in candidates.filter(owner_id__in=allowed).iterator(chunk_size=500)
        if _fits_push_interest(interest, offer)
    }
    if not matching_ids:
        return 0
    existing = set(
        OpportunityNotice.objects.filter(
            push_offer=offer, recipient_id__in=matching_ids
        ).values_list("recipient_id", flat=True)
    )
    OpportunityNotice.objects.bulk_create(
        [
            OpportunityNotice(recipient_id=recipient_id, push_offer=offer)
            for recipient_id in matching_ids - existing
        ],
        ignore_conflicts=True,
    )
    return len(matching_ids - existing)


@transaction.atomic
def prune_pending_community_pushes(owner_id: int) -> int:
    """Remove undelivered pushes after an opt-out or an interest change."""
    pending = OpportunityNotice.objects.filter(
        recipient_id=owner_id, push_offer__isnull=False, delivered_at__isnull=True
    )
    if not OpportunityPreference.objects.filter(
        user_id=owner_id, receive_offers=True
    ).exists():
        return pending.delete()[0]
    interests = list(MarketInterest.objects.filter(owner_id=owner_id, is_active=True))
    stale_ids = []
    for notice in pending.select_related("push_offer").iterator(chunk_size=500):
        if not any(
            interest.kind == notice.push_offer.kind
            and _fits_push_interest(interest, notice.push_offer)
            for interest in interests
        ):
            stale_ids.append(notice.pk)
    return OpportunityNotice.objects.filter(pk__in=stale_ids).delete()[0] if stale_ids else 0


def _clear_notice_source(queryset, *, source_field: str, other_field: str) -> int:
    """Clear one matching reason and delete notices with no remaining source."""
    deleted = 0
    batch: list[int] = []
    for notice_id in (
        queryset.order_by()
        .values_list("pk", flat=True)
        .iterator(chunk_size=NOTICE_BATCH_SIZE)
    ):
        batch.append(notice_id)
        if len(batch) == NOTICE_BATCH_SIZE:
            rows = OpportunityNotice.objects.filter(pk__in=batch)
            rows.update(**{source_field: False})
            deleted += rows.filter(**{other_field: False}).delete()[0]
            batch.clear()
    if batch:
        rows = OpportunityNotice.objects.filter(pk__in=batch)
        rows.update(**{source_field: False})
        deleted += rows.filter(**{other_field: False}).delete()[0]
    return deleted


def _compatible_exchange_modes(mode: str) -> list[str]:
    """Return modes that overlap; ``both`` is compatible with either mode."""
    # Treat legacy blank listing modes as unspecified, preserving pre-mode
    # matching behavior for rows created by older integrations.
    if mode in ("", Listing.Mode.BOTH):
        return [*Listing.Mode.values, ""]
    return [mode, Listing.Mode.BOTH, ""]


def _exchange_modes_overlap(first: str, second: str) -> bool:
    return (
        first in ("", Listing.Mode.BOTH)
        or second in ("", Listing.Mode.BOTH)
        or first == second
    )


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
    mode: str,
    category: str | set[str],
    tags: list,
    city: str,
    lng: float | None,
    lat: float | None,
    reach_km: int | None = None,
) -> bool:
    categories = {category} if isinstance(category, str) else category
    if (
        need.kind != kind
        or not _exchange_modes_overlap(need.mode, mode)
        or need.category not in categories
        or need.city != city
    ):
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


def _listing_candidates_for_need(need: MarketNeed):
    category_assignments = ListingCategoryAssignment.objects.filter(
        listing_id=OuterRef("pk"), category__slug=need.category
    )
    listings = (
        Listing.objects.filter(
            is_published=True,
            owner_paused=False,
            transaction_state=Listing.TransactionState.AVAILABLE,
            kind=need.kind,
            city=need.city,
            owner__opportunity_preferences__receive_listing_matches=True,
            mode__in=_compatible_exchange_modes(need.mode),
        )
        .filter(Q(category=need.category) | Exists(category_assignments))
        .exclude(owner_id=need.owner_id)
    )
    if need.tags:
        # Untagged offers remain eligible, matching _fits_need's existing rule.
        # EXISTS avoids multiplying a listing that matches several need tags.
        matching_tags = ListingTag.objects.filter(
            listing_id=OuterRef("pk"), tag__in=need.tags
        )
        listings = listings.filter(Q(tags=[]) | Exists(matching_tags))
    # Matching consumes this queryset as a set of providers. Clearing the
    # Listing model's default newest-first ordering avoids a needless sort.
    # Correlated EXISTS filters keep category and tag matches unique without
    # DISTINCT or a temporary B-tree on SQLite.
    return listings.order_by()


def _capacity_candidates_for_need(need: MarketNeed):
    capacities = MemberCapacity.objects.filter(
        is_active=True,
        city=need.city,
        category=need.category,
        kind=need.kind,
        mode__in=_compatible_exchange_modes(need.mode),
    ).exclude(owner_id=need.owner_id)
    if need.tags:
        return capacities.filter(
            Q(tags=[]) | Q(tag_index__tag__in=need.tags)
        ).distinct()
    return capacities


def _need_candidates_for_tags(needs, tags: list[str]):
    if tags:
        return needs.filter(Q(tags=[]) | Q(tag_index__tag__in=tags)).distinct()
    return needs


def _lock_preference_recipients(
    user_ids: set[int], *, preference_field: str
) -> set[int]:
    """Serialize notice creation with a member's preference opt-out."""
    return set(
        OpportunityPreference.objects.select_for_update()
        .filter(
            user_id__in=user_ids,
            **{preference_field: True},
        )
        .order_by("user_id")
        .values_list("user_id", flat=True)
    )


def _lock_interest_recipients(candidate_owners) -> set[int]:
    """Lock matched owners before rechecking their mutable interests."""
    return set(
        User.objects.select_for_update()
        .filter(pk__in=candidate_owners)
        .order_by("pk")
        .values_list("pk", flat=True)
    )


def notify_need(need: MarketNeed) -> int:
    """Notify distinct suppliers when a member opens a need.

    Published listing supply and private member capacities both cover goods
    and services. Exact provider coordinates are compared only in this module
    and never copied to an opportunity notice.
    """
    if need.status != MarketNeed.Status.OPEN or need.expires_at <= timezone.now():
        return 0

    listing_providers: set[int] = set()
    capacity_providers: set[int] = set()
    for owner_id, tags, lng, lat, mode, kind in (
        _listing_candidates_for_need(need)
        .values_list("owner_id", "tags", "lng", "lat", "mode", "kind")
        .iterator(chunk_size=1000)
    ):
        if _fits_need(
            need,
            kind=kind,
            mode=mode,
            category=need.category,
            tags=tags,
            city=need.city,
            lng=lng,
            lat=lat,
        ):
            listing_providers.add(owner_id)

    for owner_id, tags, lng, lat, reach_km, mode in (
        _capacity_candidates_for_need(need)
        .values_list("owner_id", "tags", "lng", "lat", "radius_km", "mode")
        .iterator(chunk_size=1000)
    ):
        if _fits_need(
            need,
            kind=need.kind,
            mode=mode,
            category=need.category,
            tags=tags,
            city=need.city,
            lng=lng,
            lat=lat,
            reach_km=reach_km,
        ):
            capacity_providers.add(owner_id)

    return _notify(
        need,
        listing_providers | capacity_providers,
        require_listing_opt_in=listing_providers - capacity_providers,
    )


def notify_listing_needs(listing: Listing, *, reconcile_pending: bool = True) -> int:
    """Match a published listing against members who explicitly asked for a need."""
    # Clean up any queued notices created by the retired automatic-offer path.
    # Already delivered notices remain private history.
    OpportunityNotice.objects.filter(
        listing_id=listing.pk, delivered_at__isnull=True
    ).delete()
    if (
        not listing.is_published
        or listing.owner_paused
        or listing.transaction_state != Listing.TransactionState.AVAILABLE
    ):
        return 0
    categories = _listing_categories(listing)
    needs = MarketNeed.objects.filter(
        status=MarketNeed.Status.OPEN,
        expires_at__gt=timezone.now(),
        kind=listing.kind,
        mode__in=_compatible_exchange_modes(listing.mode),
        category__in=categories,
        city=listing.city,
    )
    created = _notify_matching_needs(
        needs,
        member_id=listing.owner_id,
        recipient_is_need_owner=True,
        kind=listing.kind,
        mode=listing.mode,
        category=categories,
        tags=listing.tags,
        city=listing.city,
        lng=listing.lng,
        lat=listing.lat,
    )
    return created


def notify_listing(listing: Listing, *, reconcile_pending: bool = True) -> int:
    """Legacy matching helper retained for migration compatibility and tests.

    Production listing workflows call ``notify_listing_needs``. Direct offer
    circulation must use ``send_community_push`` after an explicit sender action.
    """
    if not listing.is_published or listing.owner_paused or listing.transaction_state != Listing.TransactionState.AVAILABLE:
        notify_listing_interests(listing, reconcile_pending=True)
        notify_listing_community(listing, reconcile_pending=True)
        return 0
    created = notify_listing_needs(listing, reconcile_pending=reconcile_pending)
    created += notify_listing_interests(listing, reconcile_pending=reconcile_pending)
    created += notify_listing_community(listing, reconcile_pending=reconcile_pending)
    return created


def _unblocked_needs(needs, member_id: int):
    blocks_between = MemberBlock.objects.filter(
        Q(blocker_id=OuterRef("owner_id"), blocked_id=member_id)
        | Q(blocked_id=OuterRef("owner_id"), blocker_id=member_id)
    )
    return needs.annotate(_blocked=Exists(blocks_between)).filter(_blocked=False)


def _notify_matching_needs(
    needs,
    *,
    member_id: int,
    recipient_is_need_owner: bool,
    kind: str,
    mode: str,
    category: str,
    tags: list,
    city: str,
    lng: float | None,
    lat: float | None,
    reach_km: int | None = None,
) -> int:
    batch = []
    created = 0
    compatible_tag_needs = _need_candidates_for_tags(needs, tags)
    candidates = _unblocked_needs(
        compatible_tag_needs.exclude(owner_id=member_id), member_id
    )
    for need in candidates.iterator(chunk_size=500):
        if not _fits_need(
            need,
            kind=kind,
            mode=mode,
            category=category,
            tags=tags,
            city=city,
            lng=lng,
            lat=lat,
            reach_km=reach_km,
        ):
            continue
        batch.append(
            OpportunityNotice(
                need=need,
                recipient_id=need.owner_id if recipient_is_need_owner else member_id,
            )
        )
        if len(batch) >= NOTICE_BATCH_SIZE:
            created += _create_notice_batch(batch)
            batch = []
    if batch:
        created += _create_notice_batch(batch)
    return created


def _create_notice_batch(notices: list[OpportunityNotice]) -> int:
    """Create distinct need-recipient pairs with bounded, race-safe queries."""
    created = 0
    for start in range(0, len(notices), NOTICE_BATCH_SIZE):
        batch = notices[start : start + NOTICE_BATCH_SIZE]
        pairs = {(notice.need_id, notice.recipient_id) for notice in batch}
        need_ids = {need_id for need_id, _ in pairs}
        recipient_ids = {recipient_id for _, recipient_id in pairs}
        existing = _existing_notice_pairs(need_ids, recipient_ids) & pairs
        new_notices = [
            notice
            for notice in batch
            if (notice.need_id, notice.recipient_id) not in existing
        ]
        if not new_notices:
            continue
        OpportunityNotice.objects.bulk_create(
            new_notices, batch_size=NOTICE_BATCH_SIZE, ignore_conflicts=True
        )
        after = _existing_notice_pairs(need_ids, recipient_ids) & pairs
        created += len(after - existing)
    return created


def _existing_notice_pairs(need_ids: set[int], recipient_ids: set[int]):
    return set(
        OpportunityNotice.objects.filter(
            need_id__in=need_ids, recipient_id__in=recipient_ids
        )
        .order_by()
        .values_list("need_id", "recipient_id")
    )


def _fits_interest(interest: MarketInterest, listing: Listing) -> bool:
    if (
        interest.kind != listing.kind
        or not _exchange_modes_overlap(interest.mode, listing.mode)
        or interest.category not in _listing_categories(listing)
        or (interest.city and interest.city != listing.city)
    ):
        return False
    if (
        interest.tags
        and listing.tags
        and not set(interest.tags).intersection(listing.tags)
    ):
        return False
    interest_has_point = interest.lng is not None and interest.lat is not None
    listing_has_point = listing.lng is not None and listing.lat is not None
    if interest_has_point and not listing_has_point:
        return False
    if interest_has_point and listing_has_point:
        interest_point = approximate_location(interest.lng, interest.lat)
        listing_point = approximate_location(listing.lng, listing.lat)
        if _distance_km(interest_point, listing_point) > interest.radius_km:
            return False
    return True


def prune_pending_offer_notices(owner_id: int) -> int:
    """Discard queued offers no longer backed by an active member interest.

    Delivered notices are history and are intentionally retained. A listing
    that still matches another active interest keeps its single deduplicated
    pending notice. Listing edits, location changes, pause/resume and moderation
    hide/restore also reconcile pending notices against current criteria.
    """
    pending = OpportunityNotice.objects.filter(
        recipient_id=owner_id,
        listing__isnull=False,
        is_interest_offer=True,
        delivered_at__isnull=True,
    )
    if not OpportunityPreference.objects.filter(
        user_id=owner_id, receive_offers=True
    ).exists():
        return _clear_notice_source(
            pending,
            source_field="is_interest_offer",
            other_field="is_community_offer",
        )

    interests = list(
        MarketInterest.objects.filter(owner_id=owner_id, is_active=True).order_by()
    )
    if not interests:
        return _clear_notice_source(
            pending,
            source_field="is_interest_offer",
            other_field="is_community_offer",
        )
    community_opted_in = OpportunityPreference.objects.filter(
        user_id=owner_id, receive_community_offers=True
    ).exists()

    stale_ids = []
    deleted = 0
    notices = pending.select_related("listing").prefetch_related("listing__categories")
    for notice in notices.order_by("pk").iterator(chunk_size=500):
        listing = notice.listing
        still_matches = (
            listing.is_published
            and not listing.owner_paused
            and listing.owner_id != owner_id
            and any(_fits_interest(interest, listing) for interest in interests)
        )
        if still_matches:
            continue
        if notice.is_community_offer and community_opted_in:
            notice.is_interest_offer = False
            notice.save(update_fields=["is_interest_offer"])
            continue
        stale_ids.append(notice.pk)
        if len(stale_ids) >= NOTICE_BATCH_SIZE:
            stale = OpportunityNotice.objects.filter(
                pk__in=stale_ids, delivered_at__isnull=True
            )
            deleted += _clear_notice_source(
                stale,
                source_field="is_interest_offer",
                other_field="is_community_offer",
            )
            stale_ids.clear()
    if stale_ids:
        stale = OpportunityNotice.objects.filter(
            pk__in=stale_ids, delivered_at__isnull=True
        )
        deleted += _clear_notice_source(
            stale,
            source_field="is_interest_offer",
            other_field="is_community_offer",
        )
    return deleted


@transaction.atomic
def notify_listing_interests(
    listing: Listing, *, reconcile_pending: bool = False
) -> int:
    """Sync queued offer notices with members' current opt-in interests."""
    pending = None
    pending_owner_ids = set()
    if reconcile_pending:
        pending = OpportunityNotice.objects.filter(
            listing_id=listing.pk,
            is_interest_offer=True,
            delivered_at__isnull=True,
        )
        pending_owner_ids = set(pending.values_list("recipient_id", flat=True))
    if (
        not listing.is_published
        or listing.owner_paused
        or listing.transaction_state != Listing.TransactionState.AVAILABLE
    ):
        if pending is None:
            return 0
        return _clear_notice_source(
            pending,
            source_field="is_interest_offer",
            other_field="is_community_offer",
        )

    candidate_owners = _interest_candidates(listing)
    if reconcile_pending:
        candidate_owners = set(candidate_owners.values_list("owner_id", flat=True))
        candidate_owners |= pending_owner_ids
    else:
        candidate_owners = candidate_owners.values("owner_id")
    locked_ids = _lock_interest_recipients(candidate_owners)
    if not locked_ids:
        if pending is None:
            return 0
        pending.update(is_interest_offer=False)
        return pending.filter(is_community_offer=False).delete()[0]

    matching_owner_ids = {
        interest.owner_id
        for interest in _interest_candidates(listing)
        .filter(owner_id__in=locked_ids)
        .iterator(chunk_size=500)
        if _fits_interest(interest, listing)
    }
    if pending is not None:
        stale_owner_ids = pending_owner_ids - matching_owner_ids
        if stale_owner_ids:
            stale = pending.filter(recipient_id__in=stale_owner_ids)
            _clear_notice_source(
                stale,
                source_field="is_interest_offer",
                other_field="is_community_offer",
            )

    recipient_ids = matching_owner_ids
    if not recipient_ids:
        return 0
    # Preference changes take this same row lock. If opt-out wins the race,
    # recheck after acquiring the lock; if this fan-out wins, opt-out waits and
    # removes the newly created pending notices before it commits.
    recipient_ids = _lock_preference_recipients(
        recipient_ids, preference_field="receive_offers"
    )
    if not recipient_ids:
        return 0
    before = OpportunityNotice.objects.filter(
        listing=listing, recipient_id__in=recipient_ids
    ).count()
    OpportunityNotice.objects.bulk_create(
        [
            OpportunityNotice(
                listing=listing,
                recipient_id=user_id,
                is_interest_offer=True,
            )
            for user_id in recipient_ids
        ],
        ignore_conflicts=True,
    )
    if before:
        OpportunityNotice.objects.filter(
            listing=listing,
            recipient_id__in=recipient_ids,
            is_interest_offer=False,
        ).update(is_interest_offer=True)
    after = OpportunityNotice.objects.filter(
        listing=listing, recipient_id__in=recipient_ids
    ).count()
    return max(0, after - before)


def _interest_candidates(listing: Listing):
    categories = _listing_categories(listing)
    blocks_between = MemberBlock.objects.filter(
        Q(blocker_id=listing.owner_id, blocked_id=OuterRef("owner_id"))
        | Q(blocked_id=listing.owner_id, blocker_id=OuterRef("owner_id"))
    )
    interests = MarketInterest.objects.filter(
        owner__opportunity_preferences__receive_offers=True,
        is_active=True,
        kind=listing.kind,
        mode__in=_compatible_exchange_modes(listing.mode),
        category__in=categories,
        city__in=["", listing.city],
    ).exclude(owner_id=listing.owner_id)
    if listing.tags:
        matching_tags = MarketInterestTag.objects.filter(
            interest_id=OuterRef("pk"), tag__in=listing.tags
        )
        interests = interests.filter(Q(tags=[]) | Exists(matching_tags))
    return (
        interests.annotate(_blocked=Exists(blocks_between))
        .filter(_blocked=False)
        .order_by()
    )


def _community_offer_candidates(listing: Listing):
    """Find opted-in members whose private saved map origin is near an offer."""
    if not listing.city or listing.lng is None or listing.lat is None:
        return MapSearchOrigin.objects.none()

    offer_lng, offer_lat = approximate_location(listing.lng, listing.lat)
    latitude_delta = 50 / 110.574
    longitude_delta = min(
        180,
        50 / max(11.0, 111.320 * cos(radians(offer_lat))),
    )
    blocks_between = MemberBlock.objects.filter(
        Q(blocker_id=listing.owner_id, blocked_id=OuterRef("user_id"))
        | Q(blocked_id=listing.owner_id, blocker_id=OuterRef("user_id"))
    )
    return (
        MapSearchOrigin.objects.filter(
            city=listing.city,
            user__opportunity_preferences__receive_community_offers=True,
            lat__gte=max(-90, offer_lat - latitude_delta),
            lat__lte=min(90, offer_lat + latitude_delta),
            lng__gte=max(-180, offer_lng - longitude_delta),
            lng__lte=min(180, offer_lng + longitude_delta),
        )
        .exclude(user_id=listing.owner_id)
        .annotate(_blocked=Exists(blocks_between))
        .filter(_blocked=False)
        .order_by()
    )


def _matching_interest_owners(listing: Listing, owner_ids: set[int]) -> set[int]:
    if not owner_ids:
        return set()
    return {
        interest.owner_id
        for interest in _interest_candidates(listing)
        .filter(owner_id__in=owner_ids)
        .iterator(chunk_size=500)
        if _fits_interest(interest, listing)
    }


@transaction.atomic
def notify_listing_community(
    listing: Listing,
    *,
    reconcile_pending: bool = False,
    recipient_ids: set[int] | None = None,
    create_new: bool = True,
) -> int:
    """Notify opted-in members near a new offer, without saved interests."""
    pending = None
    pending_owner_ids: set[int] = set()
    if reconcile_pending:
        pending = OpportunityNotice.objects.filter(
            listing_id=listing.pk,
            is_community_offer=True,
            delivered_at__isnull=True,
        )
        if recipient_ids is not None:
            pending = pending.filter(recipient_id__in=recipient_ids)
        pending_owner_ids = set(pending.values_list("recipient_id", flat=True))
    if (
        not listing.is_published
        or listing.owner_paused
        or listing.transaction_state != Listing.TransactionState.AVAILABLE
    ):
        if pending is None:
            return 0
        return _clear_notice_source(
            pending,
            source_field="is_community_offer",
            other_field="is_interest_offer",
        )

    candidates = _community_offer_candidates(listing)
    if recipient_ids is not None:
        candidates = candidates.filter(user_id__in=recipient_ids)
    owner_ids = (
        set(candidates.values_list("user_id", flat=True)) if create_new else set()
    )
    owner_ids |= pending_owner_ids
    eligible = _lock_preference_recipients(
        owner_ids, preference_field="receive_community_offers"
    )
    offer_point = (
        approximate_location(listing.lng, listing.lat)
        if listing.lng is not None and listing.lat is not None
        else None
    )
    matching_ids = set()
    if offer_point:
        for origin in (
            _community_offer_candidates(listing)
            .filter(user_id__in=eligible)
            .values_list(
                "user_id",
                "lng",
                "lat",
                "user__opportunity_preferences__community_offer_radius_km",
            )
        ):
            user_id, lng, lat, radius_km = origin
            origin_point = approximate_location(lng, lat)
            if _distance_km(origin_point, offer_point) <= radius_km:
                matching_ids.add(user_id)

    if pending is not None:
        stale_ids = pending_owner_ids - matching_ids
        if stale_ids:
            still_interested = _matching_interest_owners(listing, stale_ids)
            if still_interested:
                pending.filter(recipient_id__in=still_interested).update(
                    is_community_offer=False
                )
            stale_without_interest = pending.filter(
                recipient_id__in=stale_ids - still_interested
            )
            _clear_notice_source(
                stale_without_interest,
                source_field="is_community_offer",
                other_field="is_interest_offer",
            )

    if not matching_ids:
        return 0
    before = OpportunityNotice.objects.filter(
        listing=listing, recipient_id__in=matching_ids
    ).count()
    OpportunityNotice.objects.bulk_create(
        [
            OpportunityNotice(
                listing=listing,
                recipient_id=user_id,
                is_community_offer=True,
            )
            for user_id in matching_ids
        ],
        ignore_conflicts=True,
    )
    # A notice can qualify through both an explicit interest and the wider
    # community opt-in. Keep the broader provenance visible in the inbox.
    if before:
        OpportunityNotice.objects.filter(
            listing=listing,
            recipient_id__in=matching_ids,
            is_community_offer=False,
        ).update(is_community_offer=True)
    after = OpportunityNotice.objects.filter(
        listing=listing, recipient_id__in=matching_ids
    ).count()
    return max(0, after - before)


@transaction.atomic
def reset_pending_community_offers(owner_id: int) -> None:
    """Remove broad pending notices and restore any still-matching interests."""
    listing_ids = list(
        OpportunityNotice.objects.filter(
            recipient_id=owner_id,
            listing__isnull=False,
            is_community_offer=True,
            delivered_at__isnull=True,
        )
        .order_by()
        .values_list("listing_id", flat=True)
        .distinct()
    )
    pending = OpportunityNotice.objects.filter(
        recipient_id=owner_id,
        listing__isnull=False,
        is_community_offer=True,
        delivered_at__isnull=True,
    )
    _clear_notice_source(
        pending,
        source_field="is_community_offer",
        other_field="is_interest_offer",
    )
    for listing in (
        Listing.objects.filter(
            pk__in=listing_ids,
            is_published=True,
            owner_paused=False,
            transaction_state=Listing.TransactionState.AVAILABLE,
        )
        .prefetch_related("categories")
        .order_by("pk")
    ):
        notify_listing_interests(listing)
        if OpportunityPreference.objects.filter(
            user_id=owner_id, receive_community_offers=True
        ).exists():
            notify_listing_community(listing, recipient_ids={owner_id})


@transaction.atomic
def reset_pending_interest_offers(owner_id: int) -> None:
    """Remove saved-interest provenance while preserving community matches."""
    listing_ids = list(
        OpportunityNotice.objects.filter(
            recipient_id=owner_id,
            listing__isnull=False,
            is_interest_offer=True,
            delivered_at__isnull=True,
        )
        .order_by()
        .values_list("listing_id", flat=True)
        .distinct()
    )
    pending = OpportunityNotice.objects.filter(
        recipient_id=owner_id,
        listing__isnull=False,
        is_interest_offer=True,
        delivered_at__isnull=True,
    )
    _clear_notice_source(
        pending,
        source_field="is_interest_offer",
        other_field="is_community_offer",
    )
    for listing in (
        Listing.objects.filter(
            pk__in=listing_ids,
            is_published=True,
            owner_paused=False,
            transaction_state=Listing.TransactionState.AVAILABLE,
        )
        .prefetch_related("categories")
        .order_by("pk")
    ):
        notify_listing_community(listing, recipient_ids={owner_id})


@transaction.atomic
def reconcile_community_offers_for_origin(owner_id: int, city: str) -> None:
    """Recheck this member's queued local offers after they move a saved center."""
    listing_ids = OpportunityNotice.objects.filter(
        recipient_id=owner_id,
        listing__isnull=False,
        is_community_offer=True,
        delivered_at__isnull=True,
        listing__city=city,
    ).values_list("listing_id", flat=True)
    listings = (
        Listing.objects.filter(
            pk__in=listing_ids,
            is_published=True,
            owner_paused=False,
            transaction_state=Listing.TransactionState.AVAILABLE,
        )
        .prefetch_related("categories")
        .order_by("pk")
    )
    for listing in listings.iterator(chunk_size=250):
        notify_listing_community(
            listing,
            reconcile_pending=True,
            recipient_ids={owner_id},
            create_new=False,
        )


@transaction.atomic
def notify_listing_supplier(listing: Listing) -> int:
    """Notify an opted-in listing owner about already-open matching needs."""
    if (
        not listing.is_published
        or listing.owner_paused
        or listing.transaction_state != Listing.TransactionState.AVAILABLE
    ):
        return 0
    if (
        OpportunityPreference.objects.select_for_update()
        .filter(user_id=listing.owner_id, receive_listing_matches=True)
        .first()
        is None
    ):
        return 0
    categories = _listing_categories(listing)
    needs = MarketNeed.objects.filter(
        status=MarketNeed.Status.OPEN,
        expires_at__gt=timezone.now(),
        kind=listing.kind,
        mode__in=_compatible_exchange_modes(listing.mode),
        category__in=categories,
        city=listing.city,
    )
    return _notify_matching_needs(
        needs,
        member_id=listing.owner_id,
        recipient_is_need_owner=False,
        kind=listing.kind,
        mode=listing.mode,
        category=categories,
        tags=listing.tags,
        city=listing.city,
        lng=listing.lng,
        lat=listing.lat,
    )


def _listing_categories(listing: Listing) -> set[str]:
    """Return explicit categories plus the legacy primary slug as a fallback."""
    cached = getattr(listing, "_category_slug_cache", None)
    if cached is not None:
        return cached
    if "categories" in getattr(listing, "_prefetched_objects_cache", {}):
        assigned = {category.slug for category in listing.categories.all()}
    else:
        assigned = set(
            ListingCategoryAssignment.objects.filter(listing_id=listing.pk).values_list(
                "category__slug", flat=True
            )
        )
    categories = {
        listing.category,
        *assigned,
    }
    listing._category_slug_cache = categories
    return categories


def notify_capacity(capacity: MemberCapacity) -> int:
    """Notify a new capacity owner about already-open matching needs."""
    if not capacity.is_active:
        return 0
    needs = MarketNeed.objects.filter(
        status=MarketNeed.Status.OPEN,
        expires_at__gt=timezone.now(),
        kind=capacity.kind,
        mode__in=_compatible_exchange_modes(capacity.mode),
        category=capacity.category,
        city=capacity.city,
    )
    return _notify_matching_needs(
        needs,
        member_id=capacity.owner_id,
        recipient_is_need_owner=False,
        kind=capacity.kind,
        mode=capacity.mode,
        category=capacity.category,
        tags=capacity.tags,
        city=capacity.city,
        lng=capacity.lng,
        lat=capacity.lat,
        reach_km=capacity.radius_km,
    )


@transaction.atomic
def _notify(
    need: MarketNeed,
    recipients: set[int],
    *,
    require_listing_opt_in: set[int] | None = None,
) -> int:
    if require_listing_opt_in:
        opted_in = _lock_preference_recipients(
            require_listing_opt_in,
            preference_field="receive_listing_matches",
        )
        recipients = (recipients - require_listing_opt_in) | opted_in
    recipients = _exclude_blocked_members(need.owner_id, recipients)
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


def _exclude_blocked_members(owner_id: int, member_ids: set[int]) -> set[int]:
    if not member_ids:
        return member_ids
    blocked_pairs = MemberBlock.objects.filter(
        Q(blocker_id=owner_id, blocked_id__in=member_ids)
        | Q(blocked_id=owner_id, blocker_id__in=member_ids)
    ).values_list("blocker_id", "blocked_id")
    excluded = {
        blocked_id if blocker_id == owner_id else blocker_id
        for blocker_id, blocked_id in blocked_pairs
    }
    return member_ids - excluded
