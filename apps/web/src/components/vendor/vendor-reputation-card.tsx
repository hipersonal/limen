import { Star } from "lucide-react"

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import { Progress } from "@workspace/ui/components/progress"
import { Separator } from "@workspace/ui/components/separator"
import { cn } from "@workspace/ui/lib/utils"

import {
  vendorRating,
  vendorReviewCount,
  type VendorConfig,
} from "@/data/vendors"
import { useI18n } from "@/i18n"
import { LIMEN_CARD_SURFACE } from "@/lib/card-surface"
import { formatCount, formatRating } from "@/lib/format"

import { RatingStars } from "./rating-stars"

/**
 * The stock Progress draws a 12px bar from shadcn's own colors. Limen's
 * slim distribution bar comes from the `--component-progress-*` tokens,
 * layered here through the slots Progress already exposes, so progress.tsx
 * stays byte-identical to base-luma.
 */
const PROGRESS_TOKENS = cn(
  "min-w-0 flex-1 flex-nowrap",
  "[&_[data-slot=progress-track]]:h-[var(--component-progress-height)]",
  "[&_[data-slot=progress-track]]:bg-[var(--component-progress-track)]",
  "[&_[data-slot=progress-indicator]]:bg-[var(--component-progress-indicator)]"
)

const STAT_LABEL =
  "text-[length:var(--type-size-xs)] font-semibold tracking-[var(--type-tracking-wider)] text-muted-foreground uppercase"

/**
 * How the neighborhood rates this vendor: the mean, the distribution behind
 * it, and the two behavioural figures a buyer actually asks about — do they
 * deliver, and do they answer.
 *
 * The mean and the bars both come from `ratingCounts`, so they can't drift
 * apart.
 */
export function VendorReputationCard({
  vendor,
  className,
}: {
  vendor: VendorConfig
  className?: string
}) {
  const { t, locale } = useI18n()
  const total = vendorReviewCount(vendor)
  const rating = vendorRating(vendor)

  return (
    <Card
      id="vendor-reputation-card"
      size="sm"
      className={cn(
        LIMEN_CARD_SURFACE,
        "gap-[var(--component-card-gap)]",
        className
      )}
    >
      <CardHeader>
        <CardTitle
          id="vendor-reputation-title"
          role="heading"
          aria-level={2}
          className="text-[length:var(--typography-heading-small-size)] leading-[var(--typography-heading-small-line-height)] font-semibold"
        >
          {t("vendor.reputation.title")}
        </CardTitle>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        {total === 0 ? (
          <p
            id="vendor-reputation-empty"
            className="m-0 text-[length:var(--typography-body-medium-size)] text-muted-foreground"
          >
            {t("vendor.reputation.noReviews")}
          </p>
        ) : (
          <>
            <div
              id="vendor-reputation-score"
              className="flex items-center gap-4"
            >
              <span
                id="vendor-reputation-rating"
                className="font-heading text-[length:var(--typography-display-small-size)] leading-[var(--typography-display-small-line-height)] font-bold"
              >
                {formatRating(rating, locale)}
              </span>
              <div className="flex flex-col gap-1">
                <RatingStars rating={rating} />
                <span
                  id="vendor-reputation-review-count"
                  className="text-[length:var(--typography-label-medium-size)] leading-[var(--typography-label-medium-line-height)] text-muted-foreground"
                >
                  {t(
                    total === 1
                      ? "vendor.reputation.reviewsOne"
                      : "vendor.reputation.reviews",
                    { count: formatCount(total, locale) }
                  )}
                </span>
              </div>
            </div>

            <ul
              id="vendor-reputation-distribution"
              className="m-0 flex list-none flex-col gap-2 p-0"
            >
              {vendor.ratingCounts.map((count, index) => {
                const stars = 5 - index
                return (
                  <li
                    key={stars}
                    id={`vendor-reputation-row-${stars}`}
                    className="flex items-center gap-2 text-[length:var(--typography-label-medium-size)] leading-[var(--typography-label-medium-line-height)] text-muted-foreground"
                  >
                    {/* Fixed-width slots keep the bars and counts in column
                        across rows; gap alone would let them drift. */}
                    <span
                      aria-hidden="true"
                      className="flex w-6 shrink-0 items-center gap-0.5"
                    >
                      {stars}
                      <Star className="size-3 fill-current" />
                    </span>
                    <Progress
                      value={(count / total) * 100}
                      aria-label={t(
                        stars === 1
                          ? "vendor.reputation.starsRowOne"
                          : "vendor.reputation.starsRow",
                        { stars }
                      )}
                      className={PROGRESS_TOKENS}
                    />
                    <span className="w-8 shrink-0 text-end tabular-nums">
                      {formatCount(count, locale)}
                    </span>
                  </li>
                )
              })}
            </ul>
          </>
        )}

        <Separator id="vendor-reputation-separator" />

        <dl id="vendor-reputation-stats" className="m-0 grid grid-cols-2 gap-4">
          <div className="flex flex-col gap-0.5">
            <dt className={STAT_LABEL}>{t("vendor.reputation.exchanges")}</dt>
            <dd
              id="vendor-reputation-exchanges"
              className="m-0 font-heading text-[length:var(--typography-heading-small-size)] leading-[var(--typography-heading-small-line-height)] font-bold"
            >
              {formatCount(vendor.completedExchanges, locale)}
            </dd>
          </div>
          <div className="flex flex-col gap-0.5">
            <dt className={STAT_LABEL}>{t("vendor.reputation.response")}</dt>
            <dd
              id="vendor-reputation-response"
              className="m-0 font-heading text-[length:var(--typography-heading-small-size)] leading-[var(--typography-heading-small-line-height)] font-bold"
            >
              {t("vendor.reputation.responseValue", {
                minutes: vendor.responseMinutes,
              })}
            </dd>
          </div>
        </dl>
      </CardContent>
    </Card>
  )
}
