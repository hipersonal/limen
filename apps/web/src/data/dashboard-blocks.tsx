import * as React from "react"
import { Activity, HeartPulse, LayoutList, Zap } from "lucide-react"

import { Badge } from "@workspace/ui/components/badge"
import { Button } from "@workspace/ui/components/button"
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import { Progress } from "@workspace/ui/components/progress"
import { Separator } from "@workspace/ui/components/separator"

import { StatCard } from "@/components/admin/stat-card"
import {
  ACTIVITY,
  QUICK_LINKS,
  STATS,
  SYSTEM_HEALTH,
} from "@/data/admin-dashboard"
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
 * bundle. The admin dashboard's components and dummy data have no business
 * being downloaded by a shopper. data/block-registry.ts joins the two, and
 * only the builder imports it.
 *
 * Authoritative catalog: apps/api/layouts/blocks.py, page type "dashboard".
 */

/** The dashboard blocks take no cross-block state, but they share the
 *  registry's render signature, so the context is accepted and ignored. */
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
    render: (_ctx: Ctx, options) => (
      <div
        id="dashboard-stats-grid"
        className={
          STAT_DENSITY_CLASSES[option(options, "density", "comfortable")] ??
          STAT_DENSITY_CLASSES.comfortable
        }
      >
        {STATS.map((stat) => (
          <StatCard key={stat.labelKey} stat={stat} />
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
      const rows = ACTIVITY.slice(0, limit)
      return (
        <Card id="dashboard-activity-card">
          <CardHeader id="dashboard-activity-card-header">
            <CardTitle
              id="dashboard-activity-card-title"
              className="font-heading text-[length:var(--typography-heading-medium-size)] font-semibold"
            >
              {ctx.t("admin.dashboard.activity.title")}
            </CardTitle>
          </CardHeader>
          <CardContent
            id="dashboard-activity-card-content"
            className="flex flex-col"
          >
            {rows.map((item, index) => (
              <React.Fragment key={item.textKey}>
                {index > 0 && (
                  <Separator id={`dashboard-activity-separator-${index}`} />
                )}
                <div
                  id={`dashboard-activity-row-${index}`}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <span
                    id={`dashboard-activity-row-${index}-text`}
                    className="min-w-0 truncate"
                  >
                    {ctx.t(item.textKey)}
                  </span>
                  <Badge
                    id={`dashboard-activity-row-${index}-badge`}
                    variant={item.tone}
                  >
                    {ctx.t(item.badgeKey)}
                  </Badge>
                </div>
              </React.Fragment>
            ))}
          </CardContent>
          <CardFooter id="dashboard-activity-card-footer">
            <Button id="dashboard-activity-view-all-button" variant="outline">
              {ctx.t("admin.dashboard.activity.viewAll")}
            </Button>
          </CardFooter>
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
            {ctx.t("admin.dashboard.quickLinks.title")}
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
            {ctx.t("admin.dashboard.systemHealth.title")}
          </CardTitle>
        </CardHeader>
        <CardContent
          id="dashboard-system-health-card-content"
          className="flex flex-col gap-4"
        >
          {SYSTEM_HEALTH.metrics.map((metric) => (
            <div
              id={`dashboard-health-${metric.id}`}
              key={metric.id}
              className="flex flex-col gap-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[length:var(--typography-label-medium-size)] text-muted-foreground">
                  {ctx.t(metric.labelKey)}
                </span>
                <span className="tabular-nums">{metric.display}</span>
              </div>
              <Progress
                id={`dashboard-health-${metric.id}-bar`}
                value={metric.value}
              />
            </div>
          ))}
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
