import { useEffect, useState } from "react"
import { Link, useLocation, useNavigate } from "react-router-dom"

import { ListingResults } from "@/components/listing-results"
import { MessageForm } from "@/components/listing-actions"
import { Button } from "@workspace/ui/components/button"
import { SiteFooter } from "@/components/site-footer"
import { SiteHeader } from "@/components/site-header"
import { fromPublishedListing } from "@/data/listings"
import { useI18n } from "@/i18n"
import { useAdminAuth } from "@/lib/admin-auth"
import {
  getFavorites,
  getMessages,
  reportMessage,
  type ListingMessage,
  type PublishedListing,
} from "@/lib/api"

export function MarketInboxPage({
  kind,
  covered = false,
}: {
  kind: "favorites" | "messages"
  covered?: boolean
}) {
  const { t } = useI18n()
  const { state } = useAdminAuth()
  const location = useLocation()

  const isFavorites = kind === "favorites"

  return (
    <div
      className={
        isFavorites ? "flex h-dvh flex-col" : "flex min-h-svh flex-col"
      }
    >
      <SiteHeader pageOwnsHeading />
      <main
        className={
          isFavorites
            ? "flex min-h-0 w-full flex-1 flex-col gap-2"
            : "mx-auto w-full max-w-6xl flex-1 space-y-5 p-6"
        }
      >
        {(!isFavorites || state.status !== "authenticated") && (
          <h1
            className={
              isFavorites
                ? "px-3 pt-3 text-sm font-semibold sm:px-5"
                : "font-heading text-3xl font-bold"
            }
          >
            {t(`nav.${kind}`)}
          </h1>
        )}
        {state.status === "loading" && (
          <p role="status">{t("market.loading")}</p>
        )}
        {state.status === "anonymous" && (
          <Link
            to="/admin/login"
            state={{ from: location }}
            className="text-primary underline"
          >
            {t("market.signIn")}
          </Link>
        )}
        {state.status === "authenticated" &&
          (isFavorites ? (
            <Favorites key={state.user.id} covered={covered} />
          ) : (
            <Inbox key={state.user.id} />
          ))}
      </main>
      <SiteFooter />
    </div>
  )
}

function Favorites({ covered }: { covered: boolean }) {
  const { t } = useI18n()
  const navigate = useNavigate()
  const [items, setItems] = useState<PublishedListing[] | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (covered) return
    let current = true
    getFavorites().then(
      (data) => {
        if (current) setItems(data)
      },
      () => {
        if (current) setFailed(true)
      }
    )
    return () => {
      current = false
    }
  }, [covered])

  if (failed)
    return (
      <p className="px-3" role="alert">
        {t("market.error")}
      </p>
    )
  if (!items)
    return (
      <p className="px-3" role="status">
        {t("market.loading")}
      </p>
    )

  return (
    <div className="relative min-h-0 flex-1">
      <ListingResults
        listings={items.map(fromPublishedListing)}
        title={t("nav.favorites")}
        emptyMessage={t("market.empty.favorites")}
        onBack={() => navigate("/")}
      />
    </div>
  )
}

function Inbox() {
  const { t, locale } = useI18n()
  const [items, setItems] = useState<ListingMessage[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [reported, setReported] = useState<number[]>([])
  const [reporting, setReporting] = useState<number | null>(null)
  const [reportError, setReportError] = useState(false)
  const [reportReason, setReportReason] = useState<"spam" | "misleading" | "prohibited" | "privacy" | "other">("other")
  const [reportDetails, setReportDetails] = useState("")

  useEffect(() => {
    let current = true
    getMessages().then(
      (data) => {
        if (current) setItems(data)
      },
      () => {
        if (current) setFailed(true)
      }
    )
    return () => {
      current = false
    }
  }, [])

  if (failed) return <p role="alert">{t("market.error")}</p>
  if (!items) return <p role="status">{t("market.loading")}</p>
  if (items.length === 0) return <p>{t("market.empty.messages")}</p>

  const date = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  })

  return (
    <ul className="space-y-4">
      {items.map((item) => (
        <li key={item.id} className="space-y-2 rounded-lg border p-4">
          <h2 className="font-semibold">{item.listing_title}</h2>
          <p className="text-sm text-muted-foreground">
            {t("market.byline", {
              sender: item.sender,
              recipient: item.recipient,
            })}{" "}
            ·{" "}
            <time dateTime={item.created_at}>
              {date.format(new Date(item.created_at))}
            </time>
          </p>
          <p className="break-words whitespace-pre-wrap">{item.body}</p>
          {item.body !== "[Mensaje oculto por moderación]" && (
            reported.includes(item.id) ? <p role="status" className="text-xs text-muted-foreground">{t("market.messageReportSent")}</p> : (
              <details onToggle={(event) => { if (!(event.currentTarget as HTMLDetailsElement).open) setReportError(false) }}>
                <summary className="w-fit cursor-pointer text-sm text-muted-foreground">{t("market.reportMessage")}</summary>
                <form className="mt-2 flex max-w-lg flex-col gap-2" onSubmit={async (event) => {
                  event.preventDefault()
                  setReporting(item.id)
                  try { await reportMessage(item.id, reportReason, reportDetails); setReported((previous) => [...previous, item.id]); setReportError(false) }
                  catch { setReportError(true) }
                  finally { setReporting(null) }
                }}>
                  <label className="text-sm"><span className="sr-only">{t("market.reportReason")}</span><select className="w-full rounded-md border bg-background px-3 py-2" value={reportReason} onChange={(event) => setReportReason(event.target.value as typeof reportReason)}>{(["spam", "misleading", "prohibited", "privacy", "other"] as const).map((reason) => <option key={reason} value={reason}>{t(`market.reportReasons.${reason}`)}</option>)}</select></label>
                  <textarea aria-label={t("market.reportDetails")} className="min-h-16 rounded-md border bg-background px-3 py-2 text-sm" maxLength={500} value={reportDetails} onChange={(event) => setReportDetails(event.target.value)} placeholder={t("market.reportDetails")} />
                  <Button type="submit" size="sm" disabled={reporting === item.id}>{t("market.sendReport")}</Button>
                  {reportError && <p role="alert" className="text-sm text-destructive">{t("market.error")}</p>}
                </form>
              </details>
            )
          )}
          <details>
            <summary className="mb-3 cursor-pointer">
              {t("market.reply")}
            </summary>
            <MessageForm
              listingId={item.listing_id ?? 0}
              replyTo={item.id}
              onSent={(message) =>
                setItems((previous) => [message, ...(previous ?? [])])
              }
            />
          </details>
        </li>
      ))}
    </ul>
  )
}
