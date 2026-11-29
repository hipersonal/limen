import type { LucideIcon } from "lucide-react"
import { Clock, Mail, MapPin, MessageSquare, Phone } from "lucide-react"

import { Button } from "@workspace/ui/components/button"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import { Separator } from "@workspace/ui/components/separator"
import { cn } from "@workspace/ui/lib/utils"

import type { VendorConfig } from "@/data/vendors"
import { useI18n } from "@/i18n"
import { LIMEN_CARD_SURFACE } from "@/lib/card-surface"

const DETAIL_LABEL =
  "text-[length:var(--type-size-xs)] font-semibold tracking-[var(--type-tracking-wider)] text-muted-foreground uppercase"

const DETAIL_LINK =
  "text-primary no-underline hover:underline focus-visible:underline"

function ContactDetail({
  id,
  icon: Icon,
  label,
  children,
}: {
  id: string
  icon: LucideIcon
  label: string
  children: React.ReactNode
}) {
  return (
    <div id={id} className="flex items-start gap-3">
      {/* Fixed icon slot so every row's text starts on the same edge. */}
      <Icon
        className="mt-0.5 size-4 shrink-0 text-muted-foreground"
        aria-hidden="true"
      />
      <div className="flex min-w-0 flex-col gap-0.5">
        <dt className={DETAIL_LABEL}>{label}</dt>
        <dd className="m-0 text-[length:var(--typography-body-medium-size)] leading-[var(--typography-body-medium-line-height)] break-words">
          {children}
        </dd>
      </div>
    </div>
  )
}

/**
 * How to reach the vendor. One primary action — message — and the plain
 * details underneath, each phone and email a tap-to-use link. The message
 * button is inert for now: there is no inbox to open until messaging lands,
 * same as the header's Messages entry.
 */
export function VendorContactCard({
  vendor,
  className,
}: {
  vendor: VendorConfig
  className?: string
}) {
  const { t } = useI18n()
  const { phone, email, address } = vendor.contact

  return (
    <Card
      id="vendor-contact-card"
      size="sm"
      className={cn(
        LIMEN_CARD_SURFACE,
        "gap-[var(--component-card-gap)]",
        className
      )}
    >
      <CardHeader>
        <CardTitle
          id="vendor-contact-title"
          role="heading"
          aria-level={2}
          className="text-[length:var(--typography-heading-small-size)] leading-[var(--typography-heading-small-line-height)] font-semibold"
        >
          {t("vendor.contact.title")}
        </CardTitle>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        <Button id="vendor-contact-message" className="w-full gap-1.5">
          <MessageSquare aria-hidden="true" />
          {t("vendor.contact.message")}
        </Button>

        <Separator id="vendor-contact-separator" />

        <dl id="vendor-contact-details" className="m-0 flex flex-col gap-3">
          <ContactDetail
            id="vendor-contact-phone"
            icon={Phone}
            label={t("vendor.contact.phone")}
          >
            {/* tel: wants digits only; the spaced form is for reading. */}
            <a
              href={`tel:${phone.replace(/[^\d+]/g, "")}`}
              className={DETAIL_LINK}
            >
              {phone}
            </a>
          </ContactDetail>
          <ContactDetail
            id="vendor-contact-email"
            icon={Mail}
            label={t("vendor.contact.email")}
          >
            <a href={`mailto:${email}`} className={DETAIL_LINK}>
              {email}
            </a>
          </ContactDetail>
          <ContactDetail
            id="vendor-contact-address"
            icon={MapPin}
            label={t("vendor.contact.address")}
          >
            {address}
          </ContactDetail>
          <ContactDetail
            id="vendor-contact-hours"
            icon={Clock}
            label={t("vendor.contact.hours")}
          >
            {t(`vendor.${vendor.slug}.hours`)}
          </ContactDetail>
        </dl>
      </CardContent>
    </Card>
  )
}
