import type { ListingConfig } from "@/data/listings"

export type MapPoint = [number, number]
export const NEARBY_RADII = [1, 2, 5, 10, 20, 50] as const
export type NearbyRadius = (typeof NEARBY_RADII)[number]

export function nearbyMapLimit(radius: NearbyRadius) {
  return 100 * (radius / 2) ** 2
}

export function nearbyListings(
  listings: ListingConfig[],
  origin: MapPoint,
  radiusKm: number
) {
  const radians = Math.PI / 180
  const [originLng, originLat] = origin
  return listings
    .flatMap((listing) => {
      if (listing.lng === null || listing.lat === null) return []
      const latDelta = (listing.lat - originLat) * radians
      const lngDelta = (listing.lng - originLng) * radians
      const a =
        Math.sin(latDelta / 2) ** 2 +
        Math.cos(originLat * radians) *
          Math.cos(listing.lat * radians) *
          Math.sin(lngDelta / 2) ** 2
      const km = 12742 * Math.asin(Math.sqrt(Math.min(1, a)))
      return km <= radiusKm ? [{ listing, km }] : []
    })
    .sort((a, b) => a.km - b.km)
}
