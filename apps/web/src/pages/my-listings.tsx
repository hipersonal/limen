import { useEffect, useState } from "react"
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom"
import { Badge } from "@workspace/ui/components/badge"
import { Button } from "@workspace/ui/components/button"
import { ListingResults } from "@/components/listing-results"
import { MemberPageContent, MemberPageFrame, MemberPageNotice } from "@/components/member-page"
import { fromPublishedListing, type ListingConfig } from "@/data/listings"
import { useI18n } from "@/i18n"
import { useAdminAuth } from "@/lib/admin-auth"
import { getMyListings, setListingPaused, type PublishedListing } from "@/lib/api"

export default function MyListingsPage() {
  const { t } = useI18n()
  const { state } = useAdminAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [items, setItems] = useState<PublishedListing[] | null>(null)
  const [error, setError] = useState(false)
  const [retry, setRetry] = useState(0)
  const [busy, setBusy] = useState<number | null>(null)
  const [actionFailed, setActionFailed] = useState<number | null>(null)
  const userId = state.status === "authenticated" ? state.user.id : null

  useEffect(() => {
    if (userId === null) return
    let current = true
    async function load() {
      const all: PublishedListing[] = []
      for (let offset = 0; ; offset += 50) {
        const page = await getMyListings(offset)
        all.push(...page)
        if (page.length < 50) break
      }
      if (current) { setItems(all); setError(false) }
    }
    void load().catch(() => { if (current) setError(true) })
    return () => { current = false }
  }, [userId, retry])

  if (state.status === "anonymous") return <Navigate to="/login" replace state={{ from: location }} />

  function actions(listing: ListingConfig) {
    const item = listing.published
    if (!item) return null
    const status = item.transaction_state === "reserved" ? "market.listingReserved"
      : item.transaction_state === "sold" ? "market.listingSold"
      : item.owner_paused ? "market.listingPaused"
      : !item.is_published ? "market.listingHidden" : null
    return (
      <div className="flex flex-wrap items-center gap-2 px-2 pb-3">
        {status && <Badge variant="outline">{t(status)}</Badge>}
        {item.transaction_state === "available" && (
          <Button size="sm" variant="outline" render={<Link to={`/listings/${item.id}/edit`} />} nativeButton={false}>
            {t("webListing.editTitle")}
          </Button>
        )}
        {item.is_published && item.transaction_state === "available" && (
          <Button size="sm" variant="outline" disabled={busy === item.id} onClick={() => {
            setBusy(item.id); setActionFailed(null)
            setListingPaused(item.id, !item.owner_paused).then(
              (updated) => setItems((current) => current?.map((entry) => entry.id === updated.id ? updated : entry) ?? null),
              () => setActionFailed(item.id)
            ).finally(() => setBusy(null))
          }}>
            {t(item.owner_paused ? "market.reactivateListing" : "market.pauseListing")}
          </Button>
        )}
        {actionFailed === item.id && <span role="alert" className="text-sm text-destructive">{t("market.error")}</span>}
      </div>
    )
  }

  return (
    <MemberPageFrame viewport>
      <MemberPageContent width="wide" className="min-h-0 gap-0 px-4 py-3 sm:px-6">
        {error ? <MemberPageNotice kind="error" action={<Button size="sm" variant="outline" onClick={() => { setError(false); setRetry((n) => n + 1) }}>{t("webListing.retry")}</Button>}>{t("market.error")}</MemberPageNotice>
          : !items || state.status === "loading" ? <MemberPageNotice kind="loading">{t("market.loading")}</MemberPageNotice>
          : <div className="relative min-h-0 flex-1"><ListingResults listings={items.map(fromPublishedListing)} title={t("market.myListings")} emptyMessage={t("market.noListingsOnPage")} onBack={() => navigate("/")} itemActions={actions} ownerListingsLayout headerAction={<Button size="sm" render={<Link to="/publish" />} nativeButton={false}>{t("nav.publish")}</Button>} /></div>}
      </MemberPageContent>
    </MemberPageFrame>
  )
}
