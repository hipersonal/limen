import { Link, Navigate, useParams } from "react-router-dom"
import { PackageOpen } from "lucide-react"

import { Badge } from "@workspace/ui/components/badge"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@workspace/ui/components/breadcrumb"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@workspace/ui/components/empty"

import { ListingCard } from "@/components/listing-card"
import { SiteFooter } from "@/components/site-footer"
import { SiteHeader } from "@/components/site-header"
import { VendorSidebar } from "@/components/vendor/vendor-sidebar"
import { getVendor, listingsForVendor } from "@/data/vendors"
import { useI18n } from "@/i18n"

/**
 * A vendor's public profile: who they are, how the neighborhood rates them
 * and how to reach them on one side, everything they have on offer on the
 * other. Sibling of the listing detail page — same shell, same breadcrumb —
 * reached from the byline there.
 */
export function VendorProfilePage() {
  const { slug } = useParams()
  const { t } = useI18n()
  const vendor = getVendor(slug)

  if (!vendor) {
    return <Navigate to="/" replace />
  }

  const listings = listingsForVendor(vendor.slug)
  const name = t(`vendor.${vendor.slug}.name`)

  return (
    <div
      id="vendor-page"
      data-vendor={vendor.slug}
      className="flex min-h-svh flex-col bg-background font-sans text-[length:var(--typography-body-medium-size)] leading-[var(--typography-body-medium-line-height)] tracking-[var(--typography-body-medium-tracking)] text-foreground antialiased"
    >
      {/* the vendor's name is the page's subject, so the brand is not this page's h1. */}
      <SiteHeader pageOwnsHeading />

      <main
        id="vendor-main"
        className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-5 p-4 sm:p-6"
      >
        <Breadcrumb id="vendor-breadcrumb">
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink
                id="vendor-breadcrumb-home"
                render={<Link to="/" />}
              >
                {t("nav.home")}
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem id="vendor-breadcrumb-city">
              {t(`city.${vendor.city}`)}
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage id="vendor-breadcrumb-current">
                {name}
              </BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>

        <div
          id="vendor-layout"
          className="flex flex-col gap-6 lg:flex-row lg:items-start"
        >
          <VendorSidebar vendor={vendor} />

          <section
            id="vendor-products"
            aria-labelledby="vendor-products-heading"
            className="flex min-w-0 flex-1 flex-col gap-5"
          >
            <div
              id="vendor-products-header"
              className="flex items-center justify-between gap-3"
            >
              <h2
                id="vendor-products-heading"
                className="m-0 font-heading text-[length:var(--typography-heading-large-size)] leading-[var(--typography-heading-large-line-height)] font-bold"
              >
                {t("vendor.products.heading")}
              </h2>
              <Badge id="vendor-products-count" variant="secondary">
                {t(
                  listings.length === 1
                    ? "vendor.products.countOne"
                    : "vendor.products.count",
                  { count: listings.length }
                )}
              </Badge>
            </div>

            {listings.length > 0 ? (
              <div
                id="vendor-products-grid"
                className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3"
              >
                {listings.map((listing) => (
                  <ListingCard
                    key={listing.slug}
                    listing={listing}
                    size="rg"
                    showIdentity={false}
                  />
                ))}
              </div>
            ) : (
              <Empty id="vendor-products-empty" className="border">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <PackageOpen aria-hidden="true" />
                  </EmptyMedia>
                  <EmptyTitle>{t("vendor.products.emptyTitle")}</EmptyTitle>
                  <EmptyDescription>
                    {t("vendor.products.emptyDescription")}
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            )}
          </section>
        </div>
      </main>

      <SiteFooter />
    </div>
  )
}
