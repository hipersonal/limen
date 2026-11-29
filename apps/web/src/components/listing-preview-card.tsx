import { Coins, MapPin, Repeat } from "lucide-react"

import { Avatar, AvatarFallback } from "@workspace/ui/components/avatar"
import { Badge } from "@workspace/ui/components/badge"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import { deriveInitials } from "@workspace/ui/lib/initials"
import { cn } from "@workspace/ui/lib/utils"

import type { ListingMode } from "@/lib/api"
import { useI18n } from "@/i18n"
import { LIMEN_CARD_SURFACE } from "@/lib/card-surface"

import "./listing-media.css"

/**
 * A listing card for data that isn't a fixture: what someone is typing into
 * the publication page, or what the server just stored. Sibling of
 * `ListingCard` (same card, media, header and footer structure) but fed plain
 * values instead of a `ListingConfig` plus i18n keys, because a published
 * listing's words are its author's, not dictionary entries.
 */
export function ListingPreviewCard({
  title,
  description,
  mode,
  price,
  imageUrl,
  author,
  place,
  className,
}: {
  title: string
  description: string
  mode: ListingMode
  /** Already formatted; null while it isn't known yet, or for barter only. */
  price: string | null
  imageUrl: string | null
  author: string
  /** City and pickup note, joined for the footer. */
  place: string
  className?: string
}) {
  const { t } = useI18n()
  const acceptsPesos = mode === "pesos" || mode === "both"
  const acceptsTrueque = mode === "trueque" || mode === "both"
  const ExchangeIcon = acceptsPesos ? Coins : Repeat

  return (
    <Card
      data-slot="listing-preview-card"
      size="sm"
      className={cn("relative gap-3 pt-0", LIMEN_CARD_SURFACE, className)}
    >
      <div className="limen-thumb veg limen-thumb--bleed">
        {imageUrl ? <img src={imageUrl} alt="" /> : null}
      </div>

      <div className="absolute start-3 top-3 flex gap-2">
        {acceptsPesos && (
          <Badge variant="pesos" dot>
            {t("exchange.pesos")}
          </Badge>
        )}
        {acceptsTrueque && (
          <Badge variant="trueque" dot>
            {t("exchange.trueque")}
          </Badge>
        )}
      </div>

      <CardHeader className="gap-x-3 has-data-[slot=card-action]:grid-cols-[auto_1fr_auto]">
        <Avatar size="default" className="row-span-2 row-start-1 self-center">
          <AvatarFallback className="bg-primary/10 text-[length:var(--type-size-xs)] font-semibold text-primary">
            {deriveInitials(author)}
          </AvatarFallback>
        </Avatar>
        <CardTitle
          className={cn(
            "col-start-2 line-clamp-2 text-[length:var(--typography-heading-small-size)] leading-[var(--typography-heading-small-line-height)] font-semibold",
            !title && "text-muted-foreground"
          )}
        >
          {title || t("publish.preview.untitled")}
        </CardTitle>
        <CardDescription className="col-start-2 text-[length:var(--typography-label-medium-size)] leading-[var(--typography-label-medium-line-height)]">
          {t("listing.postedBy", { name: author })}
        </CardDescription>
        <CardAction className="col-start-3 flex items-center gap-1.5 self-center">
          <ExchangeIcon
            className="size-4 text-muted-foreground"
            aria-hidden="true"
          />
          <span className="font-heading text-[length:var(--typography-label-large-size)] leading-[var(--typography-label-large-line-height)] font-semibold">
            {price ?? (acceptsPesos ? "–" : t("publish.preview.barterOnly"))}
          </span>
        </CardAction>
      </CardHeader>

      <CardContent>
        <p
          className={cn(
            "m-0 line-clamp-2 text-[length:var(--typography-body-medium-size)] leading-[var(--typography-body-medium-line-height)] text-muted-foreground",
            !description && "italic"
          )}
        >
          {description || t("publish.preview.noDescription")}
        </p>
      </CardContent>

      {place && (
        <CardFooter>
          <p className="m-0 flex items-center gap-1 text-[length:var(--typography-label-small-size)] leading-[var(--typography-label-small-line-height)] text-muted-foreground">
            <MapPin className="size-4 shrink-0" aria-hidden="true" />
            {place}
          </p>
        </CardFooter>
      )}
    </Card>
  )
}
