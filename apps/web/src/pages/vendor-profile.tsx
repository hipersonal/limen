import { useEffect, useState } from "react"
import { useParams } from "react-router-dom"

import { ListingCard } from "@/components/listing-card"
import { Button } from "@workspace/ui/components/button"
import { SiteFooter } from "@/components/site-footer"
import { SiteHeader } from "@/components/site-header"
import { fromPublishedListing } from "@/data/listings"
import { useCategoryCatalog } from "@/data/use-category-catalog"
import { useI18n } from "@/i18n"
import {
  ApiError,
  getMemberBlockState,
  getSeller,
  setMemberBlocked,
  type SellerProfile,
} from "@/lib/api"
import { useAdminAuth } from "@/lib/admin-auth"

export function VendorProfilePage() {
  const { slug } = useParams()
  return slug ? <SellerPage key={slug} slug={slug} /> : null
}

function SellerPage({ slug }: { slug: string }) {
  const { t } = useI18n()
  const categoryCatalog = useCategoryCatalog()
  const { state: auth } = useAdminAuth()
  const [seller, setSeller] = useState<SellerProfile | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [blocked, setBlocked] = useState<boolean | null>(null)
  const [blockBusy, setBlockBusy] = useState(false)
  const [blockError, setBlockError] = useState(false)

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

  useEffect(() => {
    if (
      !seller ||
      auth.status !== "authenticated" ||
      seller.id === auth.user.id
    )
      return
    let current = true
    getMemberBlockState(seller.id).then(
      (result) => {
        if (current) setBlocked(result.blocked)
      },
      () => {
        if (current) setBlockError(true)
      }
    )
    return () => {
      current = false
    }
  }, [auth, seller])

  async function toggleBlock() {
    if (!seller || blocked === null || blockBusy) return
    setBlockBusy(true)
    setBlockError(false)
    try {
      const result = await setMemberBlocked(seller.id, !blocked)
      setBlocked(result.blocked)
    } catch {
      setBlockError(true)
    } finally {
      setBlockBusy(false)
    }
  }

  return (
    <div className="flex min-h-svh flex-col">
      <SiteHeader pageOwnsHeading />
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-5 p-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="m-0 font-heading text-3xl font-bold">
            {seller?.name ?? t("market.seller")}
          </h1>
          {seller &&
            auth.status === "authenticated" &&
            seller.id !== auth.user.id && (
              <Button
                variant="outline"
                disabled={blocked === null || blockBusy}
                onClick={() => void toggleBlock()}
              >
                {t(blocked ? "market.unblockMember" : "market.blockMember")}
              </Button>
            )}
        </header>
        {blocked && (
          <p role="status" className="text-sm text-muted-foreground">
            {t("market.memberSilenced")}
          </p>
        )}
        {blockError && (
          <p role="alert" className="text-sm text-destructive">
            {t("market.error")}
          </p>
        )}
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
                    categoryCatalog={categoryCatalog.categories}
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
