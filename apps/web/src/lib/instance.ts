/**
 * Deployment extension points.
 *
 * A deployment (an instance of Limen, such as a city's own marketplace) adds
 * files under src/instance/ and never edits tracked Limen files, so taking a
 * new Limen release has nothing to conflict with. Each surface is found by a
 * file-name convention, loaded at build time:
 *
 *   instance/routes/*.tsx       default-export InstanceRoute[]   (public pages)
 *   instance/blocks/<page>.tsx  default-export BlockDef[]        (layout blocks)
 *   instance/i18n/<locale>.json deep-merged over the dictionary  (strings)
 *   instance/*.css              loaded after the design system   (colours)
 *
 * Limen ships src/instance/ empty, so every glob below matches nothing out of
 * the box. Reference: docs/INSTANCES.md.
 */

import type { ReactElement } from "react"

import type { BlockDef, PageType } from "@/data/page-blocks"

export interface InstanceRoute {
  path: string
  element: ReactElement
}

/** Sorted by path so the order never depends on the bundler. */
function inOrder<T>(modules: Record<string, T>): T[] {
  return Object.keys(modules)
    .sort()
    .map((path) => modules[path])
}

export const instanceRoutes: InstanceRoute[] = inOrder(
  import.meta.glob<InstanceRoute[]>("../instance/routes/*.tsx", {
    eager: true,
    import: "default",
  })
).flat()

/**
 * Blocks an instance adds to a page type, from instance/blocks/<pageType>.tsx.
 *
 * The block must also be registered on the server (instance/blocks.py in
 * apps/api): the server's catalog is authoritative and rejects any layout
 * naming a block it does not know. A block whose id Limen already uses is
 * dropped rather than allowed to shadow it.
 */
export function instanceBlocks(
  modules: Record<string, BlockDef[]>,
  pageType: PageType,
  taken: readonly BlockDef[]
): BlockDef[] {
  const file = Object.keys(modules).find((path) =>
    path.endsWith(`/${pageType}.tsx`)
  )
  if (!file) return []
  return modules[file].filter((block) => {
    const clash =
      block.pageType !== pageType || taken.some((t) => t.id === block.id)
    if (clash) {
      console.warn(
        `instance block "${block.id}" ignored: it must target "${pageType}" and not reuse a Limen block id`
      )
    }
    return !clash
  })
}
