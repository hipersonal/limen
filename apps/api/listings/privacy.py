"""Public location cells shared by all listings in the same area."""

from math import ceil, cos, floor, radians

CELL_METERS = 300
ZONE_RADIUS_METERS = 225
METERS_PER_DEGREE = 111_320


def approximate_location(lng: float, lat: float) -> tuple[float, float]:
    """Return the center of a roughly 300 m cell, independent of the listing."""
    latitude_step = CELL_METERS / METERS_PER_DEGREE
    row = min(floor((lat + 90) / latitude_step), ceil(180 / latitude_step) - 1)
    south = row * latitude_step - 90
    center_lat = (south + min(south + latitude_step, 90)) / 2

    # One longitude grid per latitude row keeps cells a similar size in meters.
    columns = max(
        1, ceil(360 * METERS_PER_DEGREE * cos(radians(center_lat)) / CELL_METERS)
    )
    longitude_step = 360 / columns
    column = floor(((lng + 180) % 360) / longitude_step)
    center_lng = (column + 0.5) * longitude_step - 180

    return round(center_lng, 6), round(center_lat, 6)
