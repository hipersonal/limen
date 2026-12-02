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

export function listingAreaFeatures(areas: Iterable<ListingArea>) {
  return {
    type: "FeatureCollection" as const,
    features: Array.from(areas, (area) => ({
      type: "Feature" as const,
      properties: { area: area.key, radius: area.radius },
      geometry: { type: "Point" as const, coordinates: area.center },
    })),
  }
}
