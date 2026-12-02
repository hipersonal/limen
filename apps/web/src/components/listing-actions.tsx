import { useEffect, useState, type FormEvent } from "react"
import { Link, useLocation } from "react-router-dom"
import { Bookmark, Flag, Pencil, Repeat, Send } from "lucide-react"

import { Button } from "@workspace/ui/components/button"
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@workspace/ui/components/dialog"
import { Textarea } from "@workspace/ui/components/textarea"

import { EditListingLocation } from "@/components/edit-listing-location"
import { useI18n } from "@/i18n"
import { useAdminAuth } from "@/lib/admin-auth"
import {
  createBarter,
  getBarterListingOptions,
  getFavorite,
  getMemberBlockState,
  reportListing,
  sendListingMessage,
  setFavorite,
  setMemberBlocked,
  type ListingReport,
  type ListingMessage,
  type BarterListingOption,
  type PublishedListing,
} from "@/lib/api"

export function MessageForm({
  listingId,
  replyTo,
  onSent,
}: {
  listingId: number
  replyTo?: number
  onSent?: (message: ListingMessage) => void
}) {
  const { t } = useI18n()
  const [body, setBody] = useState("")
  const [status, setStatus] = useState<"sending" | "sent" | "error" | null>(
    null
  )

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (status === "sending" || !body.trim()) return
    setStatus("sending")
    try {
      const message = await sendListingMessage(listingId, body, replyTo)
      setBody("")
      setStatus("sent")
      onSent?.(message)
    } catch {
      setStatus("error")
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <Textarea
        aria-label={t("market.message")}
        placeholder={t("market.message")}
        value={body}
        maxLength={1000}
        onChange={(event) => setBody(event.target.value)}
      />
      <Button type="submit" disabled={status === "sending" || !body.trim()}>
        {t("market.send")}
      </Button>
      {status === "sent" && <p role="status">{t("market.sent")}</p>}
      {status === "error" && <p role="alert">{t("market.error")}</p>}
    </form>
  )
}

export function ListingActions({ listing }: { listing: PublishedListing }) {
  const { t } = useI18n()
  const { state } = useAdminAuth()
  const location = useLocation()
  const userId = state.status === "authenticated" ? state.user.id : null

  if (state.status === "loading") return null
  if (userId === null) {
    return (
      <Link
        to="/admin/login"
        state={{ from: location }}
        className="text-primary underline"
      >
        {t("market.signIn")}
      </Link>
    )
  }
  return <SignedInActions key={userId} listing={listing} userId={userId} />
}

