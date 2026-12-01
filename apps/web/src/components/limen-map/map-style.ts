/**
 * Token-driven MapLibre style for the Limen map. Colors are read live from
 * the Limen custom properties on <html> so the map skin follows the design
 * system in both light and dark mode — rebuild + map.setStyle() on theme
 * flips. Layer IDs are identical across builds so setStyle diffs to
 * paint-only changes (no tile refetch/flash).
 *
 * Tiles: OpenMapTiles schema. OpenFreeMap (free and keyless) by default, or
 * the deployment's own tiles once /admin/locality has set them up: the server
 * says which in GET /api/server `tile_url`.
 */

import type { StyleSpecification } from "maplibre-gl"

const MAP_TOKENS = [
  "--color-surface-container-lowest",
  "--color-surface-container-low",
  "--color-surface-container",
  "--color-surface-container-high",
  "--color-surface-bright",
  "--color-primary-container",
  "--color-tertiary-container",
  "--color-outline",
  "--color-outline-variant",
  "--color-on-surface-variant",
] as const

export type MapTokens = Record<(typeof MAP_TOKENS)[number], string>

/** The custom-property names the style needs, for non-DOM resolvers. */
export const MAP_TOKEN_NAMES: readonly string[] = MAP_TOKENS

/**
 * Build the token map from any resolver. Platform-neutral on purpose: the
 * Flutter build resolves these from the generated token JSON at build time
 * (apps/flutter/tool/generate_map_style.mjs), where there is no DOM to read.
 */
export function mapTokensFrom(
  resolve: (name: string) => string | undefined
): MapTokens {
  return Object.fromEntries(
    MAP_TOKENS.map((name) => [name, (resolve(name) ?? "").trim()])
  ) as MapTokens
}

/** Browser adapter — reads the live Limen custom properties off `<html>`. */
export function readMapTokens(): MapTokens {
  const styles = getComputedStyle(document.documentElement)
  return mapTokensFrom((name) => styles.getPropertyValue(name))
}

/** Used until the server names its own tiles, and by builds with no server. */
export const DEFAULT_TILE_URL = "https://tiles.openfreemap.org/planet"
const OFM_GLYPHS = "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf"
const LABEL_FONT = ["Noto Sans Regular"]

const MINOR_ROADS = ["tertiary", "minor", "service", "street"]
const MAJOR_ROADS = ["motorway", "trunk", "primary", "secondary"]

