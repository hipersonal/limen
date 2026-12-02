import { useCallback, useEffect, useRef, useState } from "react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import { ArrowLeft, Send } from "lucide-react"

import { ListingResults } from "@/components/listing-results"
import { ListingDetailLink } from "@/components/listing-detail-link"
import { MessageReportForm } from "@/components/message-report-form"
import { Button } from "@workspace/ui/components/button"
import { Textarea } from "@workspace/ui/components/textarea"
import { SiteFooter } from "@/components/site-footer"
import { SiteHeader } from "@/components/site-header"
import { fromPublishedListing } from "@/data/listings"
import { useI18n } from "@/i18n"
import { useAdminAuth } from "@/lib/admin-auth"
import {
  getFavorites,
  getMessageConversation,
  getMessageConversations,
  markListingMessageRead,
  sendListingMessage,
  UNREAD_MESSAGES_CHANGED_EVENT,
  type MessageConversation,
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
        isFavorites || kind === "messages"
          ? "flex h-dvh flex-col overflow-hidden"
          : "flex min-h-svh flex-col"
      }
    >
      <SiteHeader pageOwnsHeading />
      <main
        className={
          isFavorites || kind === "messages"
            ? "flex min-h-0 w-full flex-1 flex-col gap-2"
            : "mx-auto w-full max-w-6xl flex-1 space-y-5 p-6"
        }
      >
        {(!isFavorites || state.status !== "authenticated") && (
          <h1
            className={
              isFavorites || kind === "messages"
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
  const location = useLocation()
  const navigate = useNavigate()
  const [requestedContactId] = useState(() => {
    const contact = Number(new URLSearchParams(location.search).get("contact"))
    return Number.isSafeInteger(contact) && contact > 0 ? contact : null
  })
  const [conversations, setConversations] = useState<MessageConversation[] | null>(null)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [items, setItems] = useState<ListingMessage[] | null>(null)
  const [hasMore, setHasMore] = useState(false)
  const [loadingOlder, setLoadingOlder] = useState(false)
  const [body, setBody] = useState("")
  const [sending, setSending] = useState(false)
  const [failed, setFailed] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let current = true
    getMessageConversations().then(
      (data) => {
        if (current) {
          setConversations(data)
          setItems(null)
          const requested = data.find(
            (conversation) => conversation.participant_id === requestedContactId
          )
          setSelectedId(
            (selected) =>
              selected ?? requested?.participant_id ?? data[0]?.participant_id ?? null
          )
        }
      },
      () => {
        if (current) setFailed(true)
      }
    )
    return () => {
      current = false
    }
  }, [requestedContactId])

  const selected = conversations?.find((item) => item.participant_id === selectedId)

  const handleRead = useCallback((message: ListingMessage) => {
    setItems((current) => current?.map((entry) => entry.id === message.id ? { ...entry, read_at: message.read_at } : entry) ?? null)
    setConversations((current) => current?.map((entry) => entry.participant_id === selectedId ? { ...entry, unread_count: Math.max(0, entry.unread_count - 1) } : entry) ?? null)
    window.dispatchEvent(new Event(UNREAD_MESSAGES_CHANGED_EVENT))
  }, [selectedId])

  const selectConversation = useCallback((participantId: number) => {
    if (selectedId === participantId) return
    setItems(null)
    setSelectedId(participantId)
    const params = new URLSearchParams(location.search)
    params.set("contact", String(participantId))
    navigate(
      { pathname: location.pathname, search: `?${params.toString()}` },
      { replace: true, state: location.state },
    )
  }, [location, navigate, selectedId])

  const backToContacts = useCallback(() => {
    setItems(null)
    setSelectedId(null)
    const params = new URLSearchParams(location.search)
    params.delete("contact")
    navigate(
      {
        pathname: location.pathname,
        search: params.size ? `?${params.toString()}` : "",
      },
      { replace: true, state: location.state },
    )
  }, [location, navigate])

  const loadThread = useCallback(async (participantId: number, beforeId?: number) => {
    const page = await getMessageConversation(participantId, beforeId)
    setItems((previous) => beforeId ? [...page.items, ...(previous ?? [])] : page.items)
    setHasMore(page.has_more)
    return page
  }, [])

  useEffect(() => {
    if (selectedId === null) return
    let current = true
    getMessageConversation(selectedId).then(
      (page) => {
        if (current) {
          setItems(page.items)
          setHasMore(page.has_more)
          requestAnimationFrame(() => bottomRef.current?.scrollIntoView({ block: "end" }))
        }
      },
      () => current && setFailed(true),
    )
    return () => { current = false }
  }, [selectedId])

  if (failed) return <p role="alert">{t("market.error")}</p>
  if (!conversations) return <p className="px-3" role="status">{t("market.loading")}</p>

  const date = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  })

  return (
    <section className="mx-2 mb-2 flex min-h-0 flex-1 overflow-hidden rounded-xl border bg-card sm:mx-4">
      <aside className={`w-full shrink-0 overflow-y-auto border-r sm:w-72 lg:w-80 ${selectedId !== null ? "hidden sm:block" : "block"}`} aria-label={t("market.contacts")}>
        <h2 className="border-b px-4 py-3 text-sm font-semibold">{t("market.contacts")}</h2>
        {conversations.length === 0 ? (
          <p className="p-4 text-sm text-muted-foreground">{t("market.empty.messages")}</p>
        ) : conversations.map((conversation) => {
          const last = conversation.last_message
          return (
            <button key={conversation.participant_id} type="button" onClick={() => selectConversation(conversation.participant_id)} className={`flex w-full gap-3 border-b p-3 text-left transition-colors hover:bg-muted/70 ${selectedId === conversation.participant_id ? "bg-muted" : ""}`} aria-current={selectedId === conversation.participant_id ? "true" : undefined}>
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/10 text-sm font-semibold text-primary" aria-hidden="true">{conversation.participant.slice(0, 1).toLocaleUpperCase()}</span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center justify-between gap-2"><span className="truncate text-sm font-medium">{conversation.participant}</span><time className="shrink-0 text-xs text-muted-foreground">{date.format(new Date(last.created_at))}</time></span>
                <span className="mt-1 block truncate text-xs text-muted-foreground">{last.sender_id === userId ? `${t("market.you")}: ` : ""}{last.body}</span>
                <span className="block truncate text-xs text-muted-foreground">{last.listing_title}</span>
              </span>
              {conversation.unread_count > 0 && <span className="mt-1 grid size-5 shrink-0 place-items-center rounded-full bg-primary text-[10px] font-semibold text-white">{conversation.unread_count > 99 ? "99+" : conversation.unread_count}</span>}
            </button>
          )
        })}
      </aside>
      <div className={`min-w-0 flex-1 flex-col ${selectedId !== null ? "flex" : "hidden sm:flex"}`}>
        {!selected ? (
          <div className="grid flex-1 place-items-center text-sm text-muted-foreground">{t("market.chooseConversation")}</div>
        ) : (
          <>
            <header className="flex shrink-0 items-center gap-3 border-b px-3 py-2.5 sm:px-4">
              <Button type="button" variant="ghost" size="icon" className="sm:hidden" onClick={backToContacts} aria-label={t("market.backToContacts")} title={t("market.backToContacts")}><ArrowLeft className="size-4" /></Button>
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/10 text-sm font-semibold text-primary" aria-hidden="true">{selected.participant.slice(0, 1).toLocaleUpperCase()}</span>
              <div className="min-w-0"><h2 className="truncate text-sm font-semibold">{selected.participant}</h2><p className="truncate text-xs text-muted-foreground">{t("market.conversationAbout", { listing: selected.last_message.listing_title })}</p></div>
            </header>
            <div className="min-h-0 flex-1 overflow-y-auto bg-muted/20 px-3 py-4 sm:px-5">
              {hasMore && items?.length ? <div className="mb-4 text-center"><Button type="button" variant="outline" size="sm" disabled={loadingOlder} onClick={async () => { setLoadingOlder(true); try { await loadThread(selected.participant_id, items[0]?.id) } finally { setLoadingOlder(false) } }}>{loadingOlder ? t("market.loading") : t("market.loadEarlier")}</Button></div> : null}
              {!items ? <p role="status" className="text-center text-sm">{t("market.loading")}</p> : items.length === 0 ? <p className="text-center text-sm text-muted-foreground">{t("market.empty.messages")}</p> : <div className="mx-auto flex max-w-3xl flex-col gap-2">{items.map((item, index) => <ChatBubble key={item.id} item={item} userId={userId} date={date} previous={items[index - 1]} onRead={handleRead} />)}</div>}
              <div ref={bottomRef} />
            </div>
            <form className="flex shrink-0 items-end gap-2 border-t bg-background p-3 sm:px-4" onSubmit={async (event) => {
              event.preventDefault()
              const text = body.trim()
              const replyTo = items?.at(-1)
              if (!text || !replyTo || sending) return
              setSending(true)
              try {
                const sent = await sendListingMessage(replyTo.listing_id ?? 0, text, replyTo.id)
                setItems((current) => [...(current ?? []), sent])
                setConversations((current) => current?.map((entry) => entry.participant_id === selected.participant_id ? { ...entry, last_message: sent } : entry) ?? null)
                setBody("")
                requestAnimationFrame(() => bottomRef.current?.scrollIntoView({ block: "end" }))
              } catch { setFailed(true) } finally { setSending(false) }
            }}>
              <Textarea aria-label={t("market.message")} placeholder={t("market.replyPlaceholder")} rows={1} maxLength={1000} value={body} onChange={(event) => setBody(event.target.value)} className="max-h-32 min-h-10 resize-y" />
              <Button type="submit" size="icon" disabled={!body.trim() || sending} aria-label={t("market.send")} title={t("market.send")}><Send className="size-4" /></Button>
            </form>
          </>
        )}
      </div>
    </section>
  )
}

