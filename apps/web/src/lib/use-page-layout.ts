/**
 * Resolves the blocks a public page should render, in three tiers:
 *
 *   fresh   — GET succeeded and returned a published layout
 *   cached  — GET failed (or the page was never published) but this browser
 *             has a last-known-good layout
 *   seed    — no cache either; the registry default, so a first paint on a
 *             cold browser with the API down is never blank
 *
 * Cached/seed blocks render immediately and the fetch revalidates behind
 * them, so there is no blank flash. The rendered tree is only swapped when
 * `published_at` actually differs — a warm cache that agrees with the server
 * causes no re-render.
 */

import * as React from "react"

import { api, type LayoutBlock, type PublishedLayout } from "@/lib/api"
import {
  isSameLayout,
  readCachedLayout,
  writeCachedLayout,
} from "@/lib/layout-cache"

export type LayoutSource = "loading" | "fresh" | "cached" | "seed"

interface State {
  blocks: LayoutBlock[]
  publishedAt: string | null
  /** Whether this browser had a usable cache at mount — decides which tier a
   *  failure lands on. Held in state, not a ref, so the lazy initializer
   *  stays a pure render-phase computation. */
  hadCache: boolean
  source: LayoutSource
}

export function usePageLayout(
  pageType: string,
  seed: LayoutBlock[]
): { blocks: LayoutBlock[]; source: LayoutSource } {
  const [state, setState] = React.useState<State>(() => {
    const cached = readCachedLayout(pageType)
    const hadCache = Boolean(cached && cached.blocks.length > 0)
    return {
      blocks: hadCache ? cached!.blocks : seed,
      publishedAt: cached?.published_at ?? null,
      hadCache,
      // Not a fallback tier yet — the fetch has not settled, so no banner.
      source: "loading",
    }
  })

  React.useEffect(() => {
    let cancelled = false

    async function load() {
      try {
        const fetched = await api<PublishedLayout>(`/layouts/${pageType}`)
        if (cancelled) return

        // A configured-but-never-published page returns 200 with no blocks.
        // That is not something to render or cache — fall back instead.
        if (!fetched.blocks || fetched.blocks.length === 0) {
          setState((prev) => ({
            ...prev,
            source: prev.hadCache ? "cached" : "seed",
          }))
          return
        }

        writeCachedLayout(fetched)
        setState((prev) =>
          isSameLayout(
            { blocks: prev.blocks, published_at: prev.publishedAt },
            fetched
          )
            ? // Identical — keep the same array reference so nothing re-renders.
              { ...prev, source: "fresh" }
            : {
                ...prev,
                blocks: fetched.blocks,
                publishedAt: fetched.published_at,
                source: "fresh",
              }
        )
      } catch {
        if (cancelled) return
        setState((prev) => ({
          ...prev,
          source: prev.hadCache ? "cached" : "seed",
        }))
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [pageType])

  return { blocks: state.blocks, source: state.source }
}
