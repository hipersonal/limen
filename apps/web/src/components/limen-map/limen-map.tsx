import * as React from "react"
import { createPortal } from "react-dom"
import { ListingDetailLink } from "@/components/listing-detail-link"
import {
  Flame,
  List,
  LocateFixed,
  MapPin,
  Maximize2,
  Search,
  Shield,
  X,
  ZoomIn,
} from "lucide-react"
import type { GeoJSONSource, ImageSource } from "maplibre-gl"
import maplibregl from "@/lib/maplibre"

import { ListingPagination } from "@/components/listing-pagination"
import { useListingPagination } from "@/hooks/use-listing-pagination"
import { ListingResultRow } from "@/components/listing-results"
import { ListingCategoryBadges } from "@/components/categories/listing-category-badges"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import { Badge } from "@workspace/ui/components/badge"

import { boundsAround, type CityConfig } from "@/data/cities"
import {
  nearbyMapLimit,
  NEARBY_RADII,
  type MapPoint,
  type NearbyRadius,
} from "@/data/nearby-listings"
import { listingText, type ListingConfig } from "@/data/listings"
import { useI18n } from "@/i18n"
import { useCategoryCatalog } from "@/data/use-category-catalog"

import {
  listingAreaFeatures,
  listingAreas,
  type ListingArea,
} from "./listing-areas"
import {
  buildListingLocationStyle,
  DEFAULT_TILE_URL,
  readMapTokens,
} from "./map-style"

import "maplibre-gl/dist/maplibre-gl.css"
import "./limen-map.css"

const STREET_LABEL_WIDTH_METERS = 400 * 2 ** 5
const STREET_LABEL_OPTIONS = { visible: false, minZoom: 10 }
const AREA_SOURCE = "listing-areas"
const AREA_GLOW = "listing-areas-glow"
const AREA_GLOW_IMAGE = "listing-area-glow-image"
const RANGE_SOURCE = "listing-search-radius"
const RANGE_FILL = "listing-search-radius-fill"
const HEAT_SOURCE = "listing-density"
const HEAT_LAYER = "listing-density-heatmap"

function searchRadiusCanvas(color: string) {
  const canvas = document.createElement("canvas")
  const size = 256
  const center = size / 2
  canvas.width = canvas.height = size
  const context = canvas.getContext("2d")
  if (context) {
    context.fillStyle = color
    context.fillRect(0, 0, size, size)
    context.globalCompositeOperation = "destination-in"

    const gradient = context.createRadialGradient(
      center,
      center,
      0,
      center,
      center,
      center
    )
    gradient.addColorStop(0, "rgba(0, 0, 0, 0.14)")
    gradient.addColorStop(0.5, "rgba(0, 0, 0, 0.08)")
    gradient.addColorStop(1, "transparent")
    context.fillStyle = gradient
    context.fillRect(0, 0, size, size)
  }
  return canvas
}

function searchRadiusImage(color: string) {
  return searchRadiusCanvas(color).toDataURL()
}

function searchRadiusImageData(color: string) {
  const canvas = searchRadiusCanvas(color)
  return canvas
    .getContext("2d")!
    .getImageData(0, 0, canvas.width, canvas.height)
}

interface LimenMapProps {
  city: CityConfig
  searchQuery: string
  setSearchQuery: (query: string) => void
  searchBarRef: React.RefCallback<HTMLDivElement>
  onShowResults: () => void
  onShowArea: (keys: string[]) => void
  nearby: { listing: ListingConfig; km: number }[]
  nearbyTotal: number
  nearbyLoading: boolean
  nearbyFailed: boolean
  heatmapListings: ListingConfig[]
  heatmapPoints?: { lng: number; lat: number; count: number }[]
  heatmapLoading: boolean
  heatmapFailed: boolean
  heatmap: boolean
  setHeatmap: (enabled: boolean) => void
  origin: MapPoint
  radius: NearbyRadius
  setRadius: (radius: NearbyRadius) => void
  onChooseOrigin: (point: MapPoint, remember?: boolean) => void
  originReady: boolean
  originSaveFailed: boolean
  onUnavailable: () => void
  /** The server's TileJSON; null or omitted uses the default host. */
  tileUrl?: string | null
}

