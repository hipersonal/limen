import { useEffect, useRef, useState } from "react"
import { MapPin } from "lucide-react"

import { Button } from "@workspace/ui/components/button"

import {
  buildListingLocationStyle,
  readMapTokens,
} from "@/components/limen-map/map-style"
import type { CityConfig } from "@/data/cities"
import { useI18n } from "@/i18n"
import type { ListingCoordinates } from "@/lib/api"
import maplibregl from "@/lib/maplibre"

import "maplibre-gl/dist/maplibre-gl.css"

export default function ListingLocationMap({
  city,
  tileUrl,
  point,
  onChange,
}: {
  city: CityConfig
  tileUrl: string | null
  point: ListingCoordinates | null
  onChange: (point: ListingCoordinates | null) => void
}) {
  const { t } = useI18n()
  const container = useRef<HTMLDivElement>(null)
  const map = useRef<maplibregl.Map | null>(null)
  const onSelect = useRef(onChange)
  const initialPoint = useRef(point)
  const [available, setAvailable] = useState(true)

  useEffect(() => {
    onSelect.current = onChange
  }, [onChange])

  useEffect(() => {
    const element = container.current
    if (!element) return

    let instance: maplibregl.Map
    try {
      const start = initialPoint.current
      instance = new maplibregl.Map({
        container: element,
        style: buildListingLocationStyle(
          readMapTokens(),
          document.documentElement.classList.contains("dark"),
          tileUrl ?? undefined
        ),
        center: start ? [start.lng, start.lat] : city.center,
        zoom: Math.max(city.zoom, 15),
        scrollZoom: false,
        attributionControl: { compact: true },
      })
    } catch {
      queueMicrotask(() => {
        if (container.current === element && !map.current) setAvailable(false)
      })
      return
    }
    map.current = instance
    instance.addControl(
      new maplibregl.NavigationControl({ showCompass: false })
    )
    instance.on("click", ({ lngLat }) => onSelect.current(lngLat.wrap()))
    const observer = new ResizeObserver(() => instance.resize())
    observer.observe(element)

    return () => {
      observer.disconnect()
      instance.remove()
      map.current = null
    }
  }, [city, tileUrl])

  useEffect(() => {
    const instance = map.current
    if (!instance || !point) return
    const marker = new maplibregl.Marker({ color: "var(--color-primary)" })
      .setLngLat([point.lng, point.lat])
      .addTo(instance)
    return () => {
      marker.remove()
    }
  }, [city, tileUrl, point])

  return (
    <div className="space-y-2">
      <div
        ref={container}
        id="listing-location-map"
        className="h-80 overflow-hidden rounded-lg border sm:h-96"
        aria-label={t("webListing.locationTitle")}
        hidden={!available}
      />
      {available ? (
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              const center = map.current?.getCenter().wrap()
              if (center) onChange(center)
            }}
          >
            <MapPin aria-hidden="true" />
            {t("webListing.locationUseCenter")}
          </Button>
          {point && (
            <Button
              type="button"
              variant="ghost"
              onClick={() => onChange(null)}
            >
              {t("webListing.locationClear")}
            </Button>
          )}
        </div>
      ) : (
        <p role="status">{t("webListing.mapUnavailable")}</p>
      )}
      {point && (
        <p role="status" className="text-sm text-muted-foreground">
          {t("webListing.locationSelected")}
        </p>
      )}
    </div>
  )
}
