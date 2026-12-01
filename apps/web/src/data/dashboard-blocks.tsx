import { Link } from "react-router-dom"
import { Activity, HeartPulse, LayoutList, Zap } from "lucide-react"

import { Button } from "@workspace/ui/components/button"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"

import { StatCard } from "@/components/admin/stat-card"
import { QUICK_LINKS, STATS } from "@/data/admin-dashboard"
import {
  columnsBlock,
  type BlockDef,
  type BlockOptions,
  type HomeBlockContext,
} from "@/data/page-blocks"
import { type LayoutBlock } from "@/lib/api"

/**
 * Admin binding of the page-block catalog — the `dashboard` page type.
 *
 * Deliberately a separate module from data/page-blocks.tsx: the public
 * homepage imports that one, so anything imported there ships in the public
 * bundle. The admin dashboard's components have no business
 * being downloaded by a shopper. data/block-registry.ts joins the two, and
 * only the builder imports it.
 *
 * Authoritative catalog: apps/api/layouts/blocks.py, page type "dashboard".
 */

type Ctx = HomeBlockContext

function option<T extends string | number | boolean>(
  options: BlockOptions,
  key: string,
  fallback: T
): T {
  const value = options[key]
  return (typeof value === typeof fallback ? value : fallback) as T
}

const STAT_DENSITY_CLASSES: Record<string, string> = {
  comfortable: "grid grid-cols-4 gap-4 max-xl:grid-cols-2 max-sm:grid-cols-1",
  compact: "grid grid-cols-4 gap-3 max-xl:grid-cols-2 max-sm:grid-cols-1",
}

export const DASHBOARD_BLOCKS: BlockDef[] = [
  {
    id: "stats",
    pageType: "dashboard",
    labelKey: "admin.design.blocks.stats.label",
    descriptionKey: "admin.design.blocks.stats.description",
    icon: LayoutList,
    options: [
      {
        key: "density",
        type: "choice",
        labelKey: "admin.design.blocks.stats.density",
        values: ["comfortable", "compact"] as const,
        fallback: "comfortable",
      },
    ],
    render: (ctx: Ctx, options) => (
      <div
        id="dashboard-stats-grid"
        className={
          STAT_DENSITY_CLASSES[option(options, "density", "comfortable")] ??
          STAT_DENSITY_CLASSES.comfortable
        }
      >
        {(Object.keys(STATS) as (keyof typeof STATS)[]).map((key) => (
          <StatCard
            key={key}
            stat={{
              id: key,
              icon: STATS[key],
              labelKey: `admin.dashboard.stats.${key}`,
              value: ctx.dashboard?.metrics
                ? new Intl.NumberFormat(ctx.dashboard.locale).format(
                    ctx.dashboard.metrics[key]
                  )
                : "—",
            }}
          />
        ))}
      </div>
    ),
  },
  {
    id: "activity",
    pageType: "dashboard",
    labelKey: "admin.design.blocks.activity.label",
    descriptionKey: "admin.design.blocks.activity.description",
    icon: Activity,
    options: [
      {
        key: "limit",
        type: "choice",
        labelKey: "admin.design.blocks.activity.limit",
        values: [5, 10, 20] as const,
        fallback: 10,
      },
    ],
    render: (ctx: Ctx, options) => {
      const limit = option(options, "limit", 10)
      const rows = ctx.dashboard?.metrics?.recent_listings.slice(0, limit) ?? []
      const date = new Intl.DateTimeFormat(ctx.dashboard?.locale, {
        dateStyle: "medium",
        timeStyle: "short",
      })
      return (
        <Card id="dashboard-activity-card">
          <CardHeader id="dashboard-activity-card-header">
            <CardTitle
              id="dashboard-activity-card-title"
              className="font-heading text-[length:var(--typography-heading-medium-size)] font-semibold"
            >
              {ctx.t("admin.dashboard.recentActivity")}
            </CardTitle>
          </CardHeader>
          <CardContent
            id="dashboard-activity-card-content"
            className="flex flex-col"
          >
            {ctx.dashboard?.metrics && rows.length === 0 && (
              <p className="text-muted-foreground">
                {ctx.t("admin.dashboard.activity.empty")}
              </p>
            )}
            {rows.length > 0 && (
              <ul className="m-0 list-none divide-y p-0">
                {rows.map((item) => (
                  <li
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-3"
                  >
                    <Link
                      to={`/listings/${item.id}`}
                      className="text-primary underline"
                    >
                      {item.title}
                    </Link>
                    <time
                      dateTime={item.created_at}
                      className="text-sm text-muted-foreground"
                    >
                      {date.format(new Date(item.created_at))}
                    </time>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      )
    },
  },
  {
    id: "quickLinks",
    pageType: "dashboard",
    labelKey: "admin.design.blocks.quickLinks.label",
    descriptionKey: "admin.design.blocks.quickLinks.description",
    icon: Zap,
    options: [],
    render: (ctx: Ctx) => (
      <Card
        id="dashboard-quick-links-card"
        className="border-none bg-muted shadow-none"
      >
        <CardHeader id="dashboard-quick-links-card-header">
          <CardTitle
            id="dashboard-quick-links-card-title"
            className="font-heading text-[length:var(--typography-heading-medium-size)] font-semibold"
          >
            {ctx.t("admin.dashboard.quickLinks")}
          </CardTitle>
        </CardHeader>
        <CardContent
          id="dashboard-quick-links-card-content"
          className="flex flex-col gap-2"
        >
          {QUICK_LINKS.map((link) => (
            <Button
              id={`dashboard-quick-link-${link.labelKey.split(".").pop()}`}
              key={link.labelKey}
              variant="outline"
              render={<Link to={link.path} />}
              nativeButton={false}
              className="justify-start bg-card"
            >
              {ctx.t(link.labelKey)}
            </Button>
          ))}
        </CardContent>
      </Card>
    ),
  },
  {
    id: "systemHealth",
    pageType: "dashboard",
    labelKey: "admin.design.blocks.systemHealth.label",
    descriptionKey: "admin.design.blocks.systemHealth.description",
    icon: HeartPulse,
    options: [],
    render: (ctx: Ctx) => (
      <Card id="dashboard-system-health-card">
        <CardHeader id="dashboard-system-health-card-header">
          <CardTitle
            id="dashboard-system-health-card-title"
            className="font-heading text-[length:var(--typography-heading-medium-size)] font-semibold"
          >
            {ctx.t("admin.dashboard.systemHealth")}
          </CardTitle>
        </CardHeader>
        <CardContent
          id="dashboard-system-health-card-content"
          className="flex flex-col gap-4"
        >
          <p className="m-0" role="status">
            {ctx.t(
              ctx.dashboard?.metrics
                ? "admin.dashboard.health.connected"
                : ctx.dashboard?.failed
                  ? "admin.dashboard.health.unavailable"
                  : "admin.dashboard.health.checking"
            )}
          </p>
        </CardContent>
      </Card>
    ),
  },
  columnsBlock("dashboard"),
]

/** Seed layout — mirrors the arrangement dashboard.tsx shipped before it
 *  became layout-driven: stats across the top, then the activity feed beside
 *  the quick links, with system health below. */
export const DEFAULT_DASHBOARD_LAYOUT: LayoutBlock[] = [
  { id: "stats", visible: true, options: { density: "comfortable" } },
  {
    id: "columns",
    visible: true,
    options: { count: 2 },
    children: [
      { id: "activity", visible: true, options: { limit: 10 }, children: [] },
      { id: "quickLinks", visible: true, options: {}, children: [] },
    ],
  },
  { id: "systemHealth", visible: true, options: {}, children: [] },
]
