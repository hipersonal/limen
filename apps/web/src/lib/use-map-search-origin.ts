import { useCallback, useEffect, useState } from "react"

import type { MapPoint } from "@/data/nearby-listings"
import { useAdminAuth } from "@/lib/admin-auth"
import { api } from "@/lib/api"

interface OriginPoint {
  lng: number
  lat: number
}

function readGuestPoint(key: string): MapPoint | undefined {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return
    const point: unknown = JSON.parse(raw)
    if (
      Array.isArray(point) &&
      point.length === 2 &&
      typeof point[0] === "number" &&
      Math.abs(point[0]) <= 180 &&
      typeof point[1] === "number" &&
      Math.abs(point[1]) <= 85.051129
    ) {
      return [point[0], point[1]]
    }
  } catch {
    // Storage can be unavailable or contain invalid data.
  }
}

export function useMapSearchOrigin(city: string) {
  const { state } = useAdminAuth()
  const owner = state.status === "authenticated" ? state.user.id : null
  const ready = state.status !== "loading" && Boolean(city)
  const scope = ready ? `${owner ?? "guest"}:${city}` : ""
  const storageKey = `limen:map-search-origin:${city}`
  const path = `/auth/me/map-origin/${encodeURIComponent(city)}`
  const [selection, setSelection] = useState<{
    scope: string
    point: MapPoint
    saveFailed?: boolean
  } | null>(null)

  useEffect(() => {
    if (!scope) return
    let current = true
    function restore(point: MapPoint | undefined) {
      if (!current || !point) return
      setSelection((previous) =>
        previous?.scope === scope ? previous : { scope, point }
      )
    }
    if (owner === null) {
      restore(readGuestPoint(storageKey))
    } else {
      api<{ point: OriginPoint | null }>(path)
        .then(({ point }) =>
          restore(point ? [point.lng, point.lat] : undefined)
        )
        .catch(() => {})
    }
    return () => {
      current = false
    }
  }, [scope, owner, path, storageKey])

  const chooseOrigin = useCallback(
    (point: MapPoint, remember = false) => {
      if (!scope) return
      setSelection({ point, scope })
      if (!remember) return

      async function persist() {
        try {
          if (owner === null) {
            localStorage.setItem(storageKey, JSON.stringify(point))
          } else {
            const [lng, lat] = point
            await api<void>(path, { method: "PUT", body: { lng, lat } })
          }
        } catch {
          setSelection((current) =>
            current?.scope === scope && current.point === point
              ? { ...current, saveFailed: true }
              : current
          )
        }
      }
      void persist()
    },
    [scope, owner, path, storageKey]
  )

  const selected = selection?.scope === scope ? selection : null
  return {
    origin: selected?.point,
    chooseOrigin,
    ready,
    saveFailed: Boolean(selected?.saveFailed),
  }
}
