import { ListingDetailLink } from "@/components/listing-detail-link"
import { ListingCategoryBadges } from "@/components/categories/listing-category-badges"
import { Coins, MapPin, Repeat } from "lucide-react"
import { cva, type VariantProps } from "class-variance-authority"

import {
  Avatar,
  AvatarBadge,
  AvatarFallback,
} from "@workspace/ui/components/avatar"
import { Badge } from "@workspace/ui/components/badge"
import { Button } from "@workspace/ui/components/button"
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

import {
  listingText,
  type ExchangeTone,
  type ListingConfig,
} from "@/data/listings"
import type { Category } from "@/data/categories"
import { useI18n } from "@/i18n"
import { LIMEN_CARD_SURFACE } from "@/lib/card-surface"

import "./listing-media.css"

/** Icon paired with each exchange tone, shown beside the price. */
const EXCHANGE_ICONS: Record<ExchangeTone, typeof Coins> = {
  pesos: Coins,
  trueque: Repeat,
}

const listingCardVariants = cva(
  ["group/listing-card relative pt-0", LIMEN_CARD_SURFACE],
  {
    variants: {
      size: {
        xl: "gap-[var(--component-card-gap)]",
        rg: "gap-3",
        sm: "gap-2",
      },
    },
    defaultVariants: { size: "xl" },
  }
)

const listingTitleVariants = cva("font-semibold", {
  variants: {
    size: {
      xl: "text-[length:var(--typography-heading-medium-size)] leading-[var(--typography-heading-medium-line-height)]",
      rg: "line-clamp-2 text-[length:var(--typography-heading-small-size)] leading-[var(--typography-heading-small-line-height)]",
      sm: "line-clamp-1 text-[length:var(--typography-label-large-size)] leading-[var(--typography-label-large-line-height)]",
    },
  },
  defaultVariants: { size: "xl" },
})

const listingPriceVariants = cva("font-heading font-semibold", {
  variants: {
    size: {
      xl: "text-[length:var(--typography-heading-small-size)] leading-[var(--typography-heading-small-line-height)]",
      rg: "text-[length:var(--typography-label-large-size)] leading-[var(--typography-label-large-line-height)]",
      sm: "text-[length:var(--typography-label-medium-size)] leading-[var(--typography-label-medium-line-height)]",
    },
  },
  defaultVariants: { size: "xl" },
})

export type ListingCardSize = NonNullable<
  VariantProps<typeof listingCardVariants>["size"]
>

/**
 * Per-size choices that are component *props* rather than classes, plus the
 * structural cuts each density makes. Kept as data (not CSS `hidden`) so the
 * CardHeader grid doesn't reserve a row for a description that isn't there.
 */
const SIZE_CONFIG = {
  xl: {
    card: "default",
    avatar: "lg",
    button: "default",
    showAuthor: true,
    showBody: true,
    showMeta: true,
  },
  rg: {
    card: "sm",
    avatar: "default",
    button: "sm",
    showAuthor: true,
    showBody: true,
    showMeta: true,
  },
  sm: {
    card: "sm",
    avatar: "sm",
    button: "sm",
    showAuthor: false,
    showBody: false,
    showMeta: false,
  },
} as const

