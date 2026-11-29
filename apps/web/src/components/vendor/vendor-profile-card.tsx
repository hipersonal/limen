import { BadgeCheck, CalendarDays, MapPin } from "lucide-react"

import { Avatar, AvatarFallback } from "@workspace/ui/components/avatar"
import { Badge } from "@workspace/ui/components/badge"
import { Card, CardContent } from "@workspace/ui/components/card"
import { deriveInitials } from "@workspace/ui/lib/initials"
import { Separator } from "@workspace/ui/components/separator"
import { cn } from "@workspace/ui/lib/utils"

import { vendorExchangeTones, type VendorConfig } from "@/data/vendors"
import { useI18n } from "@/i18n"
import { LIMEN_CARD_SURFACE } from "@/lib/card-surface"

import "../listing-media.css"

/**
 * Who the vendor is: cover, avatar, name, where they are, what they accept,
 * and a short bio. Owns the page's <h1> — the name is the page's subject.
 *
 * The cover reuses the token-built `limen-thumb` gradients the listing
 * thumbnails use, bled to the card edges the same way (the Card's own
 * overflow-hidden rounds the corners). The avatar takes its size from the
 * `--component-avatar-size-lg` token and overlaps the cover by half.
 */
export function VendorProfileCard({
  vendor,
  className,
}: {
  vendor: VendorConfig
  className?: string
}) {
  const { t } = useI18n()
  const { slug } = vendor
  const name = t(`vendor.${slug}.name`)
  const tones = vendorExchangeTones(slug)

  return (
    <Card
      id="vendor-profile-card"
      data-vendor={slug}
      size="sm"
      className={cn(
        LIMEN_CARD_SURFACE,
        "gap-[var(--component-card-gap)] pt-0",
        className
      )}
    >
      <div
        id="vendor-profile-cover"
        aria-hidden="true"
        className={cn(vendor.coverClassName, "limen-thumb--bleed h-24")}
      />

      <CardContent className="flex flex-col gap-3">
        <Avatar
          id="vendor-profile-avatar"
          className="-mt-11 size-[var(--component-avatar-size-lg)] ring-4 ring-card"
        >
          <AvatarFallback className="bg-primary/10 font-heading text-[length:var(--typography-heading-medium-size)] font-semibold text-primary">
            {deriveInitials(name)}
          </AvatarFallback>
        </Avatar>

        <div id="vendor-profile-heading" className="flex flex-col gap-1">
          <h1
            id="vendor-profile-name"
            className="m-0 font-heading text-[length:var(--typography-heading-large-size)] leading-[var(--typography-heading-large-line-height)] font-bold"
          >
            {name}
          </h1>
          <p
            id="vendor-profile-location"
            className="m-0 flex items-center gap-1 text-[length:var(--typography-label-medium-size)] leading-[var(--typography-label-medium-line-height)] text-muted-foreground"
          >
            <MapPin className="size-4 shrink-0" aria-hidden="true" />
            {t(`vendor.${slug}.neighborhood`)}
          </p>
        </div>

        <div id="vendor-profile-badges" className="flex flex-wrap gap-2">
          {vendor.verified && (
            <Badge id="vendor-profile-verified" variant="neutral">
              <BadgeCheck data-icon="inline-start" aria-hidden="true" />
              {t("vendor.verified")}
            </Badge>
          )}
          {tones.map((tone) => (
            <Badge
              key={tone}
              id={`vendor-profile-tone-${tone}`}
              variant={tone}
              dot
            >
              {t(`exchange.${tone}`)}
            </Badge>
          ))}
        </div>

        <p
          id="vendor-profile-bio"
          className="m-0 text-[length:var(--typography-body-medium-size)] leading-[var(--typography-body-medium-line-height)] text-muted-foreground"
        >
          {t(`vendor.${slug}.bio`)}
        </p>

        <Separator id="vendor-profile-separator" />

        <p
          id="vendor-profile-member-since"
          className="m-0 flex items-center gap-1.5 text-[length:var(--typography-label-medium-size)] leading-[var(--typography-label-medium-line-height)] text-muted-foreground"
        >
          <CalendarDays className="size-4 shrink-0" aria-hidden="true" />
          {t("vendor.memberSince", { year: vendor.memberSince })}
        </p>
      </CardContent>
    </Card>
  )
}
