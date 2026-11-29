import { Calendar, Download } from "lucide-react"

import { Alert, AlertDescription } from "@workspace/ui/components/alert"

import { Button } from "@workspace/ui/components/button"

import { findBlock } from "@/data/block-registry"
import { DEFAULT_DASHBOARD_LAYOUT } from "@/data/dashboard-blocks"
import { type HomeBlockContext } from "@/data/page-blocks"
import { type LayoutBlock } from "@/lib/api"
import { usePageLayout } from "@/lib/use-page-layout"
import { useI18n } from "@/i18n"

/**
 * Dashboard Overview — composed from the layout an operator published under
 * Diseño, exactly as the public homepage is.
 *
 * The panels themselves live in data/dashboard-blocks.tsx; this file owns the
 * page chrome and the block loop. Figures are still static dummy data (see
 * data/admin-dashboard.ts) and all copy resolves through i18n.
 */
export function AdminDashboardPage() {
  const { t } = useI18n()
  const { blocks, source } = usePageLayout("dashboard", DEFAULT_DASHBOARD_LAYOUT)

  // The dashboard blocks need no cross-block state; they take the shared
  // context purely for `t`, so the registry can hold one render signature.
  const ctx = { t } as HomeBlockContext

  return (
    <div id="admin-dashboard-page" className="flex flex-col gap-6">
      <div
        id="dashboard-header"
        className="flex flex-wrap items-end justify-between gap-4"
      >
        <div id="dashboard-heading-block" className="flex flex-col gap-1">
          <h1
            id="dashboard-title"
            className="m-0 font-heading text-[length:var(--typography-display-medium-size)] leading-[var(--typography-display-medium-line-height)] font-bold"
          >
            {t("admin.dashboard.title")}
          </h1>
          <p id="dashboard-subtitle" className="m-0 text-muted-foreground">
            {t("admin.dashboard.subtitle")}
          </p>
        </div>
        <div id="dashboard-header-actions" className="flex items-center gap-2">
          <Button id="dashboard-date-range-button" variant="outline">
            <Calendar />
            {t("admin.dashboard.dateRange")}
          </Button>
          <Button id="dashboard-export-button" variant="outline">
            <Download />
            {t("admin.dashboard.export")}
          </Button>
        </div>
      </div>

      {source !== "loading" && source !== "fresh" && (
        <Alert
          id="dashboard-layout-fallback"
          variant={source === "seed" ? "destructive" : "default"}
        >
          <AlertDescription id="dashboard-layout-fallback-text">
            {t(
              source === "seed"
                ? "home.layout.seedFallback"
                : "home.layout.staleFallback"
            )}
          </AlertDescription>
        </Alert>
      )}

      {blocks.map((block) => (
        <DashboardBlock key={block.id} block={block} ctx={ctx} />
      ))}
    </div>
  )
}

/**
 * One published dashboard block, recursing one level into containers.
 *
 * Same discipline as the public homepage (see PageBlock in
 * pages/home.tsx): an id this bundle does not know is skipped
 * rather than crashing the console.
 */
function DashboardBlock({
  block,
  ctx,
}: {
  block: LayoutBlock
  ctx: HomeBlockContext
}) {
  if (!block.visible) return null
  const def = findBlock("dashboard", block.id)
  if (!def?.render) return null

  const children = def.isContainer
    ? block.children?.map((child) => (
        <DashboardBlock key={child.id} block={child} ctx={ctx} />
      ))
    : undefined

  return <>{def.render(ctx, block.options, children)}</>
}
