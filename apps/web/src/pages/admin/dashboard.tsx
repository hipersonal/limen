import { useEffect, useState } from "react"

import { Alert, AlertDescription } from "@workspace/ui/components/alert"

import { AdminPageHeader } from "@/components/admin/admin-page"
import { findBlock } from "@/data/block-registry"
import { DEFAULT_DASHBOARD_LAYOUT } from "@/data/dashboard-blocks"
import { type HomeBlockContext } from "@/data/page-blocks"
import {
  getDashboardMetrics,
  type DashboardMetrics,
  type LayoutBlock,
} from "@/lib/api"
import { usePageLayout } from "@/lib/use-page-layout"
import { useI18n } from "@/i18n"

export function AdminDashboardPage() {
  const { t, locale } = useI18n()
  const { blocks } = usePageLayout("dashboard", DEFAULT_DASHBOARD_LAYOUT)
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let current = true
    getDashboardMetrics().then(
      (data) => {
        if (current) setMetrics(data)
      },
      () => {
        if (current) setFailed(true)
      }
    )
    return () => {
      current = false
    }
  }, [])

  const ctx = { t, dashboard: { metrics, locale, failed } } as HomeBlockContext

  return (
    <div id="admin-dashboard-page" className="flex flex-col gap-6">
      <AdminPageHeader
        title={t("admin.dashboard.title")}
        description={t("admin.dashboard.subtitle")}
      />

      {failed && (
        <Alert variant="destructive">
          <AlertDescription>
            {t("admin.dashboard.metricsError")}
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
