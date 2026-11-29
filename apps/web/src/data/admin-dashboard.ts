/**
 * Structural metadata for the admin dashboard — full fidelity to the Figma
 * wireframe ("Mockups ADMIN" 108:666), with static dummy figures.
 *
 * Same rule as data/listings.ts: all copy lives in the i18n dictionaries
 * (src/i18n/{es,en}.json) and this file holds only non-copy classification —
 * ids, icons, tones, and the numeric values themselves. Anything a translator
 * would need to touch is a `*Key`, not a literal.
 */

import type { LucideIcon } from "lucide-react"
import {
  BarChart3,
  Database,
  FilePen,
  KeySquare,
  Mail,
  MessageSquare,
  Puzzle,
  ShieldAlert,
  ShoppingCart,
  Star,
  UserRound,
  Wrench,
} from "lucide-react"

export interface StatCardData {
  id: string
  icon: LucideIcon
  labelKey: string
  /** Figure, not copy — rendered as-is. */
  value: string
  /** `text` for bare figures (“+12%”), `textKey` when it reads as words. */
  delta?: { text?: string; textKey?: string; direction: "up" | "down" | "flat" }
  badgeKey?: string
  progress?: number
  miniBars?: number[]
  footer?: { labelKey: string; value: string }
}

export const STATS: StatCardData[] = [
  {
    id: "users",
    icon: UserRound,
    labelKey: "admin.dashboard.stats.users",
    value: "24,512",
    delta: { text: "+12%", direction: "up" },
    progress: 62,
  },
  {
    id: "services",
    icon: Wrench,
    labelKey: "admin.dashboard.stats.services",
    value: "842",
    delta: { textKey: "admin.dashboard.delta.stable", direction: "flat" },
    miniBars: [28, 34, 30, 46, 40, 72],
  },
  {
    id: "posts",
    icon: MessageSquare,
    labelKey: "admin.dashboard.stats.posts",
    value: "1,209",
    delta: { text: "-3%", direction: "down" },
    footer: { labelKey: "admin.dashboard.stats.lifetime", value: "12.4k" },
  },
  {
    id: "plugins",
    icon: Puzzle,
    labelKey: "admin.dashboard.stats.plugins",
    value: "42",
    badgeKey: "admin.dashboard.badge.new",
    progress: 34,
  },
]

export type ActivityTone = "secondary" | "destructive" | "default"

export interface ActivityItem {
  id: string
  icon: LucideIcon
  /** May contain a {highlight} token, interpolated by the i18n resolver. */
  textKey: string
  highlightKey?: string
  timestampKey: string
  badgeKey: string
  tone: ActivityTone
}

export const ACTIVITY: ActivityItem[] = [
  {
    id: "schema",
    icon: FilePen,
    textKey: "admin.dashboard.activity.schema.text",
    highlightKey: "admin.dashboard.activity.schema.highlight",
    timestampKey: "admin.dashboard.activity.schema.timestamp",
    badgeKey: "admin.dashboard.activity.schema.badge",
    tone: "secondary",
  },
  {
    id: "goods",
    icon: ShoppingCart,
    textKey: "admin.dashboard.activity.goods.text",
    timestampKey: "admin.dashboard.activity.goods.timestamp",
    badgeKey: "admin.dashboard.activity.goods.badge",
    tone: "secondary",
  },
  {
    id: "security",
    icon: ShieldAlert,
    textKey: "admin.dashboard.activity.security.text",
    timestampKey: "admin.dashboard.activity.security.timestamp",
    badgeKey: "admin.dashboard.activity.security.badge",
    tone: "destructive",
  },
  {
    id: "plugin",
    icon: Star,
    textKey: "admin.dashboard.activity.plugin.text",
    timestampKey: "admin.dashboard.activity.plugin.timestamp",
    badgeKey: "admin.dashboard.activity.plugin.badge",
    tone: "default",
  },
]

export interface QuickLink {
  id: string
  icon: LucideIcon
  labelKey: string
}

export const QUICK_LINKS: QuickLink[] = [
  { id: "backups", icon: Database, labelKey: "admin.dashboard.quick.backups" },
  { id: "logs", icon: BarChart3, labelKey: "admin.dashboard.quick.logs" },
  { id: "tickets", icon: Mail, labelKey: "admin.dashboard.quick.tickets" },
  {
    id: "api-keys",
    icon: KeySquare,
    labelKey: "admin.dashboard.quick.apiKeys",
  },
]

export interface HealthMetric {
  /** Explicit id — the DOM id used to derive from the label, which is now a key. */
  id: string
  labelKey: string
  value: number
  display: string
}

export const SYSTEM_HEALTH: {
  statusKey: string
  metrics: HealthMetric[]
  terminal: string[]
} = {
  statusKey: "admin.dashboard.health.operational",
  metrics: [
    {
      id: "cpu",
      labelKey: "admin.dashboard.health.cpu",
      value: 24,
      display: "24%",
    },
    {
      id: "memory",
      labelKey: "admin.dashboard.health.memory",
      value: 42,
      display: "6.8 GB / 16 GB",
    },
  ],
  // Console output, deliberately untranslated — log lines read the same in
  // every locale and translating them would misrepresent what the box emits.
  terminal: ["> LAST RUN: OK [2023-10-12 14:02]", "> CACHE PURGE: SUCCESS"],
}
