/**
 * Structural listing metadata — the single source of truth for which
 * listings exist and how each one is themed/routed. All copy stays in the
 * i18n dictionaries (src/i18n/{es,en}.json); this only holds non-copy
 * classification used to render the card and detail views consistently.
 */

import type { CityId } from "./cities"
import type { VendorSlug } from "./vendors"

export type ListingSlug =
  | "bread"
  | "medialunas"
  | "focaccia"
  | "starter"
  | "repair"
  | "veg"
  | "tacos"
  | "vinyl"
  | "cleaning"
  | "turntable"
  | "plants"
export type ExchangeTone = "pesos" | "trueque"
export type ActionVariant = "ghost" | "tertiary"
export type ListingCategory = "food" | "services" | "goods" | "home"

export interface ListingConfig {
  slug: ListingSlug
  /** Who posted it — the byline and the link to their profile
   *  (data/vendors.ts). The display name lives in `vendor.<slug>.name`. */
  vendor: VendorSlug
  city: CityId
  /** [lng, lat] split into named fields to avoid coordinate-order slips. */
  lng: number
  lat: number
  thumbClassName: string
  /** Photo URL for the card thumbnail / detail hero; falls back to the
   *  thumbClassName gradient (see listing-media.css) when absent. Limen ships
   *  no photos: a deployment's listings carry their own, uploaded through the
   *  publication page and served from its database. */
  image?: string
  tone: ExchangeTone
  category: ListingCategory
  actionLabelKey: "listing.contact" | "listing.save"
  actionVariant: ActionVariant
}

export const LISTINGS: ListingConfig[] = [
  {
    slug: "bread",
    vendor: "lucia-bakery",
    city: "bue",
    lng: -58.387,
    lat: -34.6102,
    thumbClassName: "limen-thumb bread",
    tone: "pesos",
    category: "food",
    actionLabelKey: "listing.contact",
    actionVariant: "ghost",
  },
  {
    slug: "repair",
    vendor: "el-rulo",
    city: "bue",
    lng: -58.3789,
    lat: -34.5932,
    thumbClassName: "limen-thumb repair",
    tone: "trueque",
    category: "services",
    actionLabelKey: "listing.contact",
    actionVariant: "tertiary",
  },
  {
    slug: "veg",
    vendor: "la-vale",
    city: "bue",
    lng: -58.4,
    lat: -34.6192,
    thumbClassName: "limen-thumb veg",
    tone: "pesos",
    category: "food",
    actionLabelKey: "listing.save",
    actionVariant: "ghost",
  },
  {
    slug: "tacos",
    vendor: "sonia-tacos",
    city: "la",
    lng: -118.2529,
    lat: 34.0782,
    thumbClassName: "limen-thumb tacos",
    tone: "pesos",
    category: "food",
    actionLabelKey: "listing.contact",
    actionVariant: "ghost",
  },
  {
    slug: "vinyl",
    vendor: "arts-district",
    city: "la",
    lng: -118.235,
    lat: 34.0417,
    thumbClassName: "limen-thumb vinyl",
    tone: "trueque",
    category: "goods",
    actionLabelKey: "listing.contact",
    actionVariant: "tertiary",
  },
  {
    slug: "plants",
    vendor: "koreatown-plants",
    city: "la",
    lng: -118.3004,
    lat: 34.0617,
    thumbClassName: "limen-thumb plants",
    tone: "pesos",
    category: "home",
    actionLabelKey: "listing.save",
    actionVariant: "ghost",
  },
  // A vendor profile is only a grid if the vendor has more than one thing on
  // offer — Lucía's Bakery and Arts District Records carry the extra demo
  // listings. They have no photo yet, so they read as the token gradients.
  {
    slug: "medialunas",
    vendor: "lucia-bakery",
    city: "bue",
    lng: -58.3872,
    lat: -34.61,
    thumbClassName: "limen-thumb bread",
    tone: "pesos",
    category: "food",
    actionLabelKey: "listing.contact",
    actionVariant: "ghost",
  },
  {
    slug: "focaccia",
    vendor: "lucia-bakery",
    city: "bue",
    lng: -58.3868,
    lat: -34.6104,
    thumbClassName: "limen-thumb bread",
    tone: "pesos",
    category: "food",
    actionLabelKey: "listing.save",
    actionVariant: "ghost",
  },
  {
    slug: "starter",
    vendor: "lucia-bakery",
    city: "bue",
    lng: -58.3875,
    lat: -34.6098,
    thumbClassName: "limen-thumb veg",
    tone: "trueque",
    category: "food",
    actionLabelKey: "listing.contact",
    actionVariant: "tertiary",
  },
  {
    slug: "cleaning",
    vendor: "arts-district",
    city: "la",
    lng: -118.2353,
    lat: 34.042,
    thumbClassName: "limen-thumb vinyl",
    tone: "trueque",
    category: "services",
    actionLabelKey: "listing.contact",
    actionVariant: "tertiary",
  },
  {
    slug: "turntable",
    vendor: "arts-district",
    city: "la",
    lng: -118.2347,
    lat: 34.0414,
    thumbClassName: "limen-thumb repair",
    tone: "pesos",
    category: "services",
    actionLabelKey: "listing.save",
    actionVariant: "ghost",
  },
]

export function getListing(
  slug: string | undefined
): ListingConfig | undefined {
  return LISTINGS.find((listing) => listing.slug === slug)
}

export function listingsForCity(city: CityId): ListingConfig[] {
  return LISTINGS.filter((listing) => listing.city === city)
}
