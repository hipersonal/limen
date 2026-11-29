/**
 * The cities a deployment covers. The server is the source of truth
 * (GET /api/server, fed by the operator's cities file); the two cities below
 * are demo fixtures that keep a cold browser, or one whose API is down,
 * rendering the demo listings instead of an empty map.
 *
 * Each city gets a camera preset and a ~50 km max-bounds box (the server
 * sends the box size; hosted tiles are worldwide, so the bounds are a UX
 * constraint, not a data one).
 */

import * as React from "react"

import { type ServerCity } from "@/lib/api"
import { fetchServerInfo } from "@/lib/use-server-info"

export type CityId = string

export interface CityConfig {
  id: CityId
  name: string
  /** [lng, lat] — MapLibre coordinate order. */
  center: [number, number]
  zoom: number
  maxBounds: [[number, number], [number, number]]
}

/** The box a city's map may pan within. apps/api/server/tiles.py downloads
 *  tiles for exactly this box, with the same formula. */
export function boundsAround(
  [lng, lat]: [number, number],
  km: number
): [[number, number], [number, number]] {
  const dLat = km / 111.32
  const dLng = km / (111.32 * Math.cos((lat * Math.PI) / 180))
  return [
    [lng - dLng, lat - dLat],
    [lng + dLng, lat + dLat],
  ]
}

function cityFromServer(city: ServerCity): CityConfig {
  const center: [number, number] = [city.center_lng, city.center_lat]
  return {
    id: city.slug,
    name: city.name,
    center,
    zoom: city.zoom,
    maxBounds: boundsAround(center, city.bounds_km),
  }
}

/** Demo fixtures: the cities the sample listings and vendors are placed in. */
export const DEMO_CITIES: CityConfig[] = [
  {
    id: "bue",
    name: "Buenos Aires",
    center: [-58.3816, -34.6037],
    zoom: 13,
    maxBounds: boundsAround([-58.3816, -34.6037], 50),
  },
  {
    id: "la",
    name: "Los Angeles",
    center: [-118.2437, 34.0522],
    zoom: 12,
    maxBounds: boundsAround([-118.2437, 34.0522], 50),
  },
]

export type CitiesSource = "loading" | "server" | "demo"

interface CitiesState {
  cities: CityConfig[]
  defaultCity: CityId
  source: CitiesSource
  /** The TileJSON the server names, or null until it answers. */
  tileUrl: string | null
}

const DEMO_STATE: CitiesState = {
  cities: DEMO_CITIES,
  defaultCity: DEMO_CITIES[0].id,
  source: "loading",
  tileUrl: null,
}

/**
 * The deployment's cities. Starts on the demo fixtures and swaps to the
 * server's list once it answers; stays on the fixtures if it never does. The
 * configs are built once per response, so their array references are stable
 * and the map is not re-framed on every render.
 */
export function useCities(): CitiesState {
  const [state, setState] = React.useState<CitiesState>(DEMO_STATE)

  React.useEffect(() => {
    let cancelled = false

    async function load() {
      try {
        // Shared with the header's brand lookup — one request, not two.
        const info = await fetchServerInfo()
        if (cancelled) return
        if (info.cities.length === 0) {
          setState((prev) => ({
            ...prev,
            source: "demo",
            tileUrl: info.tile_url,
          }))
          return
        }
        const cities = info.cities.map(cityFromServer)
        setState({
          cities,
          defaultCity: cities.some((city) => city.id === info.default_city)
            ? info.default_city
            : cities[0].id,
          source: "server",
          tileUrl: info.tile_url,
        })
      } catch {
        if (!cancelled) setState((prev) => ({ ...prev, source: "demo" }))
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [])

  return state
}
