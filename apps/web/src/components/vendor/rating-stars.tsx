import { Star } from "lucide-react"

import { cn } from "@workspace/ui/lib/utils"

import { useI18n } from "@/i18n"
import { formatRating } from "@/lib/format"

interface RatingStarsProps {
  /** Mean rating on a 0–`max` scale. */
  rating: number
  max?: number
  className?: string
}

/**
 * Read-only star row that fills to the exact rating, not the nearest star —
 * a 4.7 must not look like a 5. An empty row sits underneath and an
 * identical filled row is clipped to the rating's share of the width over
 * it, so partial stars cost no extra markup per star.
 *
 * The whole row is one image to assistive tech, labelled with the number;
 * ten decorative SVGs would otherwise read as nothing.
 */
export function RatingStars({ rating, max = 5, className }: RatingStarsProps) {
  const { t, locale } = useI18n()
  const percent = Math.min(100, Math.max(0, (rating / max) * 100))

  const stars = Array.from({ length: max }, (_, index) => (
    <Star
      key={index}
      className="size-4 shrink-0 fill-current"
      aria-hidden="true"
    />
  ))

  return (
    <span
      role="img"
      aria-label={t("vendor.reputation.ratingLabel", {
        rating: formatRating(rating, locale),
        max,
      })}
      className={cn("relative inline-flex", className)}
    >
      <span className="flex text-[var(--color-outline-variant)]">{stars}</span>
      <span
        className="absolute inset-y-0 start-0 flex overflow-hidden text-[var(--color-tertiary)]"
        style={{ width: `${percent}%` }}
      >
        {stars}
      </span>
    </span>
  )
}