function ChatBubble({
  item,
  userId,
  date,
  onRead,
  previous,
}: {
  item: ListingMessage
  userId: number
  date: Intl.DateTimeFormat
  onRead: (message: ListingMessage) => void
  previous?: ListingMessage
}) {
  const { t } = useI18n()
  const location = useLocation()
  const rowRef = useRef<HTMLDivElement>(null)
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
          if (current && read) onRead({ ...item, read_at: new Date().toISOString() })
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
  }, [item, onRead, userId])

  const mine = item.sender_id === userId
  const newListingContext = !previous || previous.listing_id !== item.listing_id || previous.listing_title !== item.listing_title
  return <div ref={rowRef} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
    <article className={`max-w-[88%] rounded-2xl px-3 py-2 shadow-sm sm:max-w-[75%] ${mine ? "rounded-br-sm bg-primary text-primary-foreground" : "rounded-bl-sm border bg-background"}`}>
      {newListingContext && <p className={`mb-1 flex items-center gap-1 text-[11px] font-medium ${mine ? "text-primary-foreground/80" : "text-primary"}`}>
        <span aria-hidden="true">↳</span>
        <span>{t("market.listingContext")} ·</span>
        {item.listing_id ? (
          <ListingDetailLink className="underline decoration-current/50 underline-offset-2 hover:decoration-current" to={`/listings/${item.listing_id}`} state={{ listingOrigin: location }}>
            {item.listing_title}
          </ListingDetailLink>
        ) : <span>{item.listing_title}</span>}
      </p>}
      <p className="break-words whitespace-pre-wrap text-sm">{item.body}</p>
      <div className={`mt-1 flex items-center justify-end gap-2 text-[10px] ${mine ? "text-primary-foreground/70" : "text-muted-foreground"}`}>
        <time dateTime={item.created_at}>{date.format(new Date(item.created_at))}</time>
        {!mine && item.body !== "[Mensaje oculto por moderación]" && <details className="text-foreground"><summary className="cursor-pointer">⋯</summary><MessageReportForm target="listing" messageId={item.id} /></details>}
      </div>
    </article>
  </div>
}
