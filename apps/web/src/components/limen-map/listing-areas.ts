import type { ListingConfig } from "@/data/listings"

export interface ListingArea {
  key: string
  center: [number, number]
  radius: number
  listings: ListingConfig[]
}

export function listingAreas(listings: ListingConfig[]) {
  const areas = new Map<string, ListingArea>()
  for (const listing of listings) {
    const { lng, lat } = listing
    const radius = listing.published?.location_radius_m
    if (lng === null || lat === null || !radius) continue

    const key = `${lng}:${lat}:${radius}`
    const existing = areas.get(key)
    if (existing) {
      existing.listings.push(listing)
    } else {
      areas.set(key, { key, center: [lng, lat], radius, listings: [listing] })
    }
  }
  return areas
}

const EARTH_RADIUS_METERS = 6_371_000
const RADIANS = Math.PI / 180
const SEGMENTS = 48

function areaRing({
  center: [lng, lat],
  radius,
}: ListingArea): [number, number][] {
  const latitude = lat * RADIANS
  const distance = radius / EARTH_RADIUS_METERS
  const ring: [number, number][] = []
  for (let step = 0; step < SEGMENTS; step++) {
    const bearing = (2 * Math.PI * step) / SEGMENTS
    const pointLat = Math.asin(
      Math.sin(latitude) * Math.cos(distance) +
        Math.cos(latitude) * Math.sin(distance) * Math.cos(bearing)
    )
    const longitudeOffset = Math.atan2(
      Math.sin(bearing) * Math.sin(distance) * Math.cos(latitude),
      Math.cos(distance) - Math.sin(latitude) * Math.sin(pointLat)
    )
    // Keep the ring continuous if it crosses the antimeridian.
    ring.push([lng + longitudeOffset / RADIANS, pointLat / RADIANS])
  }
  ring.push(ring[0])
  return ring
}

export function listingAreaFeatures(areas: Iterable<ListingArea>) {
  return {
    type: "FeatureCollection" as const,
    features: Array.from(areas, (area) => ({
      type: "Feature" as const,
      properties: { area: area.key },
      geometry: { type: "Polygon" as const, coordinates: [areaRing(area)] },
    })),
  }
}