function SignedInActions({
  listing,
  userId,
}: {
  listing: PublishedListing
  userId: number
}) {
  const { t } = useI18n()
  const [saved, setSaved] = useState<boolean | null>(null)
  const [sellerBlocked, setSellerBlocked] = useState<boolean | null>(null)
  const [blockBusy, setBlockBusy] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const [ownListings, setOwnListings] = useState<BarterListingOption[] | null>(
    null
  )
  const [selectedOffer, setSelectedOffer] = useState("")
  const [barterBusy, setBarterBusy] = useState(false)
  const [barterSent, setBarterSent] = useState(false)
  const [barterContactId, setBarterContactId] = useState<number | null>(null)
  const [barterOpen, setBarterOpen] = useState(false)
  const [reportOpen, setReportOpen] = useState(false)
  const [reportReason, setReportReason] =
    useState<ListingReport["reason"]>("other")
  const [reportDetails, setReportDetails] = useState("")
  const [reportSent, setReportSent] = useState(false)

  useEffect(() => {
    let current = true
    getFavorite(listing.id).then(
      (result) => {
        if (current) setSaved(result.saved)
      },
      () => {
        if (current) setError(true)
      }
    )
    return () => {
      current = false
    }
  }, [listing.id])

  useEffect(() => {
    let current = true
    const request =
      userId === listing.author_id
        ? Promise.resolve({ blocked: false })
        : getMemberBlockState(listing.author_id)
    request.then(
      (result) => {
        if (current) setSellerBlocked(result.blocked)
      },
      () => {
        if (current) setSellerBlocked(false)
      }
    )
    return () => {
      current = false
    }
  }, [listing.author_id, userId])

  async function loadBarterListings() {
    setBarterOpen(true)
    if (ownListings !== null) return
    setError(false)
    try {
      const items = await getBarterListingOptions()
      setOwnListings(items.filter((item) => item.id !== listing.id))
    } catch {
      setOwnListings([])
      setError(true)
    }
  }

  async function toggleFavorite() {
    if (saved === null || busy) return
    setBusy(true)
    setError(false)
    try {
      setSaved((await setFavorite(listing.id, !saved)).saved)
    } catch {
      setError(true)
    } finally {
      setBusy(false)
    }
  }

  async function submitBarter(event: FormEvent) {
    event.preventDefault()
    if (!selectedOffer || barterBusy) return
    setBarterBusy(true)
    setError(false)
    try {
      const exchange = await createBarter(listing.id, Number(selectedOffer))
      setBarterContactId(exchange.listing_owner_id)
      setBarterSent(true)
    } catch {
      setError(true)
    } finally {
      setBarterBusy(false)
    }
  }

  async function submitReport(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError(false)
    try {
      await reportListing(listing.id, reportReason, reportDetails)
      setReportSent(true)
    } catch {
      setError(true)
    } finally {
      setBusy(false)
    }
  }

  async function unblockSeller() {
    if (blockBusy || sellerBlocked !== true) return
    setBlockBusy(true)
    setError(false)
    try {
      await setMemberBlocked(listing.author_id, false)
      setSellerBlocked(false)
    } catch {
      setError(true)
    } finally {
      setBlockBusy(false)
    }
  }

  const isOwner = userId === listing.author_id
  const favoriteLabel = t(
    saved ? "market.removeFavorite" : "market.saveFavorite"
  )

  return (
    <>
      {isOwner ? (
        <>
          <Button
            variant="outline"
            title={t("webListing.editTitle")}
            aria-label={t("webListing.editTitle")}
            render={<Link to={`/listings/${listing.id}/edit`} />}
            nativeButton={false}
          >
            <Pencil aria-hidden="true" />
            {t("webListing.editShort")}
          </Button>
          <EditListingLocation listing={listing} />
        </>
      ) : sellerBlocked === null ? (
        <p role="status" className="text-sm text-muted-foreground">
          {t("market.loading")}
        </p>
      ) : sellerBlocked ? (
        <div className="flex basis-full flex-wrap items-center gap-2">
          <p role="status" className="m-0 text-sm text-muted-foreground">
            {t("market.memberSilenced")}
          </p>
          <Button
            type="button"
            variant="outline"
            disabled={blockBusy}
            onClick={() => void unblockSeller()}
          >
            {t("market.unblockMember")}
          </Button>
        </div>
      ) : (
        <>
          <Dialog>
            <DialogTrigger render={<Button />}>
              <Send aria-hidden="true" />
              {t("market.messageSeller")}
            </DialogTrigger>
            <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-xl">
              <DialogTitle className="pe-10">
                {t("market.messageSeller")}
              </DialogTitle>
              <MessageForm listingId={listing.id} />
            </DialogContent>
          </Dialog>
          {listing.mode !== "pesos" && (
            <Dialog open={barterOpen} onOpenChange={setBarterOpen}>
              <DialogTrigger
                render={
                  <Button
                    variant="outline"
                    onClick={() => void loadBarterListings()}
                  />
                }
              >
                <Repeat aria-hidden="true" />
                {t("market.offerBarterShort")}
              </DialogTrigger>
              <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-xl">
                <DialogTitle className="pe-10">
                  {t("market.offerBarter")}
                </DialogTitle>
                {barterSent ? (
                  <div className="space-y-2">
                    <p role="status">{t("market.barterSent")}</p>
                    {barterContactId && (
                      <Link
                        className="text-sm text-primary underline"
                        to={`/messages?contact=${barterContactId}`}
                      >
                        {t("market.goToMessages")}
                      </Link>
                    )}
                  </div>
                ) : ownListings === null ? (
                  <p role="status">{t("market.loading")}</p>
                ) : ownListings.length === 0 ? (
                  <p>{t("market.noBarterListings")}</p>
                ) : (
                  <form onSubmit={submitBarter} className="space-y-4">
                    <label className="block space-y-1 text-sm">
                      <span>{t("market.chooseBarterListing")}</span>
                      <select
                        className="w-full rounded-md border bg-background px-3 py-2"
                        value={selectedOffer}
                        onChange={(event) =>
                          setSelectedOffer(event.target.value)
                        }
                        required
                      >
                        <option value="">
                          {t("market.chooseListingPlaceholder")}
                        </option>
                        {ownListings.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.title}
                          </option>
                        ))}
                      </select>
                    </label>
                    <Button
                      type="submit"
                      disabled={!selectedOffer || barterBusy}
                    >
                      {t("market.sendBarterOffer")}
                    </Button>
                    {error && <p role="alert">{t("market.error")}</p>}
                  </form>
                )}
              </DialogContent>
            </Dialog>
          )}
          <Dialog open={reportOpen} onOpenChange={setReportOpen}>
            <DialogTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setReportSent(false)}
                />
              }
            >
              <Flag aria-hidden="true" />
              {t("market.reportListing")}
            </DialogTrigger>
            <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-xl">
              <DialogTitle className="pe-10">
                {t("market.reportListing")}
              </DialogTitle>
              {reportSent ? (
                <p role="status">{t("market.reportSent")}</p>
              ) : (
                <form onSubmit={submitReport} className="space-y-4">
                  <label className="block space-y-1 text-sm">
                    <span>{t("market.reportReason")}</span>
                    <select
                      className="w-full rounded-md border bg-background px-3 py-2"
                      value={reportReason}
                      onChange={(event) =>
                        setReportReason(
                          event.target.value as ListingReport["reason"]
                        )
                      }
                    >
                      {(
                        [
                          "spam",
                          "misleading",
                          "prohibited",
                          "privacy",
                          "other",
                        ] as const
                      ).map((reason) => (
                        <option key={reason} value={reason}>
                          {t(`market.reportReasons.${reason}`)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <Textarea
                    value={reportDetails}
                    maxLength={500}
                    onChange={(event) => setReportDetails(event.target.value)}
                    aria-label={t("market.reportDetails")}
                    placeholder={t("market.reportDetails")}
                  />
                  <Button type="submit" disabled={busy}>
                    {t("market.sendReport")}
                  </Button>
                  {error && <p role="alert">{t("market.error")}</p>}
                </form>
              )}
            </DialogContent>
          </Dialog>
        </>
      )}
      <Button
        variant="outline"
        aria-pressed={saved ?? undefined}
        title={favoriteLabel}
        aria-label={favoriteLabel}
        disabled={saved === null || busy}
        onClick={() => void toggleFavorite()}
      >
        <Bookmark
          aria-hidden="true"
          className={saved ? "fill-current text-primary" : undefined}
        />
        {t(saved ? "market.savedShort" : "market.saveShort")}
      </Button>
      {error && (
        <p className="basis-full" role="alert">
          {t("market.error")}
        </p>
      )}
    </>
  )
}
