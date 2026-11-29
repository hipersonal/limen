/**
 * Last-known-good layout cache.
 *
 * The public site must survive the API being unreachable, and a frozen
 * hardcoded default is the wrong fallback — it drifts the moment anyone
 * publishes. So every successful fetch is cached, and the offline fallback is
 * the last layout this browser actually saw.
 *
 * `published_at` is the revalidation key: equal stamps mean the cache is
 * current and the rendered tree can be left alone.
 */

import type { LayoutBlock, PublishedLayout } from "@/lib/api"

const PREFIX = "limen.layout."

interface CachedLayout {
  blocks: LayoutBlock[]
  published_at: string | null
  fetchedAt: string
}

/** localStorage throws in private mode and when over quota — a cache miss is
 *  always recoverable, so every access degrades to null / no-op. */
export function readCachedLayout(pageType: string): CachedLayout | null {
  try {
    const raw = localStorage.getItem(`${PREFIX}${pageType}`)
    if (!raw) return null
    const parsed = JSON.parse(raw) as CachedLayout
    return Array.isArray(parsed?.blocks) ? parsed : null
  } catch {
    return null
  }
}

export function writeCachedLayout(layout: PublishedLayout): void {
  try {
    const entry: CachedLayout = {
      blocks: layout.blocks,
      published_at: layout.published_at,
      fetchedAt: new Date().toISOString(),
    }
    localStorage.setItem(`${PREFIX}${layout.page_type}`, JSON.stringify(entry))
  } catch {
    // Cache is an optimization, never a requirement.
  }
}

/**
 * Whether a fetched layout matches what is already rendered.
 *
 * `published_at` alone is authoritative once the layout has been published at
 * least once. Two nulls are ambiguous (never published, or an older cache
 * written before a stamp existed), so those fall through to a structural
 * comparison rather than being assumed equal.
 */
export function isSameLayout(
  cached: { blocks: LayoutBlock[]; published_at: string | null } | null,
  fetched: PublishedLayout
): boolean {
  if (!cached) return false
  if (cached.published_at && fetched.published_at) {
    return cached.published_at === fetched.published_at
  }
  return JSON.stringify(cached.blocks) === JSON.stringify(fetched.blocks)
}
