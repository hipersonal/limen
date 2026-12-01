import {
  Mail,
  MessageSquare,
  UserRound,
  Wrench,
  type LucideIcon,
} from "lucide-react"
import type { DashboardMetrics } from "@/lib/api"

export interface StatCardData {
  id: string
  icon: LucideIcon
  labelKey: string
  value: string
}

export const STATS = {
  users: UserRound,
  services: Wrench,
  listings: MessageSquare,
  invitations: Mail,
} satisfies Record<
  Exclude<keyof DashboardMetrics, "recent_listings">,
  LucideIcon
>

export const QUICK_LINKS = [
  { path: "/admin/accounts", labelKey: "admin.dashboard.quick.accounts" },
  { path: "/admin/locality", labelKey: "admin.dashboard.quick.locality" },
  { path: "/admin/design/layout", labelKey: "admin.dashboard.quick.layout" },
  {
    path: "/admin/design/branding",
    labelKey: "admin.dashboard.quick.branding",
  },
]
