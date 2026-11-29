/**
 * Fetch wrapper for the Django admin API (proxied at /api by Vite).
 * Session-cookie auth; every non-GET carries the X-CSRFToken header read
 * from Django's csrftoken cookie (seeded via GET /api/auth/csrf).
 * A FormData body is sent as multipart (file uploads); anything else as JSON.
 * Contract: apps/api/accounts/schemas.py.
 */

export class ApiError extends Error {
  status: number
  detail: string

  constructor(status: number, body: { detail?: string }) {
    const detail = body.detail ?? "unknown_error"
    super(`API ${status}: ${detail}`)
    this.status = status
    this.detail = detail
  }
}

function getCookie(name: string): string | undefined {
  return document.cookie
    .split("; ")
    .find((part) => part.startsWith(`${name}=`))
    ?.split("=")[1]
}

export async function api<T>(
  path: string,
  init?: { method?: string; body?: unknown }
): Promise<T> {
  const method = init?.method ?? "GET"
  const body = init?.body
  // The browser sets a multipart Content-Type, boundary included, for FormData.
  const isForm = body instanceof FormData
  const res = await fetch(`/api${path}`, {
    method,
    credentials: "same-origin",
    headers: {
      ...(body !== undefined && !isForm
        ? { "Content-Type": "application/json" }
        : {}),
      ...(method !== "GET"
        ? { "X-CSRFToken": getCookie("csrftoken") ?? "" }
        : {}),
    },
    body: isForm ? body : body !== undefined ? JSON.stringify(body) : undefined,
  })
  if (!res.ok) {
    throw new ApiError(res.status, await res.json().catch(() => ({})))
  }
  return res.status === 204 ? (undefined as T) : res.json()
}

// ---- contract types (mirror apps/api/accounts/schemas.py) ------------------

export interface AdminUser {
  id: number
  username: string
  email: string
  name: string
  is_superuser: boolean
  totp_enabled: boolean
  date_joined: string
}

export type LoginStatus = "mfa_required" | "mfa_setup_required"

export interface TotpSetup {
  secret: string
  otpauth_uri: string
  qr_svg: string
}

export interface InviteCreated {
  id: string
  email: string
  token: string
  url: string
  expires_at: string
}

export type InviteStatus = "pending" | "used" | "expired" | "revoked"

export interface Invite {
  id: string
  email: string
  status: InviteStatus
  created_at: string
  expires_at: string
  used_by_email: string | null
}

// ---- server identity (contract: apps/api/server/schemas.py) ---------------
// GET /api/server — public and cookie-free. Only the fields the web client
// reads are listed; the Flutter client is generated from the full schema.

export interface ServerCity {
  slug: string
  name: string
  country_code: string
  center_lng: number
  center_lat: number
  zoom: number
  bounds_km: number
}

export interface PublicBranding {
  /** A path on this server, versioned by content. Null when the operator has
   *  uploaded no logo, which is when the name stands in for one. */
  logo_url: string | null
  favicon_url: string | null
  /** The tonal palettes this deployment generated from its key colours, as
   *  {family: {tone: "#rrggbb"}}. Empty, or absent on a server predating it,
   *  means the design system's own palette. Untyped on purpose — which
   *  families and tones exist is the design system's to say, and
   *  `parsePalette` is what turns this into something safe to apply. */
  palette?: Record<string, Record<string, string>> | null
}

export interface ServerInfo {
  software: string
  api_version: number
  name: string
  description: string
  cities: ServerCity[]
  default_city: string
  /** TileJSON the map loads: this server's own once it has tiles. */
  tile_url: string
  /** Optional in the contract: a server predating the branding fields sends
   *  nothing, and the client falls back to its built-in mark. */
  branding?: PublicBranding | null
}

// ---- layouts (contract: apps/api/layouts/schemas.py) -----------------------
// Block ids and option domains are validated server-side against
// apps/api/layouts/blocks.py — the authoritative catalog. The web binding
// (labels, icons, render) lives in src/data/page-blocks.tsx.

export interface LayoutBlock {
  id: string
  visible: boolean
  options: Record<string, string | number | boolean>
  /** Container blocks hold other blocks; empty for every leaf. The server
   *  enforces that only containers are non-empty, and that a container never
   *  holds another container. */
  children?: LayoutBlock[]
}

export interface PublishedLayout {
  page_type: string
  blocks: LayoutBlock[]
  published_at: string | null
}

