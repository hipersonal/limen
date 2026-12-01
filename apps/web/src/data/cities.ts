/** The cities configured by the operator and returned by GET /api/server. */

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
  }
}

export type CitiesSource = "loading" | "server" | "unavailable"

interface CitiesState {
  cities: CityConfig[]
  defaultCity: CityId
  source: CitiesSource
  /** The TileJSON the server names, or null until it answers. */
  tileUrl: string | null
}

const INITIAL_STATE: CitiesState = {
  cities: [],
  defaultCity: "",
  source: "loading",
  tileUrl: null,
}

export function useCities(): CitiesState {
  const [state, setState] = React.useState<CitiesState>(INITIAL_STATE)

  React.useEffect(() => {
    let cancelled = false

    async function load() {
      try {
        // Shared with the header's brand lookup — one request, not two.
        const info = await fetchServerInfo()
        if (cancelled) return
        const cities = info.cities.map(cityFromServer)
        setState({
          cities,
          defaultCity: cities.some((city) => city.id === info.default_city)
            ? info.default_city
            : (cities[0]?.id ?? ""),
          source: "server",
          tileUrl: info.tile_url,
        })
      } catch {
        if (!cancelled) setState((prev) => ({ ...prev, source: "unavailable" }))
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [])

  return state
}
