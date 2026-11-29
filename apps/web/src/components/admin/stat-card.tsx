import { Minus, TrendingDown, TrendingUp } from "lucide-react"

import { Badge } from "@workspace/ui/components/badge"
import { Card, CardContent } from "@workspace/ui/components/card"
import { Progress } from "@workspace/ui/components/progress"

import type { StatCardData } from "@/data/admin-dashboard"
import { useI18n } from "@/i18n"

const DELTA_ICONS = {
  up: TrendingUp,
  down: TrendingDown,
  flat: Minus,
} as const

/** Wireframe stat card: tonal icon square, delta chip, big value, and either
 *  a progress bar, a decorative mini bar chart, or a footer stat. */
export function StatCard({ stat }: { stat: StatCardData }) {
  const { t } = useI18n()
  const Icon = stat.icon
  const DeltaIcon = stat.delta ? DELTA_ICONS[stat.delta.direction] : null
  // Bare figures stay literal; anything that reads as words comes from i18n.
  const deltaText = stat.delta?.textKey
    ? t(stat.delta.textKey)
    : stat.delta?.text

  return (
    <Card id={`dashboard-stat-${stat.id}`}>
      <CardContent className="flex flex-col gap-4">
        <div className="flex items-start justify-between">
          <div
            id={`dashboard-stat-${stat.id}-icon`}
            className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary"
          >
            <Icon className="size-5" />
          </div>
          {stat.delta && DeltaIcon && (
            <span
              id={`dashboard-stat-${stat.id}-delta`}
              className={
                stat.delta.direction === "down"
                  ? "flex items-center gap-1 text-[length:var(--typography-label-small-size)] font-semibold text-destructive"
                  : stat.delta.direction === "up"
                    ? "flex items-center gap-1 text-[length:var(--typography-label-small-size)] font-semibold text-primary"
                    : "flex items-center gap-1 text-[length:var(--typography-label-small-size)] font-semibold text-muted-foreground"
              }
            >
              <DeltaIcon className="size-3.5" />
              {deltaText}
            </span>
          )}
          {stat.badgeKey && (
            <Badge id={`dashboard-stat-${stat.id}-badge`} variant="secondary">
              {t(stat.badgeKey)}
            </Badge>
          )}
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
        {stat.progress !== undefined && (
          <Progress
            id={`dashboard-stat-${stat.id}-progress`}
            value={stat.progress}
          />
        )}
        {stat.miniBars && (
          <div
            id={`dashboard-stat-${stat.id}-minibars`}
            className="flex h-10 items-end gap-1.5"
            role="img"
            aria-label={t(stat.labelKey)}
          >
            {stat.miniBars.map((height, index) => (
              <div
                id={`dashboard-stat-${stat.id}-minibar-${index}`}
                key={index}
                className={
                  index === stat.miniBars!.length - 1
                    ? "w-full rounded-sm bg-primary"
                    : "w-full rounded-sm bg-primary/20"
                }
                style={{ height: `${height}%` }}
              />
            ))}
          </div>
        )}
        {stat.footer && (
          <div
            id={`dashboard-stat-${stat.id}-footer`}
            className="flex items-center justify-between text-[length:var(--type-size-xs)] font-semibold tracking-[var(--type-tracking-wider)] text-muted-foreground uppercase"
          >
            <span id={`dashboard-stat-${stat.id}-footer-label`}>
              {t(stat.footer.labelKey)}
            </span>
            <span
              id={`dashboard-stat-${stat.id}-footer-value`}
              className="text-foreground"
            >
              {stat.footer.value}
            </span>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
