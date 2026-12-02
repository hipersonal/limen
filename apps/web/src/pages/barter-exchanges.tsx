import { useEffect, useState, type FormEvent } from "react"
import { Link, Navigate, useLocation } from "react-router-dom"

import { Button } from "@workspace/ui/components/button"

import { SiteFooter } from "@/components/site-footer"
import { MessageReportForm } from "@/components/message-report-form"
import { SiteHeader } from "@/components/site-header"
import { useI18n } from "@/i18n"
import { useAdminAuth } from "@/lib/admin-auth"
import {
  actOnBarter,
  counterBarter,
  getBarterListingOptions,
  getBarterTransactions,
  sendBarterMessage,
  type BarterTransaction,
  type BarterListingOption,
} from "@/lib/api"

export default function BarterExchangesPage() {
  const { t } = useI18n()
  const { state } = useAdminAuth()
  const location = useLocation()

  if (state.status === "anonymous") {
    return <Navigate to="/admin/login" replace state={{ from: location }} />
  }

  return (
    <div className="flex min-h-svh flex-col">
      <SiteHeader pageOwnsHeading />
      <main className="mx-auto w-full max-w-5xl flex-1 space-y-5 p-4 sm:p-6">
        <h1 className="font-heading text-3xl font-bold">{t("market.barterExchanges")}</h1>
        {state.status === "authenticated" ? <ExchangeList key={state.user.id} /> : <p role="status">{t("market.loading")}</p>}
      </main>
      <SiteFooter />
    </div>
  )
}

function ExchangeList() {
  const { t } = useI18n()
  const [items, setItems] = useState<BarterTransaction[] | null>(null)
  const [listings, setListings] = useState<BarterListingOption[]>([])
  const [error, setError] = useState(false)

  async function reload() {
    try {
      const [exchanges, ownListings] = await Promise.all([getBarterTransactions(), getBarterListingOptions()])
      setItems(exchanges)
      setListings(ownListings)
      setError(false)
    } catch {
      setError(true)
      setItems([])
    }
  }

  useEffect(() => {
    let current = true
    Promise.all([getBarterTransactions(), getBarterListingOptions()]).then(
      ([exchanges, ownListings]) => {
        if (!current) return
        setItems(exchanges)
        setListings(ownListings)
      },
      () => {
        if (current) {
          setItems([])
          setError(true)
        }
      },
    )
    return () => { current = false }
  }, [])

  if (!items) return <p role="status">{t("market.loading")}</p>
  if (error) return <p role="alert">{t("market.error")}</p>
  if (items.length === 0) return <p>{t("market.noBarterExchanges")}</p>

  return (
    <div className="space-y-4">
      {items.map((item) => (
        <ExchangeCard key={item.id} exchange={item} listings={listings} reload={reload} />
      ))}
    </div>
  )
}

