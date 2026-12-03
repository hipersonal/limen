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

export type LoginResult =
  | { status: "mfa_required" | "mfa_setup_required" }
  | { status: "authenticated"; user: AdminUser }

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

export interface MemberInvitePage {
  items: Invite[]
  used_in_window: number
  limit: number
}

export interface MobileTokenSummary {
  id: number
  created_at: string
  expires_at: string
  last_used_at: string | null
  is_current: boolean | null
}

export function getMyMobileTokens() {
  return api<{ items: MobileTokenSummary[] }>("/auth/me/tokens")
}

export function revokeMyMobileToken(id: number) {
  return api<void>(`/auth/me/tokens/${id}`, { method: "DELETE" })
}

export function getMyInvites() {
  return api<MemberInvitePage>("/auth/me/invites")
}

export function createMyInvite(email = "") {
  return api<InviteCreated>("/auth/me/invites", {
    method: "POST",
    body: { email },
  })
}

export function revokeMyInvite(id: string) {
  return api<void>(`/auth/me/invites/${id}`, { method: "DELETE" })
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

export type ExchangeMode = "pesos" | "trueque" | "both"
export type ListingMode = ExchangeMode
export type ListingAvailability = "now" | "today" | "week"
export type ListingKind = "goods" | "services"
export type ListingFulfillmentMode = "one_time" | "ongoing"
export type ListingTransactionState = "available" | "reserved" | "sold"

export interface PublishedListingImage {
  id: number
  url: string
  width: number
  height: number
}

export interface PublishedListing {
  id: number
  title: string
  kind: ListingKind
  category: string
  categories: string[]
  tags: string[]
  mode: ListingMode
  /** A decimal string such as "1800.00"; null for barter only. */
  price: string | null
  description: string
  availability: ListingAvailability
  fulfillment_mode: ListingFulfillmentMode
  transaction_state: ListingTransactionState
  pickup: string
  service_details: string
  city: string
  lng: number | null
  lat: number | null
  location_radius_m: number | null
  author: string
  author_id: number
  is_published: boolean
  owner_paused: boolean
  images: PublishedListingImage[]
  created_at: string
}

export type ListingSearchSort =
  "newest" | "oldest" | "price_asc" | "price_desc" | "nearest"

export interface ListingSearchParams {
  city?: string
  category?: string
  kind?: ListingKind
  query?: string
  mode?: ListingMode
  lat?: number
  lng?: number
  radiusKm?: number
  sort?: ListingSearchSort
  limit?: number
  offset?: number
}

export interface ListingSearchPage {
  items: PublishedListing[]
  total: number
  limit: number
  offset: number
  next_offset: number | null
}

export interface FavoriteSearchParams {
  query?: string
  sort?: Exclude<ListingSearchSort, "nearest">
  limit?: number
  offset?: number
}

export interface ListingDensityPoint {
  lng: number
  lat: number
  count: number
}

export interface ListingCategory {
  slug: string
  name_es: string
  name_en: string
  icon: string
  position: number
  is_active: boolean
  listing_count: number
  tags: string[]
}

export type ListingCategoryInput = Omit<
  ListingCategory,
  "listing_count" | "tags"
>

export function getListingCategories() {
  return api<ListingCategory[]>("/market/categories")
}

export function getAdminListingCategories() {
  return api<ListingCategory[]>("/market/categories/admin")
}

export function saveListingCategories(categories: ListingCategoryInput[]) {
  return api<ListingCategory[]>("/market/categories/admin", {
    method: "PUT",
    body: { categories },
  })
}

export async function searchPublishedListingPage(params: ListingSearchParams) {
  const query = new URLSearchParams()
  if (params.city) query.set("city", params.city)
  if (params.category) query.set("category", params.category)
  if (params.kind) query.set("kind", params.kind)
  if (params.query) query.set("query", params.query)
  if (params.mode) query.set("mode", params.mode)
  if (params.lat !== undefined) query.set("lat", String(params.lat))
  if (params.lng !== undefined) query.set("lng", String(params.lng))
  if (params.radiusKm !== undefined)
    query.set("radius_km", String(params.radiusKm))
  if (params.sort) query.set("sort", params.sort)
  if (params.limit !== undefined) query.set("limit", String(params.limit))
  if (params.offset !== undefined) query.set("offset", String(params.offset))
  return api<ListingSearchPage>(`/market/listings?${query}`)
}

export async function searchFavoriteListingPage(params: FavoriteSearchParams) {
  const query = new URLSearchParams()
  if (params.query) query.set("query", params.query)
  if (params.sort) query.set("sort", params.sort)
  if (params.limit !== undefined) query.set("limit", String(params.limit))
  if (params.offset !== undefined) query.set("offset", String(params.offset))
  return api<ListingSearchPage>(`/market/favorites/page?${query}`)
}

export async function getListingDensity(
  params: Pick<ListingSearchParams, "city" | "category" | "query">
) {
  const query = new URLSearchParams()
  if (params.city) query.set("city", params.city)
  if (params.category) query.set("category", params.category)
  if (params.query) query.set("query", params.query)
  const result = await api<{ items: ListingDensityPoint[] }>(
    `/market/listing-density?${query}`
  )
  return result.items
}

export async function listPublishedListings(city: string, category: string) {
  const pageSize = 50
  const listings = new Map<number, PublishedListing>()
  for (let offset = 0; ; offset += pageSize) {
    const query = new URLSearchParams({
      city,
      category,
      limit: String(pageSize),
      offset: String(offset),
    })
    const page = await api<PublishedListing[]>(`/listings?${query}`)
    for (const item of page) listings.set(item.id, item)
    if (page.length < pageSize) return [...listings.values()]
  }
}

export function getPublishedListing(id: string) {
  return api<PublishedListing>(`/listings/${id}`)
}

export interface ListingCoordinates {
  lng: number
  lat: number
}

export function updateListingLocation(
  id: number,
  city: string,
  point: ListingCoordinates | null
) {
  return api<PublishedListing>(`/listings/${id}/location`, {
    method: "PATCH",
    body: { city, lng: point?.lng ?? null, lat: point?.lat ?? null },
  })
}

/** What the publication page collects; sent as multipart form fields beside
 *  the photo files (POST /api/listings). */
export interface ListingInput {
  title: string
  kind: ListingKind
  fulfillment_mode: ListingFulfillmentMode
  category: string
  categories: string[]
  tags: string[]
  mode: ListingMode
  price: string
  description: string
  availability: ListingAvailability
  pickup: string
  service_details: string
  city: string
  point?: ListingCoordinates | null
}

function listingForm(input: ListingInput, photos: Blob[]) {
  const body = new FormData()
  body.set("title", input.title)
  body.set("kind", input.kind)
  body.set("fulfillment_mode", input.fulfillment_mode)
  body.set("category", input.category)
  for (const category of input.categories) body.append("categories", category)
  for (const tag of input.tags) body.append("tags", tag)
  body.set("mode", input.mode)
  body.set("price", input.price)
  body.set("description", input.description)
  body.set("availability", input.availability)
  body.set("pickup", input.pickup)
  body.set("service_details", input.service_details)
  body.set("city", input.city)
  if (input.point) {
    body.set("lng", String(input.point.lng))
    body.set("lat", String(input.point.lat))
  }
  photos.forEach((photo, index) =>
    body.append("photos", photo, `photo-${index + 1}.jpg`)
  )
  return body
}

export function publishListing(input: ListingInput, photos: Blob[]) {
  return api<PublishedListing>("/listings", {
    method: "POST",
    body: listingForm(input, photos),
  })
}

export function getMyListings(offset: number) {
  return api<PublishedListing[]>(`/market/my-listings?offset=${offset}`)
}

export function getMyTransactionPage(offset = 0, limit = 20) {
  return api<MemberTransactionPage>(
    `/market/my-transactions/page?offset=${offset}&limit=${limit}`
  )
}

export function setListingPaused(id: number, paused: boolean) {
  return api<PublishedListing>(`/listings/${id}/availability`, {
    method: "PATCH",
    body: { paused },
  })
}

export function getOwnedListing(id: string) {
  return api<PublishedListing>(`/listings/${id}/edit`)
}

export function editListing(
  id: number,
  input: ListingInput,
  photos: Blob[],
  order: number[]
) {
  const body = listingForm(input, photos)
  body.set("photo_order", JSON.stringify(order))
  return api<PublishedListing>(`/listings/${id}/edit`, { method: "POST", body })
}

export interface DashboardMetrics {
  users: number
  listings: number
  services: number
  invitations: number
  recent_listings: { id: number; title: string; created_at: string }[]
}

export function getDashboardMetrics() {
  return api<DashboardMetrics>("/dashboard")
}

export interface SellerProfile {
  id: number
  name: string
  listings: PublishedListing[]
}

export interface SellerListingPage {
  items: PublishedListing[]
  total: number
  limit: number
  offset: number
  next_offset: number | null
}

export interface ListingMessage {
  id: number
  listing_id: number | null
  listing_owner_id: number | null
  listing_mode: ListingMode | null
  listing_title: string
  sender_id: number
  sender: string
  recipient: string
  body: string
  created_at: string
  read_at: string | null
}

export interface MessageConversation {
  participant_id: number
  participant: string
  last_message: ListingMessage | null
  last_activity_at: string
  last_activity_kind: "listing" | "barter" | "transaction" | "opportunity"
  last_activity_body: string
  last_activity_listing_title: string
  last_activity_need_id: number | null
  last_activity_need_title: string
  unread_count: number
}

export interface MessageConversationListPage {
  items: MessageConversation[]
  has_more: boolean
  next_offset: number | null
}

export interface MessageConversationPage {
  items: ListingMessage[]
  has_more: boolean
  next_before_id: number | null
}

export interface OpportunityMessagePage {
  items: OpportunityMessage[]
  has_more: boolean
  next_before_id: number | null
}

export interface ListingTransactionEvent {
  id: number
  actor_id: number | null
  actor: string
  action:
    | "seller_reported"
    | "buyer_confirmed"
    | "buyer_not_completed"
    | "seller_cancelled"
  created_at: string
  read_at: string | null
}

export interface ListingTransaction {
  id: number
  listing_id: number | null
  listing_title: string
  fulfillment_mode: ListingFulfillmentMode
  seller_id: number
  seller: string
  buyer_id: number
  buyer: string
  status: "pending" | "completed" | "not_completed" | "cancelled"
  seller_confirmed: boolean
  buyer_confirmed: boolean
  events: ListingTransactionEvent[]
  created_at: string
  updated_at: string
}

export interface ListingTransactionPage {
  items: ListingTransaction[]
  offset: number
  limit: number
  next_offset: number | null
}

export interface MemberTransactionSummary {
  id: number
  kind: "sale" | "barter"
  title: string
  listing_id: number | null
  participant_id: number
  participant: string
  role: "seller" | "buyer" | "requester" | "owner"
  status: string
  fulfillment_mode: ListingFulfillmentMode | null
  created_at: string
  updated_at: string
}

export interface MemberTransactionPage {
  items: MemberTransactionSummary[]
  offset: number
  limit: number
  next_offset: number | null
}

export interface UnreadMessageCount {
  messages: number
}

export const UNREAD_MESSAGES_CHANGED_EVENT = "merkado:unread-messages-changed"

export function getUnreadMessageCount() {
  return api<UnreadMessageCount>("/market/unread-count")
}

export function getSeller(slug: string, includeListings = true) {
  const query = includeListings ? "" : "?include_listings=false"
  return api<SellerProfile>(
    `/market/sellers/${encodeURIComponent(slug)}${query}`
  )
}

export function getSellerListingPage(slug: string, offset = 0, limit = 24) {
  const query = new URLSearchParams({
    offset: String(offset),
    limit: String(limit),
  })
  return api<SellerListingPage>(
    `/market/sellers/${encodeURIComponent(slug)}/listings?${query}`
  )
}

export function getFavorites() {
  return api<PublishedListing[]>("/market/favorites")
}

export function getFavorite(id: number) {
  return api<{ saved: boolean }>(`/market/favorites/${id}`)
}

export function setFavorite(id: number, saved: boolean) {
  return api<{ saved: boolean }>(`/market/favorites/${id}`, {
    method: saved ? "PUT" : "DELETE",
  })
}

export interface MemberBlockState {
  blocked: boolean
}
export interface MemberBlock {
  id: number
  blocked_id: number
  blocked_name: string
  created_at: string
}
export interface MemberBlockPage {
  items: MemberBlock[]
  offset: number
  limit: number
  next_offset: number | null
}

export function getMemberBlockState(memberId: number) {
  return api<MemberBlockState>(`/market/blocks/${memberId}`)
}

export function setMemberBlocked(memberId: number, blocked: boolean) {
  return api<MemberBlockState>(`/market/blocks/${memberId}`, {
    method: blocked ? "PUT" : "DELETE",
  })
}

export function getMemberBlocks(offset = 0, limit = 50) {
  return api<MemberBlockPage>(`/market/blocks?offset=${offset}&limit=${limit}`)
}

export function getMessages() {
  return api<ListingMessage[]>("/market/messages")
}

export function getMessageConversations() {
  return api<MessageConversation[]>("/market/messages/conversations")
}

export function getMessageConversationListPage(offset = 0, limit = 50) {
  return api<MessageConversationListPage>(
    `/market/messages/conversation-list?offset=${offset}&limit=${limit}`
  )
}

export function getMessageConversation(
  participantId: number,
  beforeId?: number
) {
  const params = new URLSearchParams()
  if (beforeId !== undefined) params.set("before_id", String(beforeId))
  const suffix = params.size ? `?${params}` : ""
  return api<MessageConversationPage>(
    `/market/messages/conversations/${participantId}${suffix}`
  )
}

export async function getListingTransactions(participantId: number) {
  const pageSize = 50
  const rows: ListingTransaction[] = []
  let offset = 0
  while (true) {
    const page = await api<ListingTransactionPage>(
      `/market/listing-transactions/conversations/${participantId}?offset=${offset}&limit=${pageSize}`
    )
    rows.push(...page.items)
    if (page.next_offset === null) return rows
    offset = page.next_offset
  }
}

export function reportListingTransaction(listingId: number, buyerId: number) {
  return api<ListingTransaction>(
    `/market/listing-transactions/listings/${listingId}`,
    { method: "POST", body: { buyer_id: buyerId } }
  )
}

export function actOnListingTransaction(
  transactionId: number,
  action: "confirm" | "not_completed" | "cancel"
) {
  return api<ListingTransaction>(
    `/market/listing-transactions/${transactionId}/actions`,
    { method: "POST", body: { action } }
  )
}

export function markListingTransactionEventRead(eventId: number) {
  return api<{ read: boolean }>(
    `/market/listing-transactions/events/${eventId}/read`,
    { method: "PUT" }
  )
}

export function getOpportunityMessageConversation(
  participantId: number,
  beforeId?: number
) {
  const params = new URLSearchParams()
  if (beforeId !== undefined) params.set("before_id", String(beforeId))
  const suffix = params.size ? `?${params}` : ""
  return api<OpportunityMessagePage>(
    `/market/messages/conversations/${participantId}/opportunity-messages${suffix}`
  )
}

export function markListingMessageRead(id: number) {
  return api<{ read: boolean }>(`/market/messages/${id}/read`, {
    method: "PUT",
  })
}

export function sendListingMessage(id: number, body: string, replyTo?: number) {
  return api<ListingMessage>(`/market/messages/${id}`, {
    method: "POST",
    body: { body, reply_to: replyTo },
  })
}

export function sendGeneralMessage(participantId: number, body: string) {
  return api<ListingMessage>(
    `/market/messages/conversations/${participantId}`,
    { method: "POST", body: { body } }
  )
}

export function reportMessage(
  target: MessageReport["target_type"],
  id: number,
  reason: ListingReport["reason"],
  details = ""
) {
  const path =
    target === "listing"
      ? `messages/${id}`
      : target === "barter"
        ? `barters/messages/${id}`
        : `opportunity-messages/${id}`
  return api<MessageReport>(`/market/${path}/reports`, {
    method: "POST",
    body: { reason, details },
  })
}

export interface MessageReport {
  id: number
  target_type: "listing" | "barter" | "opportunity"
  message_id: number
  message_body: string
  sender_name: string
  recipient_name: string
  reporter: string
  reason: ListingReport["reason"]
  details: string
  status: ListingReport["status"]
  reviewer: string | null
  created_at: string
  reviewed_at: string | null
  message_hidden_by_report: boolean
  reviews: {
    id: number
    reviewer: string
    action: "hide" | "dismiss" | "restore"
    created_at: string
  }[]
}

export interface MessageReportPage {
  items: MessageReport[]
  offset: number
  limit: number
  next_offset: number | null
}

export function getAdminMessageReports(
  status = "open",
  offset = 0,
  limit = 50
) {
  return api<MessageReportPage>(
    `/market/message-reports/admin?status=${encodeURIComponent(status)}&offset=${offset}&limit=${limit}`
  )
}

export function reviewMessageReport(
  id: number,
  action: "hide" | "dismiss" | "restore"
) {
  return api<MessageReport>(`/market/message-reports/${id}/admin`, {
    method: "POST",
    body: { action },
  })
}

export interface BarterOffer {
  id: number
  proposed_by_id: number
  proposed_by: string
  offered_listing_id: number | null
  offered_title: string
  status: "pending" | "accepted" | "rejected" | "superseded"
  created_at: string
}

export interface BarterEvent {
  id: number
  actor_id: number | null
  actor: string
  action:
    | "offer_created"
    | "counteroffer"
    | "accepted"
    | "rejected"
    | "cancelled"
    | "completion_confirmed"
  from_status: string
  to_status: string
  offer_id: number | null
  created_at: string
  read_at: string | null
}

export interface BarterMessage {
  id: number
  sender_id: number
  sender: string
  body: string
  created_at: string
  read_at: string | null
}

export interface BarterTransaction {
  id: number
  target_listing_id: number | null
  target_title: string
  requester_id: number
  requester: string
  listing_owner_id: number
  listing_owner: string
  status: "pending" | "accepted" | "rejected" | "cancelled" | "completed"
  requester_confirmed: boolean
  owner_confirmed: boolean
  offers: BarterOffer[]
  events: BarterEvent[]
  messages: BarterMessage[]
  created_at: string
  updated_at: string
}

export interface BarterTransactionPage {
  items: BarterTransaction[]
  offset: number
  limit: number
  next_offset: number | null
}

export interface BarterListingOption {
  id: number
  title: string
}

export async function getBarterListingOptions() {
  const pageSize = 50
  const listings: BarterListingOption[] = []
  for (let offset = 0; ; offset += pageSize) {
    const page = await api<BarterListingOption[]>(
      `/market/barter-listings?offset=${offset}`
    )
    listings.push(...page)
    if (page.length < pageSize) return listings
  }
}

export async function getBarterTransactions(participantId?: number) {
  const pageSize = 50
  const exchanges: BarterTransaction[] = []
  let offset = 0
  while (true) {
    const page = await getBarterTransactionPage({
      participantId,
      offset,
      limit: pageSize,
    })
    exchanges.push(...page.items)
    if (page.next_offset === null) return exchanges
    offset = page.next_offset
  }
}

export function getBarterTransactionPage(
  params: {
    participantId?: number
    offset?: number
    limit?: number
  } = {}
) {
  const query = new URLSearchParams()
  if (params.participantId !== undefined)
    query.set("participant_id", String(params.participantId))
  if (params.offset !== undefined) query.set("offset", String(params.offset))
  if (params.limit !== undefined) query.set("limit", String(params.limit))
  return api<BarterTransactionPage>(`/market/barters/page?${query}`)
}

export function markBarterMessageRead(id: number) {
  return api<{ read: boolean }>(`/market/barters/messages/${id}/read`, {
    method: "PUT",
  })
}

export function markBarterEventRead(id: number) {
  return api<{ read: boolean }>(`/market/barters/events/${id}/read`, {
    method: "PUT",
  })
}

export function createBarter(targetId: number, offeredListingId: number) {
  return api<BarterTransaction>(`/market/barters/${targetId}`, {
    method: "POST",
    body: { offered_listing_id: offeredListingId },
  })
}

export function counterBarter(exchangeId: number, offeredListingId: number) {
  return api<BarterTransaction>(`/market/barters/${exchangeId}/offers`, {
    method: "POST",
    body: { offered_listing_id: offeredListingId },
  })
}

export function actOnBarter(
  exchangeId: number,
  action: "accept" | "reject" | "cancel" | "confirm"
) {
  return api<BarterTransaction>(
    `/market/barters/${exchangeId}/actions/${action}`,
    {
      method: "POST",
    }
  )
}

export function sendBarterMessage(exchangeId: number, body: string) {
  return api<BarterMessage>(`/market/barters/${exchangeId}/messages`, {
    method: "POST",
    body: { body },
  })
}

export interface ListingReport {
  id: number
  listing_id: number
  listing_title: string
  listing_owner_name: string
  reporter_id: number
  reporter: string
  reason: "spam" | "misleading" | "prohibited" | "privacy" | "other"
  details: string
  status: "open" | "dismissed" | "actioned" | "restored"
  reviewer: string | null
  listing_hidden_by_report: boolean
  created_at: string
  reviewed_at: string | null
  reviews: {
    id: number
    reviewer_id: number | null
    reviewer: string
    action: "hide" | "dismiss" | "restore"
    created_at: string
  }[]
}

export interface ListingReportPage {
  items: ListingReport[]
  offset: number
  limit: number
  next_offset: number | null
}

export interface MemberListingReport {
  id: number
  target_type: "listing" | "message"
  message_type: MessageReport["target_type"] | null
  message_id: number | null
  listing_id: number | null
  listing_title: string
  reason: ListingReport["reason"]
  details: string
  status: ListingReport["status"]
  created_at: string
  reviewed_at: string | null
}

export interface MemberListingReportPage {
  items: MemberListingReport[]
  offset: number
  limit: number
  next_offset: number | null
}

export function reportListing(
  id: number,
  reason: ListingReport["reason"],
  details: string
) {
  return api<ListingReport>(`/market/listings/${id}/reports`, {
    method: "POST",
    body: { reason, details },
  })
}

export function getMyListingReports(offset = 0, limit = 25) {
  return api<MemberListingReportPage>(
    `/market/my-reports?offset=${offset}&limit=${limit}`
  )
}

export function getAdminListingReports(
  status = "open",
  offset = 0,
  limit = 50
) {
  return api<ListingReportPage>(
    `/market/reports/admin?status=${encodeURIComponent(status)}&offset=${offset}&limit=${limit}`
  )
}

export function reviewListingReport(
  id: number,
  action: "hide" | "dismiss" | "restore"
) {
  return api<ListingReport>(`/market/reports/${id}/admin`, {
    method: "POST",
    body: { action },
  })
}

export interface MarketNeed {
  id: number
  title: string
  description: string
  kind: "goods" | "services"
  mode: ExchangeMode
  category: string
  tags: string[]
  city: string
  lng: number | null
  lat: number | null
  location_radius_m: number | null
  radius_km: number
  status: "open" | "closed" | "expired"
  expires_at: string
  created_at: string
  owner_id: number
  owner: string
}

export type MarketNeedInput = Pick<
  MarketNeed,
  | "title"
  | "description"
  | "kind"
  | "mode"
  | "category"
  | "tags"
  | "city"
  | "lng"
  | "lat"
  | "radius_km"
> & { expires_in_days: number }

export interface MemberOpportunityPage<T> {
  items: T[]
  offset: number
  limit: number
  next_offset: number | null
}

export interface MemberCapacity extends Omit<
  MarketNeed,
  "status" | "expires_at" | "owner_id" | "owner" | "location_radius_m"
> {
  is_active: boolean
}

export type MemberCapacityInput = Pick<
  MemberCapacity,
  | "title"
  | "description"
  | "kind"
  | "mode"
  | "category"
  | "tags"
  | "city"
  | "lng"
  | "lat"
  | "radius_km"
  | "is_active"
>

export interface OpportunityNotice {
  id: number
  source_type: "need" | "listing"
  need_id: number | null
  listing_id: number | null
  title: string
  description: string
  kind: "goods" | "services"
  mode: ExchangeMode
  category: string
  tags: string[]
  city: string
  lng: number | null
  lat: number | null
  location_radius_m: number | null
  radius_km: number | null
  owner_id: number
  owner: string
  is_community_offer: boolean
  created_at: string
  read_at: string | null
}

interface OfferNotice extends Omit<
  OpportunityNotice,
  "source_type" | "need_id" | "radius_km"
> {
  listing_id: number
}

export interface MarketInterest {
  id: number
  kind: "goods" | "services"
  mode: ExchangeMode
  category: string
  tags: string[]
  city: string
  lng: number | null
  lat: number | null
  radius_km: number
  is_active: boolean
  created_at: string
}

export interface CommunityPushOffer {
  id: number
  title: string
  description: string
  kind: ListingKind
  mode: ExchangeMode
  price: string | null
  category: string
  tags: string[]
  city: string
  lng: number | null
  lat: number | null
  location_radius_m: number | null
  owner_id: number
  owner: string
  listing_id: number | null
  created_at: string
  read_at: string | null
}

export type CommunityPushInput = Pick<
  CommunityPushOffer,
  "title" | "description" | "kind" | "mode" | "price" | "category" | "tags" | "city" | "lng" | "lat"
> & { listing_id?: number | null }

export function sendCommunityPush(body: CommunityPushInput) {
  return api<{ accepted: boolean }>("/market/push", { method: "POST", body })
}

export function getReceivedCommunityPushes(offset = 0, limit = 50) {
  return api<CommunityPushOffer[]>(
    `/market/push/received?offset=${offset}&limit=${limit}`
  )
}

export function ignoreCommunityPush(id: number) {
  return api<{ read: boolean }>(`/market/push/${id}/ignore`, { method: "POST" })
}

export function respondToCommunityPush(id: number, body: string) {
  return api<{ accepted: boolean; message_id: number }>(
    `/market/push/${id}/respond`, { method: "POST", body: { body } }
  )
}

export type MarketInterestInput = Pick<
  MarketInterest,
  | "kind"
  | "mode"
  | "category"
  | "tags"
  | "city"
  | "lng"
  | "lat"
  | "radius_km"
  | "is_active"
>

export interface OpportunityMessage {
  id: number
  need_id: number
  need_title: string
  sender_id: number
  recipient_id: number
  sender: string
  recipient: string
  body: string
  read_at: string | null
  created_at: string
}

export interface OpportunityPreference {
  receive_listing_matches: boolean
  receive_offers: boolean
  receive_community_offers: boolean
  community_offer_radius_km: number
}

export function getMyInterests() {
  return api<MarketInterest[]>("/market/interests")
}

export function getMyInterestsPage(
  params: { offset?: number; limit?: number } = {}
) {
  const query = new URLSearchParams()
  if (params.offset !== undefined) query.set("offset", String(params.offset))
  if (params.limit !== undefined) query.set("limit", String(params.limit))
  return api<MemberOpportunityPage<MarketInterest>>(
    `/market/interests/page?${query}`
  )
}

export function createMarketInterest(body: MarketInterestInput) {
  return api<MarketInterest>("/market/interests", { method: "POST", body })
}

export function setMarketInterestActive(id: number, isActive: boolean) {
  return api<MarketInterest>(`/market/interests/${id}/active`, {
    method: "PATCH",
    body: { is_active: isActive },
  })
}

export function deleteMarketInterest(id: number) {
  return api<void>(`/market/interests/${id}`, { method: "DELETE" })
}

export function getMyNeeds() {
  return api<MarketNeed[]>("/market/needs")
}

export function getMyNeedsPage(
  params: { offset?: number; limit?: number } = {}
) {
  const query = new URLSearchParams()
  if (params.offset !== undefined) query.set("offset", String(params.offset))
  if (params.limit !== undefined) query.set("limit", String(params.limit))
  return api<MemberOpportunityPage<MarketNeed>>(`/market/needs/page?${query}`)
}

export function createMarketNeed(body: MarketNeedInput) {
  return api<MarketNeed>("/market/needs", { method: "POST", body })
}

export function closeMarketNeed(id: number) {
  return api<MarketNeed>(`/market/needs/${id}/close`, { method: "POST" })
}

export function getMyCapacities() {
  return api<MemberCapacity[]>("/market/capacities")
}

export function getMyCapacitiesPage(
  params: { offset?: number; limit?: number } = {}
) {
  const query = new URLSearchParams()
  if (params.offset !== undefined) query.set("offset", String(params.offset))
  if (params.limit !== undefined) query.set("limit", String(params.limit))
  return api<MemberOpportunityPage<MemberCapacity>>(
    `/market/capacities/page?${query}`
  )
}

export function createMemberCapacity(body: MemberCapacityInput) {
  return api<MemberCapacity>("/market/capacities", { method: "POST", body })
}

export function setMemberCapacityActive(id: number, isActive: boolean) {
  return api<MemberCapacity>(`/market/capacities/${id}/active`, {
    method: "PATCH",
    body: { is_active: isActive },
  })
}

const OPPORTUNITY_PAGE_SIZE = 100

export interface OpportunityNoticePage {
  items: OpportunityNotice[]
  nextNeedOffset: number | null
  nextOfferOffset: number | null
}

export function getOpportunitiesPage(
  needOffset: number | null = 0,
  offerOffset: number | null = 0,
  limit = OPPORTUNITY_PAGE_SIZE
): Promise<OpportunityNoticePage> {
  const needRequest =
    needOffset === null
      ? Promise.resolve([])
      : api<
          Array<
            Omit<OpportunityNotice, "source_type" | "listing_id"> & {
              need_id: number
            }
          >
        >(`/market/opportunities?offset=${needOffset}&limit=${limit}`)
  const offerRequest =
    offerOffset === null
      ? Promise.resolve([])
      : api<OfferNotice[]>(
          `/market/offers?offset=${offerOffset}&limit=${limit}`
        )

  return Promise.all([needRequest, offerRequest]).then(([needs, offers]) => ({
    items: [
      ...needs.map((notice): OpportunityNotice => ({
        ...notice,
        source_type: "need",
        listing_id: null,
      })),
      ...offers.map((notice): OpportunityNotice => ({
        ...notice,
        source_type: "listing",
        need_id: null,
        radius_km: null,
      })),
    ].sort((a, b) => b.created_at.localeCompare(a.created_at)),
    nextNeedOffset:
      needOffset !== null && needs.length === limit ? needOffset + limit : null,
    nextOfferOffset:
      offerOffset !== null && offers.length === limit
        ? offerOffset + limit
        : null,
  }))
}

export function getOpportunityPreferences() {
  return api<OpportunityPreference>("/market/opportunity-preferences")
}

export function setOpportunityPreferences(
  receiveListingMatches: boolean,
  receiveOffers: boolean,
  receiveCommunityOffers?: boolean,
  communityOfferRadiusKm?: number
) {
  const body: {
    receive_listing_matches: boolean
    receive_offers: boolean
    receive_community_offers?: boolean
    community_offer_radius_km?: number
  } = {
    receive_listing_matches: receiveListingMatches,
    receive_offers: receiveOffers,
  }
  if (receiveCommunityOffers !== undefined) {
    body.receive_community_offers = receiveCommunityOffers
  }
  if (communityOfferRadiusKm !== undefined) {
    body.community_offer_radius_km = communityOfferRadiusKm
  }
  return api<OpportunityPreference>("/market/opportunity-preferences", {
    method: "PUT",
    body,
  })
}

export function markOpportunityRead(id: number) {
  return api<{ read: boolean }>(`/market/opportunities/${id}/read`, {
    method: "PUT",
  })
}

export function markOpportunityMessageRead(needId: number, messageId: number) {
  return api<{ read: boolean }>(
    `/market/needs/${needId}/messages/${messageId}/read`,
    { method: "PUT" }
  )
}

export function markOpportunityMessagesRead(needId: number, throughId: number) {
  return api<{ read: boolean }>(`/market/needs/${needId}/messages/read`, {
    method: "PUT",
    body: { through_id: throughId },
  })
}

export function getOpportunityMessages(needId: number) {
  return api<OpportunityMessage[]>(`/market/needs/${needId}/messages`)
}

export function sendOpportunityMessage(
  needId: number,
  body: string,
  replyTo?: number
) {
  return api<OpportunityMessage>(`/market/needs/${needId}/messages`, {
    method: "POST",
    body: { body, reply_to: replyTo },
  })
}