export function ListingCard({
  listing,
  size = "xl",
  showIdentity = true,
  categoryCatalog = [],
  className,
}: {
  listing: ListingConfig
  size?: ListingCardSize
  /** Drops the vendor's avatar and "by …" line. For surfaces that already
   *  say whose listings these are (the vendor profile), where repeating the
   *  byline on every card is noise. */
  showIdentity?: boolean
  categoryCatalog?: Category[]
  className?: string
}) {
  const { t, locale } = useI18n()
  const { slug, thumbClassName, image, tone, actionLabelKey, actionVariant } =
    listing
  const cfg = SIZE_CONFIG[size]
  const href = `/listings/${slug}`
  const { title, author, price, body, meta } = listingText(listing, t, locale)
  const authorInitials = deriveInitials(author)
  const ExchangeIcon = EXCHANGE_ICONS[tone]

  return (
    <Card
      id={`listing-card-${slug}`}
      data-size-variant={size}
      size={cfg.card}
      className={cn(listingCardVariants({ size }), className)}
    >
      {/* Media leads the card and bleeds to its edges — the Card's own
          overflow-hidden clips the corners, so no rounding is set here. */}
      <ListingDetailLink to={href} className="contents">
        <div className={`${thumbClassName} limen-thumb--bleed`}>
          {image ? <img src={image} alt={title} loading="lazy" /> : null}
        </div>
      </ListingDetailLink>

      {/* Exchange chips overlay the media (Figma: top-start, 8px apart). */}
      <div className="absolute start-3 top-3 flex gap-2">
        <Badge variant={tone} dot>
          {t(`exchange.${tone}`)}
        </Badge>
        {listing.published?.kind === "services" && (
          <Badge variant="secondary">{t("listingResults.kindServices")}</Badge>
        )}
      </div>

      {/* Avatar spans both title rows, so the header grid gains a leading
          auto column on top of shadcn's [1fr_auto] action split. */}
      <CardHeader
        className={cn(
          "gap-x-3",
          showIdentity &&
            "has-data-[slot=card-action]:grid-cols-[auto_1fr_auto]"
        )}
      >
        {showIdentity && (
          <Avatar
            size={cfg.avatar}
            className={cn(
              "row-start-1 self-center",
              cfg.showAuthor && "row-span-2"
            )}
          >
            <AvatarFallback className="bg-primary/10 text-[length:var(--type-size-xs)] font-semibold text-primary">
              {authorInitials}
            </AvatarFallback>
            {size === "xl" && <AvatarBadge />}
          </Avatar>
        )}
        <ListingDetailLink to={href} className="contents">
          <CardTitle
            className={cn(
              showIdentity && "col-start-2",
              listingTitleVariants({ size })
            )}
          >
            {title}
          </CardTitle>
          {showIdentity && cfg.showAuthor && (
            <CardDescription className="col-start-2 text-[length:var(--typography-label-medium-size)] leading-[var(--typography-label-medium-line-height)]">
              {t("listing.postedBy", { name: author })}
            </CardDescription>
          )}
        </ListingDetailLink>
        <CardAction
          className={cn(
            "flex items-center gap-1.5 self-center",
            showIdentity && "col-start-3"
          )}
        >
          <ExchangeIcon
            className="size-4 text-muted-foreground"
            aria-hidden="true"
          />
          <span className={listingPriceVariants({ size })}>{price}</span>
        </CardAction>
      </CardHeader>

      {((listing.published?.categories?.length ?? 0) > 0 ||
        listing.category) && (
        <CardContent>
          <ListingCategoryBadges
            slugs={listing.published?.categories ?? [listing.category]}
            catalog={categoryCatalog}
            limit={3}
          />
          {cfg.showBody && (
            <ListingDetailLink to={href} className="contents">
              <p
                className={cn(
                  "m-0 text-[length:var(--typography-body-medium-size)] leading-[var(--typography-body-medium-line-height)] text-muted-foreground",
                  size === "rg" && "line-clamp-2"
                )}
              >
                {body}
              </p>
            </ListingDetailLink>
          )}
        </CardContent>
      )}

      <CardFooter className="justify-between gap-3">
        {cfg.showMeta ? (
          <p className="m-0 flex items-center gap-1 text-[length:var(--typography-label-small-size)] leading-[var(--typography-label-small-line-height)] text-muted-foreground">
            <MapPin className="size-4" aria-hidden="true" />
            {meta}
          </p>
        ) : (
          <span aria-hidden="true" />
        )}
        {listing.published ? (
          <Button
            variant={actionVariant}
            size={cfg.button}
            render={<ListingDetailLink to={href} />}
            nativeButton={false}
          >
            {t("listing.view")}
          </Button>
        ) : (
          <Button variant={actionVariant} size={cfg.button}>
            {t(actionLabelKey)}
          </Button>
        )}
      </CardFooter>
    </Card>
  )
}
