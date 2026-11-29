import { Link, Navigate, useParams } from "react-router-dom"

import { Badge } from "@workspace/ui/components/badge"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@workspace/ui/components/breadcrumb"
import { Button } from "@workspace/ui/components/button"
import { Separator } from "@workspace/ui/components/separator"

import { SiteFooter } from "@/components/site-footer"
import { SiteHeader } from "@/components/site-header"
import "@/components/listing-media.css"
import { getListing } from "@/data/listings"
import { useI18n } from "@/i18n"

export function ListingDetailPage() {
  const { slug } = useParams()
  const { t } = useI18n()
  const listing = getListing(slug)

  if (!listing) {
    return <Navigate to="/" replace />
  }

  const {
    vendor,
    thumbClassName,
    image,
    tone,
    category,
    actionLabelKey,
    actionVariant,
  } = listing

  return (
    <div
      id="listing-detail-page"
      data-listing={slug}
      className="flex min-h-svh flex-col bg-background font-sans text-[length:var(--typography-body-medium-size)] leading-[var(--typography-body-medium-line-height)] tracking-[var(--typography-body-medium-tracking)] text-foreground antialiased"
    >
      {/* the listing's title is the page's subject, so the brand is not this page's h1. */}
      <SiteHeader pageOwnsHeading />

      <main
        id="listing-detail-main"
        className="mx-auto flex w-full max-w-3xl flex-col gap-5 p-6"
      >
        <Breadcrumb id="listing-detail-breadcrumb">
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink
                id="listing-detail-breadcrumb-home"
                render={<Link to="/" />}
              >
                {t("nav.home")}
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem id="listing-detail-breadcrumb-category">
              {t(`category.${category}`)}
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage id="listing-detail-breadcrumb-current">
                {t(`listing.${slug}.title`)}
              </BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>

        <div id="listing-detail-media" className={thumbClassName}>
          {image ? <img src={image} alt={t(`listing.${slug}.title`)} /> : null}
        </div>

        <div id="listing-detail-header" className="flex flex-col gap-2">
          <Badge
            id="listing-detail-exchange-badge"
            variant={tone}
            dot
            className="self-start"
          >
            {t(`exchange.${tone}`)}
          </Badge>
          <h1
            id="listing-detail-title"
            className="m-0 font-heading text-[length:var(--typography-display-small-size)] leading-[var(--typography-display-small-line-height)] font-bold"
          >
            {t(`listing.${slug}.title`)}
          </h1>
          <p
            id="listing-detail-author"
            className="m-0 text-[length:var(--typography-label-medium-size)] leading-[var(--typography-label-medium-line-height)] font-semibold text-primary"
          >
            <Link
              id="listing-detail-author-link"
              to={`/vendors/${vendor}`}
              className="text-inherit no-underline hover:underline focus-visible:underline"
            >
              {t("listing.postedBy", { name: t(`vendor.${vendor}.name`) })}
            </Link>
          </p>
        </div>

        <Separator id="listing-detail-separator" />

        <p
          id="listing-detail-body"
          className="m-0 text-[length:var(--typography-body-large-size)] leading-[var(--typography-body-large-line-height)] text-foreground"
        >
          {t(`listing.${slug}.body`)}
        </p>

        <div
          id="listing-detail-actions"
          className="flex items-end justify-between gap-4"
        >
          <div id="listing-detail-pricing" className="flex flex-col">
            <p
              id="listing-detail-price"
              className="m-0 font-heading text-[length:var(--typography-heading-large-size)] leading-[var(--typography-heading-large-line-height)] font-semibold"
            >
              {t(`listing.${slug}.price`)}
            </p>
            <p
              id="listing-detail-meta"
              className="m-0 text-[length:var(--typography-label-medium-size)] leading-[var(--typography-label-medium-line-height)] text-muted-foreground"
            >
              {t(`listing.${slug}.meta`)}
            </p>
          </div>
          <Button id="listing-detail-action-button" variant={actionVariant}>
            {t(actionLabelKey)}
          </Button>
        </div>
      </main>

      <SiteFooter />
    </div>
  )
}