function ExchangeCard({
  exchange,
  listings,
  reload,
}: {
  exchange: BarterTransaction
  listings: BarterListingOption[]
  reload: () => Promise<void>
}) {
  const { t, locale } = useI18n()
  const { state } = useAdminAuth()
  const [selected, setSelected] = useState("")
  const [message, setMessage] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const userId = state.status === "authenticated" ? state.user.id : 0
  const latest = exchange.offers.at(-1)
  const canRespond = exchange.status === "pending" && latest?.proposed_by_id !== userId
  const counterListings = listings.filter((listing) => listing.id !== exchange.target_listing_id)
  const ownConfirmation = exchange.requester_id === userId ? exchange.requester_confirmed : exchange.owner_confirmed

  async function run(action: () => Promise<unknown>) {
    if (busy) return
    setBusy(true)
    setError(false)
    try {
      await action()
      await reload()
    } catch {
      setError(true)
    } finally {
      setBusy(false)
    }
  }

  async function submitMessage(event: FormEvent) {
    event.preventDefault()
    const body = message.trim()
    if (!body) return
    await run(async () => {
      await sendBarterMessage(exchange.id, body)
      setMessage("")
    })
  }

  const statusText = t(`market.barterStatus.${exchange.status}`)
  return (
    <section className="space-y-4 rounded-lg border bg-card p-4" aria-labelledby={`barter-${exchange.id}`}>
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id={`barter-${exchange.id}`} className="font-semibold">
            {t("market.exchangeFor", { title: exchange.target_title })}
          </h2>
          <p className="text-sm text-muted-foreground">
            {t("market.barterParticipants", { requester: exchange.requester, owner: exchange.listing_owner })}
          </p>
        </div>
        <span className="rounded-md border px-2 py-1 text-xs">{statusText}</span>
      </header>

      <ol className="space-y-2 border-s-2 ps-4">
        {exchange.offers.map((offer) => (
          <li key={offer.id} className="text-sm">
            <span className="font-medium">{offer.proposed_by}</span>{" "}
            {t("market.offeredListing", { title: offer.offered_title })}
            <span className="ms-2 text-muted-foreground">{t(`market.offerStatus.${offer.status}`)}</span>
          </li>
        ))}
      </ol>

      {exchange.events.some((event) => event.action !== "offer_created" && event.action !== "counteroffer") && (
        <section aria-label={t("market.barterHistory")} className="space-y-2 border-t pt-3">
          <h3 className="m-0 text-sm font-semibold">{t("market.barterHistory")}</h3>
          <ol className="space-y-2 ps-5 text-sm">
            {exchange.events
              .filter((event) => event.action !== "offer_created" && event.action !== "counteroffer")
              .map((event) => (
                <li key={event.id}>
                  <span className="font-medium">{event.actor}</span>{" "}
                  {t(`market.barterEvent.${event.action}`)}
                  <time className="ms-2 text-xs text-muted-foreground" dateTime={event.created_at}>
                    {new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(event.created_at))}
                  </time>
                </li>
              ))}
          </ol>
        </section>
      )}

      {canRespond && (
        <div className="flex flex-wrap items-center gap-2">
          <Button disabled={busy} onClick={() => void run(() => actOnBarter(exchange.id, "accept"))}>{t("market.acceptOffer")}</Button>
          <Button variant="outline" disabled={busy} onClick={() => void run(() => actOnBarter(exchange.id, "reject"))}>{t("market.rejectOffer")}</Button>
          {counterListings.length > 0 && (
            <form className="flex flex-wrap items-center gap-2" onSubmit={(event) => {
              event.preventDefault()
              if (selected) void run(() => counterBarter(exchange.id, Number(selected)))
            }}>
              <label className="sr-only" htmlFor={`counter-${exchange.id}`}>{t("market.chooseBarterListing")}</label>
              <select id={`counter-${exchange.id}`} className="rounded-md border bg-background px-3 py-2 text-sm" value={selected} onChange={(event) => setSelected(event.target.value)} required>
                <option value="">{t("market.chooseListingPlaceholder")}</option>
                {counterListings.map((listing) => <option key={listing.id} value={listing.id}>{listing.title}</option>)}
              </select>
              <Button variant="outline" type="submit" disabled={busy || !selected}>{t("market.counterOffer")}</Button>
            </form>
          )}
        </div>
      )}

      {exchange.status === "accepted" && (
        <div className="space-y-2">
          <p className="text-sm">{exchange.requester_confirmed && exchange.owner_confirmed ? t("market.bothConfirmed") : t("market.confirmationProgress", { requester: exchange.requester_confirmed ? "✓" : "…", owner: exchange.owner_confirmed ? "✓" : "…" })}</p>
          {!ownConfirmation && <Button disabled={busy} onClick={() => void run(() => actOnBarter(exchange.id, "confirm"))}>{t("market.confirmExchange")}</Button>}
        </div>
      )}

      {exchange.status === "pending" || exchange.status === "accepted" ? (
        <div className="space-y-3 border-t pt-3">
          <h3 className="text-sm font-semibold">{t("market.barterConversation")}</h3>
          {exchange.messages.map((entry) => (
            <div key={entry.id} className="text-sm"><p className="mb-1"><span className="font-medium">{entry.sender}: </span>{entry.body}</p><MessageReportForm target="barter" messageId={entry.id} /></div>
          ))}
          <form className="flex flex-col gap-2 sm:flex-row" onSubmit={(event) => void submitMessage(event)}>
            <input className="min-w-0 flex-1 rounded-md border bg-background px-3 py-2 text-sm" value={message} maxLength={1000} onChange={(event) => setMessage(event.target.value)} placeholder={t("market.barterMessagePlaceholder")} aria-label={t("market.barterMessagePlaceholder")} />
            <Button type="submit" disabled={busy || !message.trim()}>{t("market.send")}</Button>
          </form>
        </div>
      ) : null}

      {(exchange.status === "pending" || exchange.status === "accepted") && (
        <Button variant="ghost" disabled={busy} onClick={() => void run(() => actOnBarter(exchange.id, "cancel"))}>{t("market.cancelExchange")}</Button>
      )}
      {exchange.target_listing_id && <Link className="text-sm text-primary underline" to={`/listings/${exchange.target_listing_id}`}>{t("market.openTargetListing")}</Link>}
      {error && <p role="alert" className="text-sm text-destructive">{t("market.error")}</p>}
    </section>
  )
}
