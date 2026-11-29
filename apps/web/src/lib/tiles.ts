/**
 * Tile arithmetic for the Locality page's estimate (spherical Web Mercator,
 * XYZ numbering). Mirrors apps/api/server/tiles.py, which stays the
 * authority: it counts again before any download starts.
 */

/** [[west, south], [east, north]], as boundsAround() in data/cities.ts. */
export type Box = [[number, number], [number, number]]

const MAX_LAT = 85.05112878

function tileX(lng: number, zoom: number): number {
  const n = 2 ** zoom
  return Math.min(n - 1, Math.max(0, Math.floor(((lng + 180) / 360) * n)))
}

function tileY(lat: number, zoom: number): number {
  const n = 2 ** zoom
  const rad = (Math.max(-MAX_LAT, Math.min(MAX_LAT, lat)) * Math.PI) / 180
  const y = ((1 - Math.asinh(Math.tan(rad)) / Math.PI) / 2) * n
  return Math.min(n - 1, Math.max(0, Math.floor(y)))
}

/** How many distinct tiles the boxes touch from zoom 0 to maxzoom. */
export function countTiles(boxes: Box[], maxzoom: number): number {
  let total = 0
  for (let zoom = 0; zoom <= maxzoom; zoom++) {
    const seen = new Set<string>()
    for (const [[west, south], [east, north]] of boxes) {
      for (let x = tileX(west, zoom); x <= tileX(east, zoom); x++) {
        for (let y = tileY(north, zoom); y <= tileY(south, zoom); y++) {
          seen.add(`${x}/${y}`)
        }
      }
    }
    total += seen.size
  }
  return total
}

/** A starting zoom that shows a box of ±km on a typical map panel. */
export function zoomFor(km: number, lat: number): number {
  const panelTiles = 2.5 // a ~640px map is about two and a half tiles wide
  const worldKm = 40075 * Math.cos((lat * Math.PI) / 180)
  const zoom = Math.log2((panelTiles * worldKm) / (2 * km))
  return Math.min(16, Math.max(3, Math.round(zoom)))
}
