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
  getSellerListingPage,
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
  const [listings, setListings] = useState<SellerProfile["listings"]>([])
  const [nextListingOffset, setNextListingOffset] = useState<number | null>(
    null
  )
  const [listingsFailed, setListingsFailed] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [blocked, setBlocked] = useState<boolean | null>(null)
  const [blockBusy, setBlockBusy] = useState(false)
  const [blockError, setBlockError] = useState(false)

  useEffect(() => {
    let current = true
    Promise.all([getSeller(slug, false), getSellerListingPage(slug)]).then(
      ([profile, page]) => {
        if (!current) return
        setSeller(profile)
        setListings(page.items)
        setNextListingOffset(page.next_offset)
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

  async function loadMoreListings() {
    if (nextListingOffset === null || loadingMore) return
    setLoadingMore(true)
    setListingsFailed(false)
    try {
      const page = await getSellerListingPage(slug, nextListingOffset)
      setListings((current) => [...current, ...page.items])
      setNextListingOffset(page.next_offset)
    } catch {
      setListingsFailed(true)
    } finally {
      setLoadingMore(false)
    }
  }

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
            {listings.length === 0 ? (
              <p>{t("market.noListings")}</p>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {listings.map((item) => (
                  <ListingCard
                    key={item.id}
                    listing={fromPublishedListing(item)}
                    size="rg"
                    showIdentity={false}
                    categoryCatalog={categoryCatalog.categories}
                  />
                ))}
              </div>
            )}
            {listingsFailed && (
              <p role="alert" className="mt-4 text-sm text-destructive">
                {t("market.error")}
              </p>
            )}
            {nextListingOffset !== null && (
              <div className="mt-6 flex justify-center">
                <Button
                  variant="outline"
                  disabled={loadingMore}
                  onClick={() => void loadMoreListings()}
                >
                  {loadingMore ? t("market.loading") : t("home.loadMore")}
                </Button>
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
