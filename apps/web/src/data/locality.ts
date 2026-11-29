/**
 * Structure of the Locality page (/admin/locality). Copy lives in the i18n
 * dictionaries under `admin.locality.*`; this file holds what the page
 * offers and the commands it shows, which are code, not copy.
 *
 * Server contract: apps/api/server/{schemas,locality_api,tiles}.py.
 */

import type { Box } from "@/lib/tiles"

/** Half-widths a city's area can take, in km. 40 km is about the most one
 *  tile download covers at mid latitudes; the estimate shows the exact
 *  figure before anything is fetched. */
export const AREA_PRESETS_KM = [5, 10, 20, 30, 40] as const

/** How often the page asks how a running download is going. */
export const DOWNLOAD_POLL_MS = 1000

/** Error codes the tile endpoints return, each with its own message. */
export const DOWNLOAD_ERRORS = [
  "too_many_tiles",
  "too_large",
  "source_unreachable",
  "interrupted",
  "unexpected",
  "download_running",
] as const

export const UPLOAD_ERRORS = [
  "not_mbtiles",
  "not_vector_tiles",
  "not_openmaptiles",
  "empty_tileset",
  "too_large",
  "download_running",
] as const

/** What the upload picker offers; the server checks the file's contents. */
export const TILES_UPLOAD_ACCEPT = ".mbtiles"

/** Where the manual path gets the OpenStreetMap data for an area. Its form
 *  takes the corners by hand; it has no API and asks not to be automated. */
export const OSM_EXTRACT_URL = "https://extract.bbbike.org/"

/** Planetiler builds OpenMapTiles-schema tiles, the schema the map style
 *  draws; it is what OpenFreeMap itself runs. */
export const PLANETILER_URL = "https://github.com/onthegomap/planetiler"

const EXTRACT_FILE = "area.osm.pbf"
const OUTPUT_FILE = "tiles.mbtiles"

export const PLANETILER_COMMANDS = {
  brew: [
    "brew install planetiler",
    `planetiler --osm-path=${EXTRACT_FILE} --download --output=${OUTPUT_FILE}`,
  ].join("\n"),
  docker: [
    'docker run --rm -e JAVA_TOOL_OPTIONS="-Xmx2g" -v "$(pwd)":/data \\',
    "  ghcr.io/onthegomap/planetiler:latest \\",
    `  --osm-path=/data/${EXTRACT_FILE} --download --output=/data/${OUTPUT_FILE}`,
  ].join("\n"),
} as const

export const MANUAL_FILES = { extract: EXTRACT_FILE, output: OUTPUT_FILE }

/** The corners to type into the extract form, as it labels them. */
export function extractCorners(box: Box) {
  const [[west, south], [east, north]] = box
  return { west, south, east, north }
}

/** A URL-safe id for a city name: "São Paulo" → "sao-paulo". */
export function slugify(name: string, taken: string[]): string {
  const base =
    name
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 36)
      .replace(/-+$/g, "") || "city"
  let slug = base
  for (let n = 2; taken.includes(slug); n++) slug = `${base}-${n}`
  return slug
}
