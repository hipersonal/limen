"""Portable, privacy-preserving filters for the public listing catalogue."""

from math import asin, cos, radians, sin, sqrt

from django.db.models import Q, TextField
from django.db.models.functions import Cast

from .models import ListingCategoryAssignment
from .privacy import ZONE_RADIUS_METERS, approximate_location

EARTH_RADIUS_KM = 6_371.0088
GRID_MARGIN_KM = ZONE_RADIUS_METERS / 1_000


def within_public_radius(queryset, *, lat: float, lng: float, radius_km: float):
    """Return (ids ordered by distance, distances) for public grid centers.

    The database uses a bounding box to narrow candidates with ordinary
    latitude/longitude indexes. Exact distance is then calculated against the
    same approximate point the API publishes, so inclusion in a radius does
    not become a side channel for the owner's saved coordinates. The box is
    expanded by one public-zone radius to account for grid snapping.
    """
    candidates = _public_radius_candidates(
        queryset, lat=lat, lng=lng, radius_km=radius_km
    )

    distances: dict[int, float] = {}
    for listing_id, exact_lng, exact_lat in candidates.values_list("pk", "lng", "lat"):
        public_lng, public_lat = approximate_location(exact_lng, exact_lat)
        distance = _distance_km(lat, lng, public_lat, public_lng)
        if distance <= radius_km:
            distances[listing_id] = distance

    ordered_ids = sorted(
        distances, key=lambda listing_id: (distances[listing_id], listing_id)
    )
    return ordered_ids, distances


def _public_radius_candidates(queryset, *, lat: float, lng: float, radius_km: float):
    """Narrow rows to the indexed box that can intersect a public radius."""
    expanded_radius = radius_km + GRID_MARGIN_KM
    lat_delta = expanded_radius / 110.574
    south = max(-90, lat - lat_delta)
    north = min(90, lat + lat_delta)
    candidates = queryset.filter(
        lat__isnull=False,
        lng__isnull=False,
        lat__gte=south,
        lat__lte=north,
    )

    max_abs_lat = max(abs(south), abs(north))
    if max_abs_lat < 90:
        longitude_delta = expanded_radius / (111.320 * cos(radians(max_abs_lat)))
        if longitude_delta < 180:
            west = lng - longitude_delta
            east = lng + longitude_delta
            if west < -180:
                candidates = candidates.filter(
                    Q(lng__gte=west + 360) | Q(lng__lte=east)
                )
            elif east > 180:
                candidates = candidates.filter(
                    Q(lng__gte=west) | Q(lng__lte=east - 360)
                )
            else:
                candidates = candidates.filter(lng__gte=west, lng__lte=east)

    return candidates


def _distance_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    lat_delta = radians(lat2 - lat1)
    lng_delta = radians(lng2 - lng1)
    haversine = (
        sin(lat_delta / 2) ** 2
        + cos(radians(lat1)) * cos(radians(lat2)) * sin(lng_delta / 2) ** 2
    )
    return 2 * EARTH_RADIUS_KM * asin(sqrt(min(1, haversine)))


def filter_by_category(queryset, category: str):
    """Match legacy primary slugs and indexed secondary assignments."""
    assigned_listing_ids = ListingCategoryAssignment.objects.filter(
        category__slug=category
    ).values("listing_id")
    return queryset.filter(Q(category=category) | Q(pk__in=assigned_listing_ids))


def apply_text_filter(queryset, text: str):
    if not text:
        return queryset
    queryset = queryset.annotate(tags_text=Cast("tags", output_field=TextField()))
    # A space-separated refinement means every term must match somewhere in
    # the listing, while each term may match a different field. This mirrors
    # the Explorer's former client-side refinement behavior.
    for term in text.split():
        queryset = queryset.filter(
            Q(title__icontains=term)
            | Q(description__icontains=term)
            | Q(category__icontains=term)
            | Q(categories__slug__icontains=term)
            | Q(categories__name_es__icontains=term)
            | Q(categories__name_en__icontains=term)
            | Q(tags_text__icontains=term)
            | Q(owner__username__icontains=term)
            | Q(owner__first_name__icontains=term)
            | Q(owner__last_name__icontains=term)
        )
    return queryset.distinct()