export function LimenMap({
  city,
  nearby,
  nearbyTotal,
  nearbyLoading,
  nearbyFailed,
  heatmapListings,
  heatmapPoints,
  heatmapLoading,
  heatmapFailed,
  heatmap,
  setHeatmap,
  origin,
  radius,
  setRadius,
  onChooseOrigin,
  originReady,
  originSaveFailed,
  tileUrl,
  onUnavailable,
  searchQuery,
  setSearchQuery,
  searchBarRef,
  onShowResults,
  onShowArea,
}: LimenMapProps) {
  const { t, locale } = useI18n()
  const searchInputRef = React.useRef<HTMLInputElement>(null)
  const searchBarElement = React.useRef<HTMLDivElement>(null)
  const attachSearchBar = React.useCallback(
    (element: HTMLDivElement | null) => {
      searchBarElement.current = element
      searchBarRef(element)
    },
    [searchBarRef]
  )
  const containerRef = React.useRef<HTMLDivElement>(null)
  const mapRef = React.useRef<maplibregl.Map | null>(null)
  // Bumped after init so effects that need the map re-run against the fresh
  // instance on StrictMode's second mount.
  const [mapReady, setMapReady] = React.useState(0)
  const [picking, setPicking] = React.useState(false)
  const [locating, setLocating] = React.useState(false)
  const [locationPermission, setLocationPermission] =
    React.useState<PermissionState | null>(null)
  const [locationError, setLocationError] = React.useState(false)
  const locationRequest = React.useRef(0)
  const invalidateLocationRequests = React.useCallback(() => {
    locationRequest.current++
  }, [])
  const mapLimit = nearbyMapLimit(radius)
  const nextAreas = React.useMemo(
    () => listingAreas(nearby.slice(0, mapLimit).map(({ listing }) => listing)),
    [nearby, mapLimit]
  )
  const [areas, setAreas] = React.useState(nextAreas)
  const resultsPending = React.useRef(false)
  React.useLayoutEffect(() => {
    resultsPending.current = nearbyLoading || areas !== nextAreas
  }, [nearbyLoading, areas, nextAreas])
  const heatAreas = React.useMemo(
    () =>
      heatmapPoints ??
      Array.from(listingAreas(heatmapListings).values(), (area) => ({
        lng: area.center[0],
        lat: area.center[1],
        count: area.listings.length,
      })),
    [heatmapListings, heatmapPoints]
  )
  const [activeKeys, setActiveKeys] = React.useState<string[]>([])
  const active = React.useMemo(() => {
    const selected = activeKeys.flatMap((key) => {
      const area = areas.get(key)
      return area ? [area] : []
    })
    if (!selected.length) return null
    return {
      areas: selected,
      center: groupCenter(selected),
      listings: selected.flatMap(({ listings }) => listings),
      key: selected.map(({ key }) => key).join("|"),
    }
  }, [activeKeys, areas])
  const popupContainer = React.useMemo(() => document.createElement("div"), [])

  const initialBounds = React.useRef(boundsAround(origin, radius * 1.5))
  // Read by the theme observer, which outlives any one render.
  const tileUrlRef = React.useRef(tileUrl ?? DEFAULT_TILE_URL)

  React.useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const mapContainer = container
    let isDark = document.documentElement.classList.contains("dark")

    let map: maplibregl.Map | null = null
    try {
      map = new maplibregl.Map({
        container,
        style: buildListingLocationStyle(
          readMapTokens(),
          isDark,
          tileUrlRef.current,
          STREET_LABEL_OPTIONS
        ),
        bounds: initialBounds.current,
        // Start expanded so the map credits are visible, then collapse to
        // MapLibre's persistent, accessible attribution button after a moment.
        attributionControl: false,
      })
      map.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-left")
      map.addControl(
        new maplibregl.NavigationControl({ showCompass: false }),
        "bottom-right"
      )
    } catch {
      map?.remove()
      onUnavailable()
      return
    }
    if (!map) return
    const activeMap = map
    const canvas = activeMap.getCanvas()
    const handleContextLost = () => onUnavailable()
    canvas.addEventListener("webglcontextlost", handleContextLost)
    const attribution = mapContainer.querySelector<HTMLElement>(
      ".maplibregl-ctrl-attrib"
    )
    attribution?.classList.add("limen-attribution-intro")
    mapRef.current = activeMap
    setMapReady((n) => n + 1)

    let attributionFadeTimer: ReturnType<typeof setTimeout> | undefined
    let attributionCollapseTimer: ReturnType<typeof setTimeout> | undefined
    function showCompactAttribution() {
      const attribution = mapContainer.querySelector<HTMLElement>(
        ".maplibregl-ctrl-attrib"
      )
      if (!attribution) return

      attribution.classList.add("limen-attribution-fading")
      attributionCollapseTimer = setTimeout(() => {
        if (attribution.classList.contains("maplibregl-compact-show")) {
          attribution
            .querySelector<HTMLElement>(".maplibregl-ctrl-attrib-button")
            ?.click()
        }
        attribution.classList.remove("limen-attribution-intro")
        attribution.classList.remove("limen-attribution-fading")
      }, 800)
    }
    activeMap.once("load", () => {
      attributionFadeTimer = setTimeout(showCompactAttribution, 5000)
    })

    // Tokens must be read inside the callback: the observer fires after the
    // class mutation, so computed styles already resolve to the new theme.
    const themeObserver = new MutationObserver(() => {
      const nextDark = document.documentElement.classList.contains("dark")
      if (nextDark !== isDark) {
        isDark = nextDark
        activeMap.setStyle(
          buildListingLocationStyle(
            readMapTokens(),
            nextDark,
            tileUrlRef.current,
            STREET_LABEL_OPTIONS
          )
        )
      }
    })
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    })

    function updateStreetLabels() {
      if (!activeMap.getLayer("street-labels")) return
      const { clientWidth, clientHeight } = activeMap.getCanvas()
      const middle = clientHeight / 2
      const width = activeMap
        .unproject([0, middle])
        .distanceTo(activeMap.unproject([clientWidth, middle]))
      const visibility =
        clientWidth > 0 && width <= STREET_LABEL_WIDTH_METERS
          ? "visible"
          : "none"
      if (
        activeMap.getLayoutProperty("street-labels", "visibility") !==
        visibility
      ) {
        activeMap.setLayoutProperty("street-labels", "visibility", visibility)
      }
    }
    activeMap.on("style.load", updateStreetLabels)
    activeMap.on("move", updateStreetLabels)
    activeMap.on("resize", updateStreetLabels)

    // Covers grid-track changes that happen without a window resize.
    const resizeObserver = new ResizeObserver(() => activeMap.resize())
    resizeObserver.observe(container)

    return () => {
      activeMap.off("resize", updateStreetLabels)
      activeMap.off("move", updateStreetLabels)
      activeMap.off("style.load", updateStreetLabels)
      if (attributionFadeTimer) clearTimeout(attributionFadeTimer)
      if (attributionCollapseTimer) clearTimeout(attributionCollapseTimer)
      themeObserver.disconnect()
      resizeObserver.disconnect()
      canvas.removeEventListener("webglcontextlost", handleContextLost)
      mapRef.current = null
      activeMap.remove()
    }
  }, [onUnavailable])

  // The server usually answers after the map has mounted on the default host.
  // Swap the source only when it names a different one: same layer ids, so
  // only the tiles reload.
  React.useEffect(() => {
    const map = mapRef.current
    const next = tileUrl ?? DEFAULT_TILE_URL
    if (!map || next === tileUrlRef.current) return
    tileUrlRef.current = next
    const isDark = document.documentElement.classList.contains("dark")
    map.setStyle(
      buildListingLocationStyle(
        readMapTokens(),
        isDark,
        next,
        STREET_LABEL_OPTIONS
      )
    )
  }, [tileUrl, mapReady])

  React.useEffect(() => {
    const map = mapRef.current
    if (!map) return
    setActiveKeys([])
    setPicking(false)
    setLocating(false)
    setLocationError(false)
    if (heatmap) return
    map.fitBounds(boundsAround(origin, radius * 1.5), {
      duration: 450,
    })
  }, [origin, radius, mapReady, heatmap])

  React.useEffect(() => {
    const map = mapRef.current
    if (!map || nearbyLoading) return

    // Group the complete result set at the final zoom.
    const showResults = () => setAreas(nextAreas)
    if (!map.isMoving()) {
      showResults()
      return
    }
    map.once("moveend", showResults)
    return () => {
      map.off("moveend", showResults)
    }
  }, [nextAreas, nearbyLoading, mapReady])

  React.useEffect(
    () => invalidateLocationRequests,
    [city.id, invalidateLocationRequests]
  )

  React.useEffect(() => {
    if (!navigator.geolocation) return
    let cancelled = false
    let status: PermissionStatus | undefined
    function syncPermission() {
      if (!cancelled && status) setLocationPermission(status.state)
    }

    if (!navigator.permissions?.query) {
      return
    }
    navigator.permissions.query({ name: "geolocation" }).then(
      (permission) => {
        if (cancelled) return
        status = permission
        status.addEventListener("change", syncPermission)
        syncPermission()
      },
      () => {
        if (!cancelled) setLocationPermission("prompt")
      }
    )
    return () => {
      cancelled = true
      status?.removeEventListener("change", syncPermission)
    }
  }, [])

  function locate() {
    const request = ++locationRequest.current
    setLocationError(false)
    if (!navigator.geolocation) {
      setLocationError(true)
      return
    }
    setPicking(false)
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (request !== locationRequest.current) return
        setLocationPermission("granted")
        setLocating(false)
        onChooseOrigin([coords.longitude, coords.latitude])
      },
      (error) => {
        if (request !== locationRequest.current) return
        if (error.code === error.PERMISSION_DENIED)
          setLocationPermission("denied")
        setLocating(false)
        setLocationError(true)
      },
      { timeout: 10000, maximumAge: 60000 }
    )
  }

  React.useEffect(() => {
    const map = mapRef.current
    if (!map) return
    if (picking) map.getCanvas().style.cursor = "crosshair"
    const selectPoint = (event: maplibregl.MapMouseEvent) => {
      if (picking) {
        onChooseOrigin(event.lngLat.wrap().toArray(), true)
        setPicking(false)
      }
      setActiveKeys([])
    }
    map.on("click", selectPoint)
    return () => {
      map.off("click", selectPoint)
      if (picking) map.getCanvas().style.cursor = ""
    }
  }, [mapReady, picking, onChooseOrigin])

  React.useEffect(() => {
    const map = mapRef.current
    if (!map) return
    // Draw the privacy area for every visible listing group, not only after a
    // count marker is selected. The image fades to transparent at its edge and
    // carries no exact pickup point or hard boundary.
    const data = listingAreaFeatures(areas.values())
    const [[west, south], [east, north]] = boundsAround(origin, radius)
    const range: [MapPoint, MapPoint, MapPoint, MapPoint] = [
      [west, north],
      [east, north],
      [east, south],
      [west, south],
    ]
    const density = {
      type: "FeatureCollection" as const,
      features: heatAreas.map(({ lng, lat, count }) => ({
        type: "Feature" as const,
        geometry: { type: "Point" as const, coordinates: [lng, lat] },
        properties: { count },
      })),
    }

    function refreshAreas(instance: maplibregl.Map) {
      const source = instance.getSource<GeoJSONSource>(AREA_SOURCE)
      if (source) {
        source.setData(data)
        instance.getSource<ImageSource>(RANGE_SOURCE)?.setCoordinates(range)
        instance.setLayoutProperty(
          RANGE_FILL,
          "visibility",
          heatmap ? "none" : "visible"
        )
        instance.getSource<GeoJSONSource>(HEAT_SOURCE)?.setData(density)
        instance.setLayoutProperty(
          HEAT_LAYER,
          "visibility",
          heatmap ? "visible" : "none"
        )
        instance.setLayoutProperty(
          AREA_GLOW,
          "visibility",
          heatmap ? "none" : "visible"
        )
        return
      }

      const color = getComputedStyle(document.documentElement)
        .getPropertyValue("--color-primary")
        .trim()
      if (!instance.hasImage(AREA_GLOW_IMAGE)) {
        instance.addImage(AREA_GLOW_IMAGE, searchRadiusImageData(color))
      }
      instance.addSource(AREA_SOURCE, { type: "geojson", data })
      instance.addSource(RANGE_SOURCE, {
        type: "image",
        url: searchRadiusImage(color),
        coordinates: range,
      })
      instance.addSource(HEAT_SOURCE, { type: "geojson", data: density })
      const firstLabel = instance
        .getStyle()
        .layers?.find(({ type }) => type === "symbol")
      instance.addLayer(
        {
          id: HEAT_LAYER,
          type: "heatmap",
          source: HEAT_SOURCE,
          layout: { visibility: heatmap ? "visible" : "none" },
          paint: {
            "heatmap-weight": [
              "interpolate",
              ["linear"],
              ["get", "count"],
              0,
              0,
              10,
              0.35,
              35,
              0.8,
              80,
              1,
            ],
            "heatmap-radius": [
              "interpolate",
              ["linear"],
              ["zoom"],
              9,
              14,
              13,
              38,
              16,
              80,
            ],
            "heatmap-color": [
              "interpolate",
              ["linear"],
              ["heatmap-density"],
              0,
              "rgba(36,99,235,0)",
              0.15,
              "#2563eb",
              0.35,
              "#06b6d4",
              0.55,
              "#facc15",
              0.75,
              "#f97316",
              1,
              "#dc2626",
            ],
            "heatmap-opacity": 0.82,
          },
        },
        firstLabel?.id
      )
      instance.addLayer(
        {
          id: RANGE_FILL,
          type: "raster",
          source: RANGE_SOURCE,
          layout: { visibility: heatmap ? "none" : "visible" },
          paint: { "raster-fade-duration": 0 },
        },
        firstLabel?.id
      )
      instance.addLayer({
        id: AREA_GLOW,
        source: AREA_SOURCE,
        type: "symbol",
        layout: {
          visibility: heatmap ? "none" : "visible",
          "icon-image": AREA_GLOW_IMAGE,
          "icon-anchor": "center",
          "icon-allow-overlap": true,
          "icon-ignore-placement": true,
          "icon-size": [
            "interpolate",
            ["linear"],
            ["zoom"],
            8,
            ["*", ["get", "radius"], 0.0000325],
            10,
            ["*", ["get", "radius"], 0.00013],
            12,
            ["*", ["get", "radius"], 0.00052],
            14,
            ["*", ["get", "radius"], 0.00208],
            16,
            ["*", ["get", "radius"], 0.0083],
            18,
            ["*", ["get", "radius"], 0.0332],
          ],
        },
      })
    }

    const onStyleLoad = () => refreshAreas(map)
    map.on("style.load", onStyleLoad)
    if (map.getSource(AREA_SOURCE) || map.isStyleLoaded()) refreshAreas(map)

    return () => {
      map.off("style.load", onStyleLoad)
    }
  }, [areas, heatAreas, heatmap, origin, radius, mapReady])

  React.useEffect(() => {
    const map = mapRef.current
    if (!map || heatmap || picking) return
    let markers: maplibregl.Marker[] = []

    function renderMarkers() {
      if (!map) return
      markers.forEach((marker) => marker.remove())
      const groups: {
        point: ReturnType<typeof map.project>
        areas: ListingArea[]
      }[] = []
      const { clientWidth, clientHeight } = map.getCanvas()
      const margin = 64
      for (const area of areas.values()) {
        const point = map.project(area.center)
        if (
          point.x < -margin ||
          point.x > clientWidth + margin ||
          point.y < -margin ||
          point.y > clientHeight + margin
        )
          continue
        const group = groups.find(
          (candidate) => point.dist(candidate.point) < 46
        )
        if (group) group.areas.push(area)
        else groups.push({ point, areas: [area] })
      }

      markers = groups.map(({ areas: grouped }) => {
        const first = grouped[0]
        const count = grouped.reduce(
          (sum, area) => sum + area.listings.length,
          0
        )
        const button = document.createElement("button")
        button.type = "button"
        button.className = "limen-map-area-label"
        button.textContent = String(count)
        button.title =
          count === 1
            ? listingText(first.listings[0], t, locale).title
            : t("listingResults.count", { count })
        // Include the marker's visible count in its accessible name.
        button.setAttribute("aria-label", `${count}: ${button.title}`)
        button.addEventListener("click", (event) => {
          event.stopPropagation()
          setActiveKeys(grouped.map(({ key }) => key))
        })
        return new maplibregl.Marker({ element: button })
          .setLngLat(groupCenter(grouped))
          .addTo(map)
      })
      const center = document.createElement("span")
      center.className = "limen-map-search-origin"
      center.title = t("webListing.searchOrigin")
      markers.push(
        new maplibregl.Marker({ element: center }).setLngLat(origin).addTo(map)
      )
    }

    function regroupMarkers() {
      if (!resultsPending.current) renderMarkers()
    }

    renderMarkers()
    map.on("moveend", regroupMarkers)
    map.on("resize", regroupMarkers)
    return () => {
      map.off("moveend", regroupMarkers)
      map.off("resize", regroupMarkers)
      markers.forEach((marker) => marker.remove())
    }
  }, [areas, heatmap, origin, picking, t, locale, mapReady])

  React.useEffect(() => {
    const map = mapRef.current
    if (!map || !active) return
    const popup = new maplibregl.Popup({
      offset: 14,
      closeButton: false,
      closeOnClick: false,
      maxWidth: "min(336px, var(--limen-popup-width, 336px))",
      className: "limen-popup",
    })
      .setLngLat(active.center)
      .setDOMContent(popupContainer)
      .addTo(map)
    const element = popup.getElement()
    const container = map.getContainer()
    const margin = 8

    // MapLibre flips the anchor at the edges, but does not clamp the popup.
    // Keep our translation separate from the transform written by MapLibre.
    function keepPopupVisible() {
      const bounds = container.getBoundingClientRect()
      const searchBar = searchBarElement.current?.getBoundingClientRect()
      const safeTop = bounds.top + margin
      const safeBottom =
        Math.min(bounds.bottom, searchBar?.top ?? bounds.bottom) - margin
      element.style.setProperty(
        "--limen-popup-width",
        `${Math.max(0, bounds.width - margin * 2)}px`
      )
      element.style.setProperty(
        "--limen-popup-height",
        `${Math.max(0, safeBottom - safeTop - 44)}px`
      )
      element.style.translate = "none"
      const box = element.getBoundingClientRect()
      const dx = Math.max(
        bounds.left + margin - box.left,
        Math.min(0, bounds.right - margin - box.right)
      )
      const dy = Math.max(
        safeTop - box.top,
        Math.min(0, safeBottom - box.bottom)
      )
      element.style.translate = `${dx}px ${dy}px`
      element.classList.toggle(
        "limen-popup-shifted",
        Math.abs(dx) >= 1 || Math.abs(dy) >= 1
      )
    }

    const observer = new ResizeObserver(keepPopupVisible)
    observer.observe(container)
    observer.observe(element)
    if (searchBarElement.current) observer.observe(searchBarElement.current)
    map.on("move", keepPopupVisible)
    map.on("resize", keepPopupVisible)
    keepPopupVisible()
    return () => {
      observer.disconnect()
      map.off("move", keepPopupVisible)
      map.off("resize", keepPopupVisible)
      popup.remove()
    }
  }, [active, popupContainer])

  return (
    <>
      <div ref={containerRef} className="limen-map-canvas" />
      <div id="home-map-search" className="limen-search" ref={attachSearchBar}>
        <div className="limen-search-controls">
          {!heatmap && (
            <div className="limen-search-origin-controls">
              <Button
                type="button"
                size="icon-sm"
                variant={picking ? "default" : "ghost"}
                title={t("webListing.chooseOrigin")}
                aria-label={t("webListing.chooseOrigin")}
                aria-pressed={picking}
                disabled={!originReady}
                onClick={() => {
                  locationRequest.current++
                  setLocating(false)
                  setLocationError(false)
                  setActiveKeys([])
                  setPicking((value) => !value)
                }}
              >
                <MapPin aria-hidden="true" />
              </Button>
              {locationPermission === "granted" && (
                <Button
                  type="button"
                  size="icon-sm"
                  variant="ghost"
                  title={t("webListing.myLocation")}
                  aria-label={t("webListing.myLocation")}
                  onClick={locate}
                  disabled={locating || !originReady}
                >
                  <LocateFixed aria-hidden="true" />
                </Button>
              )}
              {locationPermission === "prompt" && (
                <Button
                  type="button"
                  size="icon-sm"
                  variant="ghost"
                  title={t("webListing.allowLocation")}
                  aria-label={t("webListing.allowLocation")}
                  onClick={locate}
                  disabled={locating || !originReady}
                >
                  <Shield aria-hidden="true" />
                </Button>
              )}
            </div>
          )}
          <label className="limen-search-query">
            <Search
              className="size-4 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              ref={searchInputRef}
              id="home-map-search-input"
              type="search"
              placeholder={t("nav.search")}
              aria-label={t("nav.search")}
              title={t("nav.search")}
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                  setHeatmap(false)
                  event.currentTarget.blur()
                }
              }}
              className="h-9 min-w-0 flex-1 border-0 bg-transparent p-0 shadow-none focus-visible:ring-0"
            />
          </label>
          <div className="limen-search-actions">
            {!heatmap && (
              <select
                className="h-8 shrink-0 rounded-md border bg-background px-1 text-sm sm:px-1.5"
                aria-label={t("webListing.searchRadius")}
                value={radius}
                onChange={(event) => {
                  const next = NEARBY_RADII.find(
                    (value) => value === Number(event.target.value)
                  )
                  if (next) setRadius(next)
                }}
              >
                {NEARBY_RADII.map((km) => (
                  <option key={km} value={km}>
                    {km} km
                  </option>
                ))}
              </select>
            )}
            <Button
              id="home-map-explore-button"
              type="button"
              size="sm"
              className="hidden shrink-0 gap-1.5 sm:inline-flex"
              onClick={() => {
                setHeatmap(false)
                searchInputRef.current?.blur()
              }}
            >
              {t("nav.explore")}
              <Search aria-hidden="true" />
            </Button>
            <Button
              id="home-map-results-button"
              type="button"
              variant="outline"
              size="icon-sm"
              className="shrink-0"
              aria-label={t("listingResults.show")}
              title={t("listingResults.show")}
              onClick={onShowResults}
            >
              <List aria-hidden="true" />
            </Button>
            <Button
              type="button"
              size="sm"
              variant={heatmap ? "default" : "outline"}
              className="shrink-0 gap-1.5 max-md:size-8 max-md:p-0"
              aria-label={t("webListing.heatmap")}
              title={t("webListing.heatmap")}
              aria-pressed={heatmap}
              onClick={() => {
                setActiveKeys([])
                setPicking(false)
                locationRequest.current++
                setHeatmap(!heatmap)
                if (heatmap) return
                const map = mapRef.current
                const bounds = new maplibregl.LngLatBounds()
                for (const area of heatAreas)
                  bounds.extend([area.lng, area.lat])
                if (map && !bounds.isEmpty())
                  map.fitBounds(bounds, {
                    padding: 80,
                    maxZoom: 14,
                    duration: 450,
                  })
              }}
            >
              <Flame aria-hidden="true" />
              <span className="hidden md:inline">
                {t("webListing.heatmap")}
              </span>
            </Button>
          </div>
        </div>
        {heatmap ? (
          <div
            aria-live="polite"
            className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground"
          >
            {heatmapLoading ? (
              t("market.loading")
            ) : heatmapFailed ? (
              t("market.error")
            ) : (
              <>
                <span>{t("webListing.heatmapLow")}</span>
                <span
                  aria-hidden="true"
                  className="h-2 w-14 rounded-full bg-linear-to-r from-blue-600 via-yellow-400 to-red-600"
                />
                <span>{t("webListing.heatmapHigh")}</span>
              </>
            )}
          </div>
        ) : !picking &&
          !locationError &&
          !originSaveFailed &&
          nearbyTotal > mapLimit ? (
          <div className="flex flex-wrap items-center justify-center gap-x-2 text-xs text-muted-foreground">
            <span aria-live="polite">
              {t("webListing.nearbyMapLimit", { count: mapLimit })}
            </span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              className="cursor-pointer rounded-sm py-0.5 focus-visible:outline-2 focus-visible:outline-primary"
              onClick={onShowResults}
            >
              {t("webListing.openNearbyMatches")}
            </button>
          </div>
        ) : (
          <p
            aria-live="polite"
            className="text-center text-xs text-muted-foreground"
          >
            {nearbyLoading
              ? t("market.loading")
              : nearbyFailed
                ? t("market.error")
                : t(
                    picking
                      ? "webListing.pickOriginHint"
                      : locationError
                        ? "webListing.locationUnavailable"
                        : originSaveFailed
                          ? "webListing.originSaveFailed"
                          : nearbyTotal === 1
                            ? "webListing.nearbySingle"
                            : "webListing.nearbyCount",
                    {
                      count: nearbyTotal,
                      radius,
                    }
                  )}
          </p>
        )}
      </div>
      {active &&
        createPortal(
          <MapAreaPopup
            key={active.key}
            listings={active.listings}
            onShow={() => onShowArea(active.areas.map(({ key }) => key))}
            onZoom={
              active.areas.length > 1
                ? () => {
                    const map = mapRef.current
                    if (!map) return
                    const bounds = new maplibregl.LngLatBounds()
                    for (const area of active.areas) bounds.extend(area.center)
                    setActiveKeys([])
                    map.fitBounds(bounds, {
                      padding: 64,
                      maxZoom: 18,
                      duration: 400,
                    })
                  }
                : undefined
            }
            onClose={() => setActiveKeys([])}
          />,
          popupContainer
        )}
    </>
  )
}