export interface LayoutDraft {
  page_type: string
  /** The draft the builder edits. */
  blocks: LayoutBlock[]
  /** What is live — diff against `blocks` for dirty state. */
  published_blocks: LayoutBlock[]
  published_at: string | null
  updated_at: string
}

// ---- branding (contract: apps/api/server/schemas.py) -----------------------
// Blank strings mean "use the default": `defaults` for name and description,
// the design system's own palette for colours.

export type BrandAssetKind = "logo" | "favicon"

export interface BrandAsset {
  /** A path on this server, versioned by content. */
  url: string
  content_type: string
}

export interface Branding {
  name: string
  description: string
  primary_color: string
  secondary_color: string
  neutral_color: string
  /** The ramps the key colours were last regenerated into. Derived from the
   *  three colours above, not independent of them: the panel's Regenerate
   *  Palettes button is what fills it. */
  palette: Record<string, Record<string, string>>
  logo: BrandAsset | null
  favicon: BrandAsset | null
  defaults: { name: string; description: string }
  updated_at: string | null
}

export type BrandingInput = Pick<
  Branding,
  | "name"
  | "description"
  | "primary_color"
  | "secondary_color"
  | "neutral_color"
  | "palette"
>

// ---- locality (contract: apps/api/server/schemas.py) -----------------------

export type CityInput = ServerCity

export interface Tileset {
  /** "download" when this server fetched it, "file" when an operator
   *  uploaded or copied it in. */
  origin: "download" | "file"
  tilejson_url: string
  size_bytes: number
  tile_count: number
  minzoom: number
  maxzoom: number
  bounds: [number, number, number, number] | null
  attribution: string
  updated_at: string
}

export type TileDownloadStatus = "running" | "done" | "failed" | "interrupted"

export interface TileDownload {
  id: number
  status: TileDownloadStatus
  tiles_total: number
  tiles_done: number
  bytes_done: number
  /** too_many_tiles | too_large | source_unreachable | interrupted |
   *  unexpected, or "" */
  error: string
  started_at: string
  finished_at: string | null
}

export interface TileLimits {
  max_tiles: number
  max_bytes: number
  max_zoom: number
  max_upload_bytes: number
}

export interface Locality {
  cities: ServerCity[]
  default_city: string
  /** "panel" once saved in /admin/locality, "file" while the server's
   *  cities file supplies them. */
  source: "panel" | "file"
  tiles: Tileset | null
  download: TileDownload | null
  limits: TileLimits
  remote_tile_url: string
  /** Where the tiles file lives on the server, for copying one in by hand. */
  tiles_file: string
}

export interface GeocodeResult {
  name: string
  label: string
  country_code: string
  center_lng: number
  center_lat: number
  bounds_km: number
}

// ---- listings (contract: apps/api/listings/schemas.py) ---------------------

export type ListingMode = "pesos" | "trueque" | "both"
export type ListingAvailability = "now" | "today" | "week"

export interface PublishedListingImage {
  id: number
  url: string
  width: number
  height: number
}

export interface PublishedListing {
  id: number
  title: string
  category: string
  tags: string[]
  mode: ListingMode
  /** A decimal string such as "1800.00"; null for barter only. */
  price: string | null
  description: string
  availability: ListingAvailability
  pickup: string
  city: string
  lng: number | null
  lat: number | null
  author: string
  images: PublishedListingImage[]
  created_at: string
}

/** What the publication page collects; sent as multipart form fields beside
 *  the photo files (POST /api/listings). */
export interface ListingInput {
  title: string
  category: string
  tags: string[]
  mode: ListingMode
  price: string
  description: string
  availability: ListingAvailability
  pickup: string
  city: string
}

export function publishListing(
  input: ListingInput,
  photos: Blob[]
): Promise<PublishedListing> {
  const body = new FormData()
  body.set("title", input.title)
  body.set("category", input.category)
  for (const tag of input.tags) body.append("tags", tag)
  body.set("mode", input.mode)
  body.set("price", input.price)
  body.set("description", input.description)
  body.set("availability", input.availability)
  body.set("pickup", input.pickup)
  body.set("city", input.city)
  photos.forEach((photo, index) =>
    body.append("photos", photo, `photo-${index + 1}.jpg`)
  )
  return api<PublishedListing>("/listings", { method: "POST", body })
}
