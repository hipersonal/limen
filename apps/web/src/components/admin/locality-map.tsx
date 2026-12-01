import * as React from "react"
import maplibregl from "@/lib/maplibre"
import type { GeoJSONSource } from "maplibre-gl"

import {
  buildMapStyle,
  readMapTokens,
} from "@/components/limen-map/map-style"
import type { Box } from "@/lib/tiles"

import "maplibre-gl/dist/maplibre-gl.css"

export interface LocalityArea {
  id: string
  box: Box
  selected?: boolean
  /** A search result not added yet: outlined, not filled. */
  candidate?: boolean
}

interface LocalityMapProps {
  id?: string
  areas: LocalityArea[]
  /** The box to frame; re-framed whenever it changes. */
  focus: Box | null
  /** TileJSON to draw with: this server's own tiles, or the remote host. */
  tileUrl: string
  className?: string
}

const SOURCE = "locality-areas"

function featureCollection(areas: LocalityArea[]) {
  return {
    type: "FeatureCollection" as const,
    features: areas.map(
      ({ id, box: [[w, s], [e, n]], selected, candidate }) => ({
        type: "Feature" as const,
        properties: {
          id,
          selected: Boolean(selected),
          candidate: Boolean(candidate),
        },
        geometry: {
          type: "Polygon" as const,
          coordinates: [
            [
              [w, s],
              [e, s],
              [e, n],
              [w, n],
              [w, s],
            ],
          ],
        },
      })
    ),
  }
}

/** Adds the area layers, drawn in the theme's primary colour. A new style
 *  (a different tile host) drops them, so this runs after every style load. */
function addAreaLayers(map: maplibregl.Map, areas: LocalityArea[]) {
  const primary = getComputedStyle(document.documentElement)
    .getPropertyValue("--color-primary")
    .trim()
  map.addSource(SOURCE, { type: "geojson", data: featureCollection(areas) })
  map.addLayer({
    id: "locality-area-fill",
    type: "fill",
    source: SOURCE,
    filter: ["!", ["get", "candidate"]],
    paint: {
      "fill-color": primary,
      "fill-opacity": ["case", ["get", "selected"], 0.16, 0.06],
    },
  })
  map.addLayer({
    id: "locality-area-line",
    type: "line",
    source: SOURCE,
    filter: ["!", ["get", "candidate"]],
    paint: {
      "line-color": primary,
      "line-width": ["case", ["get", "selected"], 2, 1],
    },
  })
  map.addLayer({
    id: "locality-candidate-line",
    type: "line",
    source: SOURCE,
    filter: ["get", "candidate"],
    paint: { "line-color": primary, "line-width": 2, "line-dasharray": [2, 2] },
  })
}

/**
 * The Locality page's preview: the configured areas over the map the
 * deployment actually serves. Sibling of the public LimenMap, sharing its
 * token-driven style; scroll-zoom is off so the page scrolls past it.
 */
export function LocalityMap({
  id,
  areas,
  focus,
  tileUrl,
  className,
}: LocalityMapProps) {
  const containerRef = React.useRef<HTMLDivElement>(null)
  const mapRef = React.useRef<maplibregl.Map | null>(null)
  const areasRef = React.useRef(areas)
  const tileUrlRef = React.useRef(tileUrl)
  const focusRef = React.useRef(focus)
  const [styleReady, setStyleReady] = React.useState(0)

  // The map's own callbacks outlive any one render; they read the latest
  // props through these.
  React.useEffect(() => {
    areasRef.current = areas
    focusRef.current = focus
  })

  React.useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const map = new maplibregl.Map({
      container,
      style: buildMapStyle(readMapTokens(), false, tileUrlRef.current),
      center: [0, 20],
      zoom: 1,
      scrollZoom: false,
      attributionControl: { compact: true },
    })
    map.addControl(
      new maplibregl.NavigationControl({ showCompass: false }),
      "top-right"
    )
    map.on("style.load", () => {
      addAreaLayers(map, areasRef.current)
      setStyleReady((n) => n + 1)
    })
    mapRef.current = map

    const resizeObserver = new ResizeObserver(() => map.resize())
    resizeObserver.observe(container)
    return () => {
      resizeObserver.disconnect()
      mapRef.current = null
      map.remove()
    }
  }, [])

  // Swapping the tile host replaces the style; style.load re-adds the areas.
  React.useEffect(() => {
    const map = mapRef.current
    if (!map || tileUrl === tileUrlRef.current) return
    tileUrlRef.current = tileUrl
    map.setStyle(buildMapStyle(readMapTokens(), false, tileUrl))
  }, [tileUrl])

  React.useEffect(() => {
    const source = mapRef.current?.getSource(SOURCE) as
      GeoJSONSource | undefined
    source?.setData(featureCollection(areas))
  }, [areas, styleReady])

  // Keyed by the corners, not the array: a fresh box with the same corners
  // must not re-frame the map.
  const focusKey = focus ? focus.flat().join(",") : ""
  React.useEffect(() => {
    const map = mapRef.current
    const box = focusRef.current
    if (!map || !box) return
    map.fitBounds(box, { padding: 32, duration: 600, maxZoom: 15 })
  }, [focusKey, styleReady])

  return <div id={id} ref={containerRef} className={className} />
}