function groupCenter(areas: ListingArea[]): MapPoint {
  const [referenceLng] = areas[0].center
  let lng = 0
  let lat = 0
  for (const { center } of areas) {
    const offset = ((center[0] - referenceLng + 540) % 360) - 180
    lng += referenceLng + offset
    lat += center[1]
  }
  return [lng / areas.length, lat / areas.length]
}

function MapAreaPopup({
  listings,
  onZoom,
  onShow,
  onClose,
}: {
  listings: ListingConfig[]
  onZoom?: () => void
  onShow: () => void
  onClose: () => void
}) {
  const { t } = useI18n()
  const categoryCatalog = useCategoryCatalog()
  const pagination = useListingPagination(listings, 5)
  const scrollBody = React.useRef<HTMLDivElement>(null)

  function goToPage(page: number) {
    pagination.setPage(page)
    if (scrollBody.current) scrollBody.current.scrollTop = 0
  }

  return (
    <div className="flex max-h-[min(66dvh,24rem,var(--limen-popup-height,24rem))] flex-col gap-2">
      <div className="flex shrink-0 items-center justify-between gap-2">
        <p className="m-0 text-xs font-semibold">
          {t(
            listings.length === 1
              ? "webListing.areaSingleListing"
              : "listingResults.count",
            {
              count: listings.length,
            }
          )}
        </p>
        <div className="flex shrink-0 items-center gap-0.5">
          {onZoom && (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              title={t("webListing.zoomGroup")}
              aria-label={t("webListing.zoomGroup")}
              onClick={onZoom}
            >
              <ZoomIn aria-hidden="true" />
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            title={t("listingResults.showArea")}
            aria-label={t("listingResults.showArea")}
            onClick={onShow}
          >
            <Maximize2 aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            title={t("webListing.closePopup")}
            aria-label={t("webListing.closePopup")}
            onClick={onClose}
          >
            <X aria-hidden="true" />
          </Button>
        </div>
      </div>
      <div
        ref={scrollBody}
        className="min-h-0 overflow-y-auto overscroll-contain"
      >
        {listings.length === 1 ? (
          <MapPopupCard listing={listings[0]} />
        ) : (
          <ul className="m-0 list-none divide-y p-0">
            {pagination.items.map((listing) => (
              <li key={listing.slug}>
                <ListingResultRow
                  listing={listing}
                  categoryCatalog={categoryCatalog.categories}
                />
              </li>
            ))}
          </ul>
        )}
      </div>
      {listings.length > 1 && (
        <div className="shrink-0">
          <ListingPagination
            page={pagination.page}
            pageCount={pagination.pageCount}
            pageSize={pagination.pageSize}
            sizes={[5, 10, 20]}
            onPageChange={goToPage}
            onSizeChange={(size) => {
              pagination.changeSize(size)
              goToPage(1)
            }}
          />
        </div>
      )}
    </div>
  )
}

function MapPopupCard({ listing }: { listing: ListingConfig }) {
  const { t, locale } = useI18n()
  const categoryCatalog = useCategoryCatalog()
  const { title, price, meta } = listingText(listing, t, locale)
  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap gap-1">
        <Badge variant={listing.tone} dot>
          {t(`exchange.${listing.tone}`)}
        </Badge>
        {listing.published?.mode === "both" && (
          <Badge variant="trueque" dot>
            {t("exchange.trueque")}
          </Badge>
        )}
      </div>
      <p className="m-0 font-heading text-[length:var(--typography-heading-small-size)] leading-[var(--typography-heading-small-line-height)] font-semibold">
        {title}
      </p>
      <p className="m-0 text-[length:var(--typography-label-large-size)] leading-[var(--typography-label-large-line-height)] font-semibold">
        {price}
      </p>
      <p className="m-0 text-[length:var(--typography-label-small-size)] leading-[var(--typography-label-small-line-height)] text-muted-foreground">
        {meta}
      </p>
      <ListingCategoryBadges
        slugs={listing.published?.categories ?? [listing.category]}
        catalog={categoryCatalog.categories}
        className="mt-1"
      />
      <ListingDetailLink
        to={`/listings/${listing.slug}`}
        className="mt-1 text-[length:var(--typography-label-medium-size)] leading-[var(--typography-label-medium-line-height)] font-semibold text-primary no-underline hover:underline"
      >
        {t("listing.view")}
      </ListingDetailLink>
    </div>
  )
}
