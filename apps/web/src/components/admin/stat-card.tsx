import { Card, CardContent } from "@workspace/ui/components/card"

import type { StatCardData } from "@/data/admin-dashboard"
import { useI18n } from "@/i18n"

export function StatCard({ stat }: { stat: StatCardData }) {
  const { t } = useI18n()
  const Icon = stat.icon

  return (
    <Card id={`dashboard-stat-${stat.id}`}>
      <CardContent className="flex flex-col gap-4">
        <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Icon className="size-5" aria-hidden />
        </div>
        <div className="flex flex-col gap-0.5">
          <span
            id={`dashboard-stat-${stat.id}-label`}
            className="text-[length:var(--type-size-xs)] font-semibold tracking-[var(--type-tracking-wider)] text-muted-foreground uppercase"
          >
            {t(stat.labelKey)}
          </span>
          <span
            id={`dashboard-stat-${stat.id}-value`}
            className="font-heading text-[length:var(--typography-display-small-size)] leading-[var(--typography-display-small-line-height)] font-bold"
          >
            {stat.value}
          </span>
        </div>
      </CardContent>
    </Card>
  )
}
