/**
 * Structural vendor metadata — the profile counterpart of data/listings.ts,
 * under the same rule: all copy (name, bio, neighbourhood, opening hours)
 * lives in the i18n dictionaries under `vendor.<slug>.*`; this file holds
 * only classification and figures. DB-ready: swapping the array for a
 * fetched list is a data-source change only.
 *
 * The figures are demo data. Contact values use reserved fictional ranges
 * (555-01xx numbers, the `.example` TLD) so nothing here can reach a real
 * person.
 */

import type { CityId } from "./cities"
import { LISTINGS, type ExchangeTone, type ListingConfig } from "./listings"

export type VendorSlug =
  | "lucia-bakery"
  | "el-rulo"
  | "la-vale"
  | "sonia-tacos"
  | "arts-district"
  | "koreatown-plants"

/** Review counts from 5 stars down to 1 star. */
export type RatingCounts = readonly [number, number, number, number, number]

export interface VendorContact {
  phone: string
  email: string
  /** What the vendor typed — never translated. */
  address: string
}

export interface VendorConfig {
  slug: VendorSlug
  city: CityId
  /** Gradient class from components/listing-media.css, used as the profile
   *  cover — the same token-built gradients the listing thumbnails use. */
  coverClassName: string
  verified: boolean
  /** Year, not copy — rendered through `vendor.memberSince`. */
  memberSince: number
  /** Reviews per star level (5 → 1). The average is derived from these, so
   *  the score and the distribution bars can never disagree. */
  ratingCounts: RatingCounts
  completedExchanges: number
  /** Typical time to a first reply, in minutes. */
  responseMinutes: number
  contact: VendorContact
}

export const VENDORS: VendorConfig[] = [
  {
    slug: "lucia-bakery",
    city: "bue",
    coverClassName: "limen-thumb bread",
    verified: true,
    memberSince: 2021,
    ratingCounts: [112, 24, 6, 2, 1],
    completedExchanges: 380,
    responseMinutes: 20,
    contact: {
      phone: "+54 223 555-0142",
      email: "hola@panaderialucia.example",
      address: "Av. Luro 3120",
    },
  },
  {
    slug: "el-rulo",
    city: "bue",
    coverClassName: "limen-thumb repair",
    verified: false,
    memberSince: 2022,
    ratingCounts: [41, 12, 4, 1, 0],
    completedExchanges: 96,
    responseMinutes: 90,
    contact: {
      phone: "+54 223 555-0178",
      email: "taller@elrulo.example",
      address: "Güemes 2650",
    },
  },
  {
    slug: "la-vale",
    city: "bue",
    coverClassName: "limen-thumb veg",
    verified: true,
    memberSince: 2023,
    ratingCounts: [63, 9, 2, 0, 0],
    completedExchanges: 210,
    responseMinutes: 45,
    contact: {
      phone: "+54 223 555-0119",
      email: "quinta@lavale.example",
      address: "Feria de Plaza Mitre",
    },
  },
  {
    slug: "sonia-tacos",
    city: "la",
    coverClassName: "limen-thumb tacos",
    verified: true,
    memberSince: 2022,
    ratingCounts: [88, 17, 5, 3, 2],
    completedExchanges: 540,
    responseMinutes: 15,
    contact: {
      phone: "+1 213 555-0147",
      email: "orders@soniastacos.example",
      address: "Glendale Blvd & Park Ave",
    },
  },
  {
    slug: "arts-district",
    city: "la",
    coverClassName: "limen-thumb vinyl",
    verified: true,
    memberSince: 2020,
    ratingCounts: [54, 18, 7, 2, 1],
    completedExchanges: 260,
    responseMinutes: 60,
    contact: {
      phone: "+1 213 555-0163",
      email: "crates@artsdistrictrecords.example",
      address: "S Santa Fe Ave 1020",
    },
  },
  {
    slug: "koreatown-plants",
    city: "la",
    coverClassName: "limen-thumb plants",
    verified: false,
    memberSince: 2024,
    ratingCounts: [19, 6, 2, 0, 0],
    completedExchanges: 64,
    responseMinutes: 75,
    contact: {
      phone: "+1 213 555-0191",
      email: "cuttings@ktownplants.example",
      address: "W 8th St 3400",
    },
  },
]

export function getVendor(slug: string | undefined): VendorConfig | undefined {
  return VENDORS.find((vendor) => vendor.slug === slug)
}

export function listingsForVendor(vendor: VendorSlug): ListingConfig[] {
  return LISTINGS.filter((listing) => listing.vendor === vendor)
}

export function vendorReviewCount(vendor: VendorConfig): number {
  return vendor.ratingCounts.reduce((sum, count) => sum + count, 0)
}

/** Mean rating on a 0–5 scale, or 0 for a vendor nobody has reviewed yet. */
export function vendorRating(vendor: VendorConfig): number {
  const total = vendorReviewCount(vendor)
  if (total === 0) return 0
  const weighted = vendor.ratingCounts.reduce(
    (sum, count, index) => sum + count * (5 - index),
    0
  )
  return weighted / total
}

/** Which kinds of exchange the vendor currently offers, derived from their
 *  listings so the profile can't claim something the grid doesn't show. */
export function vendorExchangeTones(vendor: VendorSlug): ExchangeTone[] {
  const tones = new Set(listingsForVendor(vendor).map((l) => l.tone))
  return (["pesos", "trueque"] as const).filter((tone) => tones.has(tone))
}
