import { useEffect, useState } from "react"
import { Link, Navigate, useLocation } from "react-router-dom"

import { Badge } from "@workspace/ui/components/badge"
import { Button } from "@workspace/ui/components/button"
import { Card, CardContent } from "@workspace/ui/components/card"

import {
  MemberPageContent,
  MemberPageFrame,
  MemberPageNotice,
  MemberPageTitle,
} from "@/components/member-page"
import { useI18n } from "@/i18n"
import { useAdminAuth } from "@/lib/admin-auth"
import {
  getMyListings,
  setListingPaused,
  type PublishedListing,
} from "@/lib/api"

const PAGE_SIZE = 50

export default function MyListingsPage() {
  const { t } = useI18n()
  const { state } = useAdminAuth()
  const location = useLocation()

  if (state.status === "anonymous") {
    return <Navigate to="/admin/login" replace state={{ from: location }} />
  }
  return (
    <MemberPageFrame>
      <MemberPageContent className="max-w-5xl gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <MemberPageTitle>
            {t("market.myListings")}
          </MemberPageTitle>
          <Button render={<Link to="/publish" />} nativeButton={false}>
            {t("nav.publish")}
          </Button>
        </div>
        {state.status === "authenticated" ? (
          <MyListingPages key={state.user.id} />
        ) : (
          <MemberPageNotice kind="loading">{t("market.loading")}</MemberPageNotice>
        )}
      </MemberPageContent>
    </MemberPageFrame>
  )
}

function MyListingPages() {
  const { t } = useI18n()
  const [offset, setOffset] = useState(0)
  const [result, setResult] = useState<{
    offset: number
    items?: PublishedListing[]
  } | null>(null)
  const [busy, setBusy] = useState<number | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let current = true
    getMyListings(offset).then(
      (items) => {
        if (current) setResult({ offset, items })
      },
      () => {
        if (current) setResult({ offset })
      }
    )
    return () => {
      current = false
    }
  }, [offset])

  if (result?.offset !== offset)
    return <MemberPageNotice kind="loading">{t("market.loading")}</MemberPageNotice>
  if (!result.items) return <MemberPageNotice kind="error">{t("market.error")}</MemberPageNotice>

  return (
    <>
      {result.items.length === 0 && (
        <MemberPageNotice kind="empty">{t("market.noListingsOnPage")}</MemberPageNotice>
      )}
      <ul className="space-y-3">
        {result.items.map((item) => (
          <li key={item.id}>
            <Card>
              <CardContent className="flex flex-wrap items-center gap-3 p-4">
            {item.images[0] && (
              <img
                src={item.images[0].url}
                alt=""
                className="size-14 rounded-md object-cover"
              />
            )}
            <div className="min-w-0 flex-1">
              <p className="font-semibold break-words">{item.title}</p>
              {item.transaction_state === "reserved" ? (
                <Badge variant="outline">{t("market.listingReserved")}</Badge>
              ) : item.transaction_state === "sold" ? (
                <Badge variant="outline">{t("market.listingSold")}</Badge>
              ) : item.owner_paused ? (
                <Badge variant="outline">{t("market.listingPaused")}</Badge>
              ) : !item.is_published ? (
                <Badge variant="outline">{t("market.listingHidden")}</Badge>
              ) : null}
            </div>
            {item.is_published && item.transaction_state === "available" && (
              <Button
                variant="ghost"
                render={<Link to={`/listings/${item.id}`} />}
                nativeButton={false}
              >
                {t("listing.view")}
              </Button>
            )}
            {item.transaction_state === "available" && (
              <Button
                variant="outline"
                render={<Link to={`/listings/${item.id}/edit`} />}
                nativeButton={false}
              >
                {t("webListing.editTitle")}
              </Button>
            )}
            {item.is_published && item.transaction_state === "available" && (
              <Button
                variant="outline"
                disabled={busy === item.id}
                onClick={() => {
                  setBusy(item.id)
                  setFailed(false)
                  setListingPaused(item.id, !item.owner_paused)
                    .then(
                      (updated) =>
                        setResult(
                          (current) =>
                            current && {
                              ...current,
                              items: current.items?.map((entry) =>
                                entry.id === updated.id ? updated : entry
                              ),
                            }
                        ),
                      () => setFailed(true)
                    )
                    .finally(() => setBusy(null))
                }}
              >
                {t(
                  item.owner_paused
                    ? "market.reactivateListing"
                    : "market.pauseListing"
                )}
              </Button>
            )}
              </CardContent>
            </Card>
          </li>
        ))}
      </ul>
      {(offset > 0 || result.items.length === PAGE_SIZE) && (
        <div className="flex gap-2">
          <Button
            variant="outline"
            disabled={offset === 0}
            onClick={() => setOffset(offset - PAGE_SIZE)}
          >
            {t("publish.back")}
          </Button>
          <Button
            variant="outline"
            disabled={result.items.length < PAGE_SIZE}
            onClick={() => setOffset(offset + PAGE_SIZE)}
          >
            {t("publish.next")}
          </Button>
        </div>
      )}
      {failed && <MemberPageNotice kind="error">{t("market.error")}</MemberPageNotice>}
    </>
  )
}
