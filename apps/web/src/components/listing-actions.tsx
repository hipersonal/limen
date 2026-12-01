import { useEffect, useState, type FormEvent } from "react"
import { Link, useLocation } from "react-router-dom"
import { Bookmark, Pencil, Repeat, Send } from "lucide-react"

import { Button } from "@workspace/ui/components/button"
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@workspace/ui/components/dialog"
import { Textarea } from "@workspace/ui/components/textarea"

import { EditListingLocation } from "@/components/edit-listing-location"
import { useI18n } from "@/i18n"
import { useAdminAuth } from "@/lib/admin-auth"
import {
  getFavorite,
  sendListingMessage,
  setFavorite,
  type ListingMessage,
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
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)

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

  const isOwner = userId === listing.author_id
  const favoriteLabel = t(saved ? "market.removeFavorite" : "market.saveFavorite")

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
      ) : (
        <>
          <Dialog>
            <DialogTrigger render={<Button />}>
              <Send aria-hidden="true" />
              {t("market.messageSeller")}
            </DialogTrigger>
            <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-xl">
              <DialogTitle className="pe-10">{t("market.messageSeller")}</DialogTitle>
              <MessageForm listingId={listing.id} />
            </DialogContent>
          </Dialog>
          {listing.mode !== "pesos" && (
            <span title={t("market.barterComingSoon")}>
              <Button type="button" variant="outline" disabled>
                <Repeat aria-hidden="true" />
                {t("market.offerBarterShort")}
              </Button>
            </span>
          )}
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
      {error && <p className="basis-full" role="alert">{t("market.error")}</p>}
    </>
  )
}
