import * as React from "react"
import { createPortal } from "react-dom"
import { Link } from "react-router-dom"
import maplibregl from "maplibre-gl"

import { Badge } from "@workspace/ui/components/badge"

import type { CityConfig } from "@/data/cities"
import type { ListingConfig } from "@/data/listings"
import { useI18n } from "@/i18n"

import { buildMapStyle, DEFAULT_TILE_URL, readMapTokens } from "./map-style"

import "maplibre-gl/dist/maplibre-gl.css"
import "./limen-map.css"

interface LimenMapProps {
  city: CityConfig
  listings: ListingConfig[]
  /** The server's TileJSON; null or omitted uses the default host. */
  tileUrl?: string | null
}

export function LimenMap({ city, listings, tileUrl }: LimenMapProps) {
  const { t } = useI18n()
  const containerRef = React.useRef<HTMLDivElement>(null)
  const mapRef = React.useRef<maplibregl.Map | null>(null)
  // Bumped after init so effects that need the map re-run against the fresh
  // instance on StrictMode's second mount.
  const [mapReady, setMapReady] = React.useState(0)
  const [active, setActive] = React.useState<ListingConfig | null>(null)
  const popupContainer = React.useMemo(() => document.createElement("div"), [])

  // Initial camera only — city *changes* are handled by the jumpTo effect,
  // and this mount-once effect must not re-run on city switch.
  const initialCityRef = React.useRef(city)
  // Read by the theme observer, which outlives any one render.
  const tileUrlRef = React.useRef(tileUrl ?? DEFAULT_TILE_URL)

  React.useEffect(() => {
    const container = containerRef.current
    if (!container) return
    let isDark = document.documentElement.classList.contains("dark")

    const map = new maplibregl.Map({
      container,
      style: buildMapStyle(readMapTokens(), isDark, tileUrlRef.current),
      center: initialCityRef.current.center,
      zoom: initialCityRef.current.zoom,
      maxBounds: initialCityRef.current.maxBounds,
      attributionControl: { compact: true },
    })
    map.addControl(
      new maplibregl.NavigationControl({ showCompass: false }),
      "top-right"
    )
    mapRef.current = map
    setMapReady((n) => n + 1)

    // Tokens must be read inside the callback: the observer fires after the
    // class mutation, so computed styles already resolve to the new theme.
    const themeObserver = new MutationObserver(() => {
      const nextDark = document.documentElement.classList.contains("dark")
      if (nextDark !== isDark) {
        isDark = nextDark
        map.setStyle(
          buildMapStyle(readMapTokens(), nextDark, tileUrlRef.current)
        )
      }
    })
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    })

    // Covers grid-track changes that happen without a window resize.
    const resizeObserver = new ResizeObserver(() => map.resize())
    resizeObserver.observe(container)

    return () => {
      themeObserver.disconnect()
      resizeObserver.disconnect()
      mapRef.current = null
      map.remove()
    }
  }, [])

  // The server usually answers after the map has mounted on the default host.
  // Swap the source only when it names a different one: same layer ids, so
  // only the tiles reload.
  React.useEffect(() => {
    const map = mapRef.current
    const next = tileUrl ?? DEFAULT_TILE_URL
    if (!map || next === tileUrlRef.current) return
    tileUrlRef.current = next
    const isDark = document.documentElement.classList.contains("dark")
    map.setStyle(buildMapStyle(readMapTokens(), isDark, next))
  }, [tileUrl, mapReady])

  React.useEffect(() => {
    const map = mapRef.current
    if (!map) return
    setActive(null)
    // Release the old constraint before moving: setMaxBounds first would
    // clamp the camera to the nearest edge of the new box. jumpTo, not
    // flyTo — the cities are ~9,000 km apart.
    map.setMaxBounds(undefined)
    map.jumpTo({ center: city.center, zoom: city.zoom })
    map.setMaxBounds(city.maxBounds)
  }, [city.id, city.center, city.zoom, city.maxBounds, mapReady])

  React.useEffect(() => {
    const map = mapRef.current
    if (!map) return
    const markers = listings.map((listing) => {
      const el = document.createElement("button")
      el.type = "button"
      // No CSS transform on this element: MapLibre positions markers via an
      // inline transform; hover effects belong on the inner span.
      el.className =
        listing.tone === "trueque" ? "limen-map-pin barter" : "limen-map-pin"
      el.setAttribute("aria-label", t(`listing.${listing.slug}.title`))
      el.addEventListener("click", (event) => {
        event.stopPropagation()
        setActive(listing)
      })
      return new maplibregl.Marker({ element: el, anchor: "center" })
        .setLngLat([listing.lng, listing.lat])
        .addTo(map)
    })
    return () => markers.forEach((marker) => marker.remove())
  }, [listings, t, mapReady])

  React.useEffect(() => {
    const map = mapRef.current
    if (!map || !active) return
    // Cleanup's popup.remove() fires "close"; without this flag, switching
    // from pin A to pin B would setActive(null) and cancel the new selection.
    let closedByUser = true
    const popup = new maplibregl.Popup({
      offset: 14,
      closeButton: true,
      maxWidth: "280px",
      className: "limen-popup",
    })
      .setLngLat([active.lng, active.lat])
      .setDOMContent(popupContainer)
      .addTo(map)
    popup.on("close", () => {
      if (closedByUser) setActive(null)
    })
    return () => {
      closedByUser = false
      popup.remove()
    }
  }, [active, popupContainer])

  return (
    <>
      <div ref={containerRef} className="limen-map-canvas" />
      {active &&
        createPortal(<MapPopupCard listing={active} />, popupContainer)}
    </>
  )
}

function MapPopupCard({ listing }: { listing: ListingConfig }) {
  const { t } = useI18n()
  return (
    <div className="flex flex-col gap-1">
      <Badge variant={listing.tone} dot>
        {t(`exchange.${listing.tone}`)}
      </Badge>
      <p className="m-0 font-heading text-[length:var(--typography-heading-small-size)] leading-[var(--typography-heading-small-line-height)] font-semibold">
        {t(`listing.${listing.slug}.title`)}
      </p>
      <p className="m-0 text-[length:var(--typography-label-large-size)] leading-[var(--typography-label-large-line-height)] font-semibold">
        {t(`listing.${listing.slug}.price`)}
      </p>
      <p className="m-0 text-[length:var(--typography-label-small-size)] leading-[var(--typography-label-small-line-height)] text-muted-foreground">
        {t(`listing.${listing.slug}.meta`)}
      </p>
      <Link
        to={`/listings/${listing.slug}`}
        className="mt-1 text-[length:var(--typography-label-medium-size)] leading-[var(--typography-label-medium-line-height)] font-semibold text-primary no-underline hover:underline"
      >
        {t("listing.view")}
      </Link>
    </div>
  )
}
