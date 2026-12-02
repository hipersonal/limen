import { useCallback, useEffect, useRef, useState } from "react"
import { Link, useLocation, useNavigate } from "react-router-dom"

import { ListingResults } from "@/components/listing-results"
import { MessageForm } from "@/components/listing-actions"
import { MessageReportForm } from "@/components/message-report-form"
import { SiteFooter } from "@/components/site-footer"
import { SiteHeader } from "@/components/site-header"
import { fromPublishedListing } from "@/data/listings"
import { useI18n } from "@/i18n"
import { useAdminAuth } from "@/lib/admin-auth"
import {
  getFavorites,
  getMessages,
  markListingMessageRead,
  UNREAD_MESSAGES_CHANGED_EVENT,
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
            <Inbox key={state.user.id} userId={state.user.id} />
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

function Inbox({ userId }: { userId: number }) {
  const { t, locale } = useI18n()
  const [items, setItems] = useState<ListingMessage[] | null>(null)
  const [failed, setFailed] = useState(false)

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

  const handleRead = useCallback((messageId: number, readAt: string) => {
    setItems((previous) =>
      previous?.map((item) =>
        item.id === messageId ? { ...item, read_at: readAt } : item
      ) ?? null
    )
    window.dispatchEvent(new Event(UNREAD_MESSAGES_CHANGED_EVENT))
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
        <InboxMessage
          key={item.id}
          item={item}
          userId={userId}
          date={date}
          onRead={handleRead}
          onSent={(message) =>
            setItems((previous) => [message, ...(previous ?? [])])
          }
        />
      ))}
    </ul>
  )
}

function InboxMessage({
  item,
  userId,
  date,
  onRead,
  onSent,
}: {
  item: ListingMessage
  userId: number
  date: Intl.DateTimeFormat
  onRead: (id: number, readAt: string) => void
  onSent: (message: ListingMessage) => void
}) {
  const { t } = useI18n()
  const rowRef = useRef<HTMLLIElement>(null)
  const attempted = useRef(false)

  useEffect(() => {
    if (item.sender_id === userId || item.read_at) return
    const row = rowRef.current
    if (!row) return
    let current = true
    const markRead = () => {
      if (attempted.current) return
      attempted.current = true
      markListingMessageRead(item.id).then(
        ({ read }) => {
          if (current && read) onRead(item.id, new Date().toISOString())
        },
        () => {
          attempted.current = false
        },
      )
    }
    if (typeof IntersectionObserver === "undefined") {
      markRead()
      return () => {
        current = false
      }
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer.disconnect()
          markRead()
        }
      },
      { threshold: 0.2 },
    )
    observer.observe(row)
    return () => {
      current = false
      observer.disconnect()
    }
  }, [item.id, item.read_at, item.sender_id, onRead, userId])

  return (
    <li ref={rowRef} className="space-y-2 rounded-lg border p-4">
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
        <MessageReportForm target="listing" messageId={item.id} />
      )}
      <details>
        <summary className="mb-3 cursor-pointer">{t("market.reply")}</summary>
        <MessageForm
          listingId={item.listing_id ?? 0}
          replyTo={item.id}
          onSent={onSent}
        />
      </details>
    </li>
  )
}
