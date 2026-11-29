import {
  PUBLIC_BLOCKS_BY_PAGE,
  type BlockDef,
  type PageType,
} from "@/data/page-blocks"
import { DASHBOARD_BLOCKS } from "@/data/dashboard-blocks"
import { instanceBlocks } from "@/lib/instance"

// Kept apart from the public blocks so an instance's admin components never
// reach the public bundle (see PUBLIC_BLOCKS_BY_PAGE).
const INSTANCE_DASHBOARD_BLOCKS = import.meta.glob<BlockDef[]>(
  "../instance/blocks/dashboard.tsx",
  { eager: true, import: "default" }
)

/**
 * Every page type the builder can edit, in one place.
 *
 * Joins the public binding (data/page-blocks.tsx) with the admin one
 * (data/dashboard-blocks.tsx). Only the builder imports this module — the
 * public homepage imports page-blocks directly, so admin components stay out
 * of the public bundle.
 *
 * Authoritative catalog: apps/api/layouts/blocks.py.
 */
export const BLOCKS_BY_PAGE: Record<PageType, BlockDef[]> = {
  home: PUBLIC_BLOCKS_BY_PAGE.home ?? [],
  "mobile-home": PUBLIC_BLOCKS_BY_PAGE["mobile-home"] ?? [],
  dashboard: [
    ...DASHBOARD_BLOCKS,
    ...instanceBlocks(INSTANCE_DASHBOARD_BLOCKS, "dashboard", DASHBOARD_BLOCKS),
  ],
}

/** Page types the builder can edit, in tab order. */
export const PAGE_TYPES: readonly PageType[] = [
  "home",
  "mobile-home",
  "dashboard",
]

/** i18n key for a page type's builder tab and canvas heading. */
export const PAGE_TYPE_LABEL_KEYS: Record<PageType, string> = {
  home: "admin.design.pages.home",
  "mobile-home": "admin.design.pages.mobileHome",
  dashboard: "admin.design.pages.dashboard",
}

export function findBlock(
  pageType: PageType,
  id: string
): BlockDef | undefined {
  return BLOCKS_BY_PAGE[pageType]?.find((block) => block.id === id)
}