export function buildMapStyle(
  t: MapTokens,
  isDark: boolean,
  tileUrl: string = DEFAULT_TILE_URL
): StyleSpecification {
  return {
    version: 8,
    glyphs: OFM_GLYPHS,
    sources: {
      ofm: {
        type: "vector",
        url: tileUrl,
        // Both credits are required for OpenMapTiles-schema tiles, whoever
        // hosts them. Set here, it replaces the TileJSON's own.
        attribution:
          '<a href="https://www.openmaptiles.org/" target="_blank" rel="noreferrer">© OpenMapTiles</a> © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
      },
    },
    layers: [
      {
        id: "background",
        type: "background",
        paint: { "background-color": t["--color-surface-container-low"] },
      },
      {
        id: "landuse",
        type: "fill",
        source: "ofm",
        "source-layer": "landuse",
        filter: [
          "in",
          ["get", "class"],
          ["literal", ["residential", "commercial", "industrial"]],
        ],
        paint: { "fill-color": t["--color-surface-container"] },
      },
      {
        id: "landcover",
        type: "fill",
        source: "ofm",
        "source-layer": "landcover",
        filter: ["in", ["get", "class"], ["literal", ["grass", "wood"]]],
        paint: {
          "fill-color": t["--color-tertiary-container"],
          "fill-opacity": isDark ? 0.22 : 0.35,
        },
      },
      {
        id: "park",
        type: "fill",
        source: "ofm",
        "source-layer": "park",
        paint: {
          "fill-color": t["--color-tertiary-container"],
          "fill-opacity": isDark ? 0.22 : 0.35,
        },
      },
      {
        id: "water",
        type: "fill",
        source: "ofm",
        "source-layer": "water",
        paint: {
          "fill-color": t["--color-primary-container"],
          "fill-opacity": isDark ? 0.55 : 1,
        },
      },
      {
        id: "waterway",
        type: "line",
        source: "ofm",
        "source-layer": "waterway",
        paint: {
          "line-color": t["--color-primary-container"],
          "line-opacity": isDark ? 0.55 : 1,
          "line-width": [
            "interpolate",
            ["exponential", 1.5],
            ["zoom"],
            10,
            0.5,
            18,
            4,
          ],
        },
      },
      {
        id: "boundary",
        type: "line",
        source: "ofm",
        "source-layer": "boundary",
        filter: ["<=", ["get", "admin_level"], 4],
        paint: {
          "line-color": t["--color-outline"],
          "line-dasharray": [2, 2],
          "line-opacity": 0.5,
          "line-width": 1,
        },
      },
      {
        id: "road-minor-casing",
        type: "line",
        source: "ofm",
        "source-layer": "transportation",
        minzoom: 12,
        filter: ["in", ["get", "class"], ["literal", MINOR_ROADS]],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": t["--color-outline-variant"],
          "line-width": [
            "interpolate",
            ["exponential", 1.5],
            ["zoom"],
            12,
            1.5,
            14,
            3,
            18,
            10,
          ],
        },
      },
      {
        id: "road-major-casing",
        type: "line",
        source: "ofm",
        "source-layer": "transportation",
        filter: ["in", ["get", "class"], ["literal", MAJOR_ROADS]],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": t["--color-outline-variant"],
          "line-width": [
            "interpolate",
            ["exponential", 1.5],
            ["zoom"],
            8,
            1.5,
            14,
            5,
            18,
            19,
          ],
        },
      },
      {
        id: "road-minor",
        type: "line",
        source: "ofm",
        "source-layer": "transportation",
        minzoom: 12,
        filter: ["in", ["get", "class"], ["literal", MINOR_ROADS]],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": t["--color-surface-container-lowest"],
          "line-width": [
            "interpolate",
            ["exponential", 1.5],
            ["zoom"],
            12,
            0.5,
            14,
            1.5,
            18,
            8,
          ],
        },
      },
      {
        id: "road-major",
        type: "line",
        source: "ofm",
        "source-layer": "transportation",
        filter: ["in", ["get", "class"], ["literal", MAJOR_ROADS]],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": t["--color-surface-bright"],
          "line-width": [
            "interpolate",
            ["exponential", 1.5],
            ["zoom"],
            8,
            1,
            14,
            3.5,
            18,
            16,
          ],
        },
      },
      {
        id: "building",
        type: "fill",
        source: "ofm",
        "source-layer": "building",
        minzoom: 13,
        paint: {
          "fill-color": t["--color-surface-container-high"],
          "fill-opacity": ["interpolate", ["linear"], ["zoom"], 13, 0, 16, 0.7],
        },
      },
      {
        id: "place-labels",
        type: "symbol",
        source: "ofm",
        "source-layer": "place",
        filter: [
          "in",
          ["get", "class"],
          ["literal", ["city", "town", "suburb", "neighbourhood"]],
        ],
        layout: {
          "text-field": ["coalesce", ["get", "name:latin"], ["get", "name"]],
          "text-font": LABEL_FONT,
          "text-size": ["interpolate", ["linear"], ["zoom"], 10, 11, 14, 14],
        },
        paint: {
          "text-color": t["--color-on-surface-variant"],
          "text-halo-color": t["--color-surface-container-low"],
          "text-halo-width": 1.2,
        },
      },
    ],
  }
}

export function buildListingLocationStyle(
  tokens: MapTokens,
  isDark: boolean,
  tileUrl?: string,
  streetLabels: { visible?: boolean; minZoom?: number } = {}
): StyleSpecification {
  const style = buildMapStyle(tokens, isDark, tileUrl)
  style.layers.push({
    id: "street-labels",
    type: "symbol",
    source: "ofm",
    "source-layer": "transportation_name",
    minzoom: streetLabels.minZoom ?? 13,
    filter: ["any", ["has", "name"], ["has", "name:latin"]],
    layout: {
      visibility: streetLabels.visible === false ? "none" : "visible",
      "symbol-placement": "line",
      "symbol-spacing": 180,
      "text-field": ["coalesce", ["get", "name"], ["get", "name:latin"]],
      "text-font": LABEL_FONT,
      "text-size": ["interpolate", ["linear"], ["zoom"], 13, 10, 16, 13],
      "text-padding": 2,
    },
    paint: {
      "text-color": tokens["--color-on-surface-variant"],
      "text-halo-color": tokens["--color-surface-container-lowest"],
      "text-halo-width": 1.25,
    },
  })
  return style
}
