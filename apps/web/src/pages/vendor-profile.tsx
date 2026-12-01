import { useEffect, useState } from "react"
import { useParams } from "react-router-dom"

import { ListingCard } from "@/components/listing-card"
import { SiteFooter } from "@/components/site-footer"
import { SiteHeader } from "@/components/site-header"
import { fromPublishedListing } from "@/data/listings"
import { useI18n } from "@/i18n"
import { ApiError, getSeller, type SellerProfile } from "@/lib/api"

export function VendorProfilePage() {
  const { slug } = useParams()
  return slug ? <SellerPage key={slug} slug={slug} /> : null
}

function SellerPage({ slug }: { slug: string }) {
  const { t } = useI18n()
  const [seller, setSeller] = useState<SellerProfile | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let current = true
    getSeller(slug).then(
      (profile) => {
        if (current) setSeller(profile)
      },
      (err: unknown) => {
        if (current)
          setError(
            err instanceof ApiError && err.status === 404
              ? "market.sellerMissing"
              : "market.error"
          )
      }
    )
    return () => {
      current = false
    }
  }, [slug])

  return (
    <div className="flex min-h-svh flex-col">
      <SiteHeader pageOwnsHeading />
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-5 p-6">
        <h1 className="font-heading text-3xl font-bold">
          {seller?.name ?? t("market.seller")}
        </h1>
        {seller ? (
          <section aria-label={t("vendor.products.heading")}>
            {seller.listings.length === 0 ? (
              <p>{t("market.noListings")}</p>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {seller.listings.map((item) => (
                  <ListingCard
                    key={item.id}
                    listing={fromPublishedListing(item)}
                    showIdentity={false}
                  />
                ))}
              </div>
            )}
          </section>
        ) : (
          <p role="status">{t(error ?? "market.loading")}</p>
        )}
      </main>
      <SiteFooter />
    </div>
  )
}
