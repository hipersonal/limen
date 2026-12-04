import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type RefObject,
} from "react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import { ArrowLeft, Send } from "lucide-react"

import { ListingResults } from "@/components/listing-results"
import {
  MemberPageContent,
  MemberPageDescription,
  MemberPageFrame,
  MemberPageNotice,
  MemberPageTitle,
} from "@/components/member-page"
import { ListingDetailLink } from "@/components/listing-detail-link"
import { MessageReportForm } from "@/components/message-report-form"
import { Button } from "@workspace/ui/components/button"
import { Textarea } from "@workspace/ui/components/textarea"
import { useI18n } from "@/i18n"
import { useAdminAuth } from "@/lib/admin-auth"
import {
  ApiError,
  actOnListingTransaction,
  actOnBarter,
  getBarterTransactions,
  getListingTransactions,
  getMessageConversationListPage,
  getMessageConversation,
  getOpportunityMessageConversation,
  markBarterEventRead,
  markBarterMessageRead,
  markListingMessageRead,
  markListingTransactionEventRead,
  markOpportunityMessageRead,
  sendBarterMessage,
  sendGeneralMessage,
  sendListingMessage,
  sendOpportunityMessage,
  reportListingTransaction,
  UNREAD_MESSAGES_CHANGED_EVENT,
  type BarterEvent,
  type BarterMessage,
  type BarterOffer,
  type BarterTransaction,
  type ListingTransaction,
  type ListingTransactionEvent,
  type MessageConversation,
  type ListingMessage,
  type ListingMode,
  type OpportunityMessage,
} from "@/lib/api"

export function MarketInboxPage({ kind }: { kind: "favorites" | "messages" }) {
  const { t } = useI18n()
  const { state } = useAdminAuth()
  const location = useLocation()

  const isFavorites = kind === "favorites"

  if (isFavorites) {
    return (
      <MemberPageFrame viewport>
        <MemberPageContent width="wide" className="min-h-0 gap-0 px-4 py-3 sm:px-6">
          {state.status === "loading" && (
            <MemberPageNotice kind="loading">{t("market.loading")}</MemberPageNotice>
          )}
          {state.status === "anonymous" && (
            <div className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center gap-3 py-8">
              <MemberPageTitle>{t("nav.favorites")}</MemberPageTitle>
              <MemberPageDescription>
                {t("market.favoritesGuestDescription")}
              </MemberPageDescription>
              <Link
                to="/login"
                state={{ from: location }}
                className="w-fit text-primary underline underline-offset-4"
              >
                {t("market.signIn")}
              </Link>
            </div>
          )}
          {state.status === "authenticated" && <Favorites key={state.user.id} />}
        </MemberPageContent>
      </MemberPageFrame>
    )
  }

  return (
    <MemberPageFrame viewport>
      <MemberPageContent width="wide" className="min-h-0 gap-2 px-4 py-2 sm:px-6 sm:py-3">
        <MemberPageTitle className="sr-only">{t("nav.messages")}</MemberPageTitle>
        {state.status === "loading" && (
          <p role="status">{t("market.loading")}</p>
        )}
        {state.status === "anonymous" && (
          <Link
            to="/login"
            state={{ from: location }}
            className="text-primary underline"
          >
            {t("market.signIn")}
          </Link>
        )}
        {state.status === "authenticated" && (
          <Inbox key={state.user.id} userId={state.user.id} />
        )}
      </MemberPageContent>
    </MemberPageFrame>
  )
}

function Favorites() {
  const { t } = useI18n()
  const navigate = useNavigate()

  return (
    <div className="relative min-h-0 flex-1">
      <ListingResults
        listings={[]}
        title={t("nav.favorites")}
        emptyMessage={t("market.empty.favorites")}
        favoriteSearch
        ownerListingsLayout
        onBack={() => navigate("/")}
      />
    </div>
  )
}

type ThreadActivity =
  | {
      key: string
      kind: "listing"
      created_at: string
      message: ListingMessage
    }
  | {
      key: string
      kind: "barter-message"
      created_at: string
      exchange: BarterTransaction
      message: BarterMessage
    }
  | {
      key: string
      kind: "barter-offer"
      created_at: string
      exchange: BarterTransaction
      offer: BarterOffer
      event?: BarterEvent
    }
  | {
      key: string
      kind: "barter-event"
      created_at: string
      exchange: BarterTransaction
      event: BarterEvent
    }
  | {
      key: string
      kind: "opportunity-message"
      created_at: string
      message: OpportunityMessage
    }
  | {
      key: string
      kind: "listing-transaction-event"
      created_at: string
      transaction: ListingTransaction
      event: ListingTransactionEvent
    }

type ReplyContext =
  | { id: "general"; kind: "general"; label: string }
  | {
      id: string
      kind: "listing"
      label: string
      listingId: number
      listingOwnerId: number | null
      listingMode: ListingMode | null
      replyTo: number
    }
  | { id: string; kind: "barter"; label: string; exchangeId: number }
  | {
      id: string
      kind: "opportunity"
      label: string
      needId: number
      replyTo: number
    }

function threadActivities(
  messages: ListingMessage[],
  exchanges: BarterTransaction[],
  listingTransactions: ListingTransaction[],
  opportunityMessages: OpportunityMessage[]
): ThreadActivity[] {
  const activities: ThreadActivity[] = messages.map((message) => ({
    key: `listing:${message.id}`,
    kind: "listing",
    created_at: message.created_at,
    message,
  }))

  for (const exchange of exchanges) {
    for (const offer of exchange.offers) {
      const event = exchange.events.find(
        (entry) =>
          entry.offer_id === offer.id &&
          (entry.action === "offer_created" || entry.action === "counteroffer")
      )
      activities.push({
        key: `barter-offer:${offer.id}`,
        kind: "barter-offer",
        created_at: offer.created_at,
        exchange,
        offer,
        event,
      })
    }
    for (const message of exchange.messages) {
      activities.push({
        key: `barter-message:${message.id}`,
        kind: "barter-message",
        created_at: message.created_at,
        exchange,
        message,
      })
    }
    for (const event of exchange.events) {
      if (event.action === "offer_created" || event.action === "counteroffer")
        continue
      activities.push({
        key: `barter-event:${event.id}`,
        kind: "barter-event",
        created_at: event.created_at,
        exchange,
        event,
      })
    }
  }

  for (const transaction of listingTransactions) {
    for (const event of transaction.events) {
      activities.push({
        key: `listing-transaction:${event.id}`,
        kind: "listing-transaction-event",
        created_at: event.created_at,
        transaction,
        event,
      })
    }
  }

  for (const message of opportunityMessages) {
    activities.push({
      key: `opportunity:${message.id}`,
      kind: "opportunity-message",
      created_at: message.created_at,
      message,
    })
  }

  return activities.sort(
    (a, b) =>
      new Date(a.created_at).getTime() - new Date(b.created_at).getTime() ||
      a.key.localeCompare(b.key)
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
  const [conversations, setConversations] = useState<
    MessageConversation[] | null
  >(null)
  const [conversationNextOffset, setConversationNextOffset] = useState<
    number | null
  >(null)
  const [loadingConversations, setLoadingConversations] = useState(false)
  const [conversationPageFailed, setConversationPageFailed] = useState(false)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [items, setItems] = useState<ListingMessage[] | null>(null)
  const [opportunityMessages, setOpportunityMessages] = useState<
    OpportunityMessage[] | null
  >(null)
  const [exchanges, setExchanges] = useState<BarterTransaction[] | null>(null)
  const [listingTransactions, setListingTransactions] = useState<
    ListingTransaction[] | null
  >(null)
  const [hasMore, setHasMore] = useState(false)
  const [opportunityHasMore, setOpportunityHasMore] = useState(false)
  const [opportunityBeforeId, setOpportunityBeforeId] = useState<number | null>(null)
  const [loadingOlder, setLoadingOlder] = useState(false)
  const [body, setBody] = useState("")
  const [replyContextId, setReplyContextId] = useState("")
  const [sending, setSending] = useState(false)
  const [reportingListingId, setReportingListingId] = useState<number | null>(
    null
  )
  const [transactionReportFailed, setTransactionReportFailed] = useState(false)
  const [failed, setFailed] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)
  const threadScrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let current = true
    getMessageConversationListPage()
      .then(async (firstPage) => {
        let data = [...firstPage.items]
        let nextOffset = firstPage.next_offset
        let hasMorePages = firstPage.has_more
        while (
          requestedContactId !== null &&
          !data.some(
            (conversation) => conversation.participant_id === requestedContactId
          ) &&
          nextOffset !== null
        ) {
          const page = await getMessageConversationListPage(nextOffset)
          data = [...data, ...page.items]
          nextOffset = page.next_offset
          hasMorePages = page.has_more
        }
        if (current) {
          setConversations(data)
          setConversationNextOffset(hasMorePages ? nextOffset : null)
          setItems(null)
          setExchanges(null)
          setListingTransactions(null)
          setOpportunityMessages(null)
          const requested = data.find(
            (conversation) => conversation.participant_id === requestedContactId
          )
          setSelectedId(
            (selected) =>
              selected ??
              requested?.participant_id ??
              data[0]?.participant_id ??
              null
          )
        }
      })
      .catch(() => {
        if (current) setFailed(true)
      })
    return () => {
      current = false
    }
  }, [requestedContactId])

  const loadMoreConversations = useCallback(async () => {
    if (loadingConversations || conversationNextOffset === null) return
    setLoadingConversations(true)
    setConversationPageFailed(false)
    try {
      const page = await getMessageConversationListPage(conversationNextOffset)
      setConversations((current) => {
        const rows = current ?? []
        const known = new Set(
          rows.map((conversation) => conversation.participant_id)
        )
        return [
          ...rows,
          ...page.items.filter(
            (conversation) => !known.has(conversation.participant_id)
          ),
        ]
      })
      setConversationNextOffset(page.next_offset)
    } catch {
      setConversationPageFailed(true)
    } finally {
      setLoadingConversations(false)
    }
  }, [conversationNextOffset, loadingConversations])

  const selected = conversations?.find(
    (item) => item.participant_id === selectedId
  )

  const updateConversationActivity = useCallback(
    (participantId: number, update: Partial<MessageConversation>) => {
      setConversations(
        (current) =>
          current
            ?.map((conversation) =>
              conversation.participant_id === participantId
                ? { ...conversation, ...update }
                : conversation
            )
            .sort(
              (a, b) =>
                Date.parse(b.last_activity_at) -
                  Date.parse(a.last_activity_at) ||
                b.participant_id - a.participant_id
            ) ?? null
      )
    },
    []
  )

  const handleRead = useCallback(
    (message: ListingMessage) => {
      setItems(
        (current) =>
          current?.map((entry) =>
            entry.id === message.id
              ? { ...entry, read_at: message.read_at }
              : entry
          ) ?? null
      )
      setConversations(
        (current) =>
          current?.map((entry) =>
            entry.participant_id === selectedId
              ? { ...entry, unread_count: Math.max(0, entry.unread_count - 1) }
              : entry
          ) ?? null
      )
      window.dispatchEvent(new Event(UNREAD_MESSAGES_CHANGED_EVENT))
    },
    [selectedId]
  )

  const handleBarterRead = useCallback(
    (exchangeId: number, kind: "message" | "event", id: number) => {
      const readAt = new Date().toISOString()
      setExchanges(
        (current) =>
          current?.map((exchange) =>
            exchange.id !== exchangeId
              ? exchange
              : kind === "message"
                ? {
                    ...exchange,
                    messages: exchange.messages.map((message) =>
                      message.id === id
                        ? { ...message, read_at: readAt }
                        : message
                    ),
                  }
                : {
                    ...exchange,
                    events: exchange.events.map((event) =>
                      event.id === id ? { ...event, read_at: readAt } : event
                    ),
                  }
          ) ?? null
      )
      setConversations(
        (current) =>
          current?.map((entry) =>
            entry.participant_id === selectedId
              ? { ...entry, unread_count: Math.max(0, entry.unread_count - 1) }
              : entry
          ) ?? null
      )
      window.dispatchEvent(new Event(UNREAD_MESSAGES_CHANGED_EVENT))
    },
    [selectedId]
  )

  const handleListingTransactionRead = useCallback(
    (transactionId: number, eventId: number) => {
      const readAt = new Date().toISOString()
      setListingTransactions(
        (current) =>
          current?.map((record) =>
            record.id !== transactionId
              ? record
              : {
                  ...record,
                  events: record.events.map((event) =>
                    event.id === eventId ? { ...event, read_at: readAt } : event
                  ),
                }
          ) ?? null
      )
      setConversations(
        (current) =>
          current?.map((entry) =>
            entry.participant_id === selectedId
              ? { ...entry, unread_count: Math.max(0, entry.unread_count - 1) }
              : entry
          ) ?? null
      )
      window.dispatchEvent(new Event(UNREAD_MESSAGES_CHANGED_EVENT))
    },
    [selectedId]
  )

  const handleOpportunityRead = useCallback(
    (message: OpportunityMessage) => {
      const readAt = new Date().toISOString()
      setOpportunityMessages(
        (current) =>
          current?.map((entry) =>
            entry.id === message.id ? { ...entry, read_at: readAt } : entry
          ) ?? null
      )
      setConversations(
        (current) =>
          current?.map((entry) =>
            entry.participant_id === selectedId
              ? { ...entry, unread_count: Math.max(0, entry.unread_count - 1) }
              : entry
          ) ?? null
      )
      window.dispatchEvent(new Event(UNREAD_MESSAGES_CHANGED_EVENT))
    },
    [selectedId]
  )

  const refreshExchange = useCallback(
    async (updated: BarterTransaction) => {
      setExchanges(
        (current) =>
          current?.map((exchange) =>
            exchange.id === updated.id ? updated : exchange
          ) ?? null
      )
      const participantId =
        updated.requester_id === userId
          ? updated.listing_owner_id
          : updated.requester_id
      updateConversationActivity(participantId, {
        last_activity_at: updated.updated_at,
        last_activity_kind: "barter",
        last_activity_body: "",
        last_activity_listing_title: updated.target_title,
        last_activity_need_id: null,
        last_activity_need_title: "",
      })
      requestAnimationFrame(() => bottomRef.current?.scrollIntoView({ block: "end" }))
    },
    [updateConversationActivity, userId]
  )

  const refreshListingTransaction = useCallback(
    async (updated: ListingTransaction) => {
      setListingTransactions((current) => {
        const rows = current ?? []
        return rows.some((record) => record.id === updated.id)
          ? rows.map((record) => (record.id === updated.id ? updated : record))
          : [...rows, updated]
      })
      const participantId =
        updated.seller_id === userId ? updated.buyer_id : updated.seller_id
      updateConversationActivity(participantId, {
        last_activity_at: updated.updated_at,
        last_activity_kind: "transaction",
        last_activity_body: "",
        last_activity_listing_title: updated.listing_title,
        last_activity_need_id: null,
        last_activity_need_title: "",
      })
      window.dispatchEvent(new Event(UNREAD_MESSAGES_CHANGED_EVENT))
    },
    [updateConversationActivity, userId]
  )

  const selectConversation = useCallback(
    (participantId: number) => {
      if (selectedId === participantId) return
      setItems(null)
      setExchanges(null)
      setListingTransactions(null)
      setOpportunityMessages(null)
      setOpportunityHasMore(false)
      setOpportunityBeforeId(null)
      setSelectedId(participantId)
      setBody("")
      setReplyContextId("")
      const params = new URLSearchParams(location.search)
      params.set("contact", String(participantId))
      navigate(
        { pathname: location.pathname, search: `?${params.toString()}` },
        { replace: true, state: location.state }
      )
    },
    [location, navigate, selectedId]
  )

  const backToContacts = useCallback(() => {
    setItems(null)
    setExchanges(null)
    setListingTransactions(null)
    setOpportunityMessages(null)
    setOpportunityHasMore(false)
    setOpportunityBeforeId(null)
    setSelectedId(null)
    setBody("")
    setReplyContextId("")
    const params = new URLSearchParams(location.search)
    params.delete("contact")
    navigate(
      {
        pathname: location.pathname,
        search: params.size ? `?${params.toString()}` : "",
      },
      { replace: true, state: location.state }
    )
  }, [location, navigate])

  const loadThread = useCallback(
    async (participantId: number, beforeId?: number) => {
      const [page, opportunityPage] = await Promise.all([
        hasMore
          ? getMessageConversation(participantId, beforeId)
          : Promise.resolve({
              items: [],
              has_more: false,
              next_before_id: null,
            }),
        opportunityHasMore
          ? getOpportunityMessageConversation(
              participantId,
              opportunityBeforeId ?? undefined
            )
          : Promise.resolve({
              items: [],
              has_more: false,
              next_before_id: null,
            }),
      ])
      setItems((previous) => [...page.items, ...(previous ?? [])])
      setHasMore(page.has_more)
      setOpportunityMessages((previous) => [
        ...opportunityPage.items,
        ...(previous ?? []),
      ])
      setOpportunityHasMore(opportunityPage.has_more)
      setOpportunityBeforeId(opportunityPage.next_before_id)
      return page
    },
    [hasMore, opportunityHasMore, opportunityBeforeId]
  )

  useEffect(() => {
    if (selectedId === null) return
    let current = true
    Promise.all([
      getMessageConversation(selectedId),
      getBarterTransactions(selectedId),
      getListingTransactions(selectedId),
      getOpportunityMessageConversation(selectedId),
    ]).then(
      ([page, barterThreads, transactionThreads, opportunityPage]) => {
        if (current) {
          setItems(page.items)
          setExchanges(barterThreads)
          setListingTransactions(transactionThreads)
          setOpportunityMessages(opportunityPage.items)
          setHasMore(page.has_more)
          setOpportunityHasMore(opportunityPage.has_more)
          setOpportunityBeforeId(opportunityPage.next_before_id)
          requestAnimationFrame(() =>
            bottomRef.current?.scrollIntoView({ block: "end" })
          )
        }
      },
      () => current && setFailed(true)
    )
    return () => {
      current = false
    }
  }, [selectedId])

  useEffect(() => {
    if (selectedId === null) return
    let current = true
    let refreshing = false

    const refreshThread = async () => {
      if (refreshing || document.visibilityState === "hidden") return
      refreshing = true
      const scrollContainer = threadScrollRef.current
      const wasNearBottom =
        !scrollContainer ||
        scrollContainer.scrollHeight -
          scrollContainer.scrollTop -
          scrollContainer.clientHeight <
          120

      try {
        const [
          contacts,
          page,
          barterThreads,
          transactionThreads,
          opportunityPage,
        ] = await Promise.all([
          getMessageConversationListPage(),
          getMessageConversation(selectedId),
          getBarterTransactions(selectedId),
          getListingTransactions(selectedId),
          getOpportunityMessageConversation(selectedId),
        ])
        if (!current) return

        setConversations((previous) => {
          const byParticipant = new Map(
            (previous ?? []).map((conversation) => [
              conversation.participant_id,
              conversation,
            ])
          )
          contacts.items.forEach((conversation) =>
            byParticipant.set(conversation.participant_id, conversation)
          )
          return [...byParticipant.values()].sort(
            (a, b) =>
              Date.parse(b.last_activity_at) - Date.parse(a.last_activity_at) ||
              b.participant_id - a.participant_id
          )
        })
        setItems((previous) => {
          const byId = new Map(
            (previous ?? []).map((message) => [message.id, message])
          )
          page.items.forEach((message) => byId.set(message.id, message))
          return [...byId.values()].sort(
            (a, b) =>
              Date.parse(a.created_at) - Date.parse(b.created_at) || a.id - b.id
          )
        })
        setExchanges((previous) => {
          const byId = new Map(
            (previous ?? []).map((exchange) => [exchange.id, exchange])
          )
          barterThreads.forEach((exchange) => byId.set(exchange.id, exchange))
          return [...byId.values()]
        })
        setListingTransactions((previous) => {
          const byId = new Map(
            (previous ?? []).map((record) => [record.id, record])
          )
          transactionThreads.forEach((record) => byId.set(record.id, record))
          return [...byId.values()].sort(
            (a, b) =>
              Date.parse(a.created_at) - Date.parse(b.created_at) || a.id - b.id
          )
        })
        setOpportunityMessages((previous) => {
          const byId = new Map(
            (previous ?? []).map((message) => [message.id, message])
          )
          opportunityPage.items.forEach((message) =>
            byId.set(message.id, message)
          )
          return [...byId.values()].sort(
            (a, b) =>
              Date.parse(a.created_at) - Date.parse(b.created_at) || a.id - b.id
          )
        })
        // The initial load and explicit "load earlier" action own these
        // cursors. The newest page's `has_more` flags could reopen pagination
        // after the member had reached the oldest loaded message.
        setOpportunityBeforeId(
          (beforeId) => beforeId ?? opportunityPage.next_before_id
        )
        window.dispatchEvent(new Event(UNREAD_MESSAGES_CHANGED_EVENT))

        if (wasNearBottom) {
          requestAnimationFrame(() =>
            bottomRef.current?.scrollIntoView({ block: "end" })
          )
        }
      } catch {
        // Keep the open conversation usable during brief connectivity failures.
      } finally {
        refreshing = false
      }
    }

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") void refreshThread()
    }
    const timer = window.setInterval(() => void refreshThread(), 10_000)
    document.addEventListener("visibilitychange", onVisibilityChange)
    return () => {
      current = false
      window.clearInterval(timer)
      document.removeEventListener("visibilitychange", onVisibilityChange)
    }
  }, [selectedId])



  if (failed) return <p role="alert">{t("market.error")}</p>
  if (!conversations)
    return (
      <p className="px-3" role="status">
        {t("market.loading")}
      </p>
    )

  const date = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  })
  const activities =
    items && exchanges && listingTransactions && opportunityMessages
      ? threadActivities(
          items,
          exchanges,
          listingTransactions,
          opportunityMessages
        )
      : null
  const replyOptions: ReplyContext[] = [
    {
      id: "general",
      kind: "general",
      label: t("market.generalConversationOption"),
    },
  ]
  if (items) {
    const seenListings = new Set<number>()
    for (const message of [...items].reverse()) {
      if (message.listing_id === null) continue
      const listingId = message.listing_id
      if (seenListings.has(listingId)) continue
      seenListings.add(listingId)
      replyOptions.push({
        id: `listing:${listingId}`,
        kind: "listing",
        label: `${t("market.listingContext")} · ${message.listing_title}`,
        listingId,
        listingOwnerId: message.listing_owner_id,
        listingMode: message.listing_mode,
        replyTo: message.id,
      })
    }
  }
  for (const exchange of exchanges ?? []) {
    if (exchange.status === "pending" || exchange.status === "accepted") {
      replyOptions.push({
        id: `barter:${exchange.id}`,
        kind: "barter",
        label: `${t("market.barterActivity")} · ${exchange.target_title}`,
        exchangeId: exchange.id,
      })
    }
  }
  if (opportunityMessages) {
    const seenNeeds = new Set<number>()
    for (const message of [...opportunityMessages].reverse()) {
      if (seenNeeds.has(message.need_id)) continue
      seenNeeds.add(message.need_id)
      replyOptions.push({
        id: `opportunity:${message.need_id}`,
        kind: "opportunity",
        label: `${t("market.opportunityActivity")} · ${message.need_title}`,
        needId: message.need_id,
        replyTo: message.id,
      })
    }
  }
  const latestActivity = activities?.at(-1)
  let defaultReplyId = "general"
  if (
    latestActivity?.kind === "listing" &&
    latestActivity.message.listing_id !== null
  ) {
    defaultReplyId = `listing:${latestActivity.message.listing_id}`
  } else if (
    latestActivity?.kind === "listing-transaction-event" &&
    latestActivity.transaction.listing_id !== null
  ) {
    defaultReplyId = `listing:${latestActivity.transaction.listing_id}`
  } else if (latestActivity?.kind === "opportunity-message") {
    defaultReplyId = `opportunity:${latestActivity.message.need_id}`
  } else if (
    latestActivity &&
    (latestActivity.kind === "barter-message" ||
      latestActivity.kind === "barter-offer" ||
      latestActivity.kind === "barter-event") &&
    (latestActivity.exchange.status === "pending" ||
      latestActivity.exchange.status === "accepted")
  ) {
    defaultReplyId = `barter:${latestActivity.exchange.id}`
  }
  const replyContext =
    replyOptions.find((option) => option.id === replyContextId) ??
    replyOptions.find((option) => option.id === defaultReplyId) ??
    replyOptions[0]
  const contextTransactions =
    replyContext.kind === "listing"
      ? (listingTransactions?.filter(
          (record) => record.listing_id === replyContext.listingId
        ) ?? [])
      : []
  const oneTimeAlreadyCompleted = contextTransactions.some(
    (record) =>
      record.fulfillment_mode === "one_time" && record.status === "completed"
  )
  const contextHasPending = contextTransactions.some(
    (record) => record.status === "pending"
  )

  return (
    <section className="mx-2 mb-2 flex min-h-0 flex-1 overflow-hidden rounded-xl border bg-card sm:mx-4">
      <aside
        className={`w-full shrink-0 overflow-y-auto border-r sm:w-72 lg:w-80 ${selectedId !== null ? "hidden sm:block" : "block"}`}
        aria-label={t("market.contacts")}
      >
        <h2 className="border-b px-4 py-3 text-sm font-semibold">
          {t("market.contacts")}
        </h2>
        {conversations.length === 0 ? (
          <p className="p-4 text-sm text-muted-foreground">
            {t("market.empty.messages")}
          </p>
        ) : (
          conversations.map((conversation) => {
            const last = conversation.last_message
            const preview =
              conversation.last_activity_kind === "barter"
                ? `${t("market.barterActivity")} · ${conversation.last_activity_listing_title}`
                : conversation.last_activity_kind === "transaction"
                  ? `${t("market.transactionActivity")} · ${conversation.last_activity_listing_title}`
                  : conversation.last_activity_kind === "opportunity"
                    ? `${t("market.opportunityActivity")} · ${conversation.last_activity_need_title}: ${conversation.last_activity_body}`
                    : `${last?.sender_id === userId ? `${t("market.you")}: ` : ""}${conversation.last_activity_body}`
            return (
              <button
                key={conversation.participant_id}
                type="button"
                onClick={() => selectConversation(conversation.participant_id)}
                className={`flex w-full gap-3 border-b p-3 text-left transition-colors hover:bg-muted/70 ${selectedId === conversation.participant_id ? "bg-muted" : ""}`}
                aria-current={
                  selectedId === conversation.participant_id
                    ? "true"
                    : undefined
                }
              >
                <span
                  className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/10 text-sm font-semibold text-primary"
                  aria-hidden="true"
                >
                  {conversation.participant.slice(0, 1).toLocaleUpperCase()}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-medium">
                      {conversation.participant}
                    </span>
                    <time className="shrink-0 text-xs text-muted-foreground">
                      {date.format(new Date(conversation.last_activity_at))}
                    </time>
                  </span>
                  <span className="mt-1 block truncate text-xs text-muted-foreground">
                    {preview}
                  </span>
                </span>
                {conversation.unread_count > 0 && (
                  <span className="mt-1 grid size-5 shrink-0 place-items-center rounded-full bg-primary text-[10px] font-semibold text-white">
                    {conversation.unread_count > 99
                      ? "99+"
                      : conversation.unread_count}
                  </span>
                )}
              </button>
            )
          })
        )}
        {conversationNextOffset !== null && conversations.length > 0 && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="w-full rounded-none border-t text-xs"
            onClick={loadMoreConversations}
            disabled={loadingConversations}
          >
            {loadingConversations
              ? t("market.loading")
              : conversationPageFailed
                ? t("market.retryConversations")
                : t("market.loadMoreConversations")}
          </Button>
        )}
      </aside>
      <div
        className={`min-w-0 flex-1 flex-col ${selectedId !== null ? "flex" : "hidden sm:flex"}`}
      >
        {!selected ? (
          <div className="grid flex-1 place-items-center text-sm text-muted-foreground">
            {t("market.chooseConversation")}
          </div>
        ) : (
          <>
            <header className="flex shrink-0 items-center gap-3 border-b px-3 py-2.5 sm:px-4">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="sm:hidden"
                onClick={backToContacts}
                aria-label={t("market.backToContacts")}
                title={t("market.backToContacts")}
              >
                <ArrowLeft className="size-4" />
              </Button>
              <span
                className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/10 text-sm font-semibold text-primary"
                aria-hidden="true"
              >
                {selected.participant.slice(0, 1).toLocaleUpperCase()}
              </span>
              <div className="min-w-0">
                <h2 className="truncate text-sm font-semibold">
                  {selected.participant}
                </h2>
                <p className="truncate text-xs text-muted-foreground">
                  {selected.last_activity_listing_title
                    ? t("market.conversationAbout", {
                        listing: selected.last_activity_listing_title,
                      })
                    : selected.last_activity_kind === "opportunity"
                      ? `${t("market.opportunityActivity")} · ${selected.last_activity_need_title}`
                      : t("market.barterActivity")}
                </p>
              </div>
            </header>
            <div
              ref={threadScrollRef}
              className="min-h-0 flex-1 overflow-y-auto bg-muted/20 py-4 ps-3 pe-0 sm:ps-5 sm:pe-0"
            >
              {(hasMore || opportunityHasMore) &&
              (Boolean(items?.length) ||
                Boolean(opportunityMessages?.length)) ? (
                <div className="mb-4 text-center">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={loadingOlder}
                    onClick={async () => {
                      setLoadingOlder(true)
                      try {
                        await loadThread(
                          selected.participant_id,
                          items?.[0]?.id
                        )
                      } finally {
                        setLoadingOlder(false)
                      }
                    }}
                  >
                    {loadingOlder
                      ? t("market.loading")
                      : t("market.loadEarlier")}
                  </Button>
                </div>
              ) : null}
              {!activities ? (
                <p role="status" className="text-center text-sm">
                  {t("market.loading")}
                </p>
              ) : activities.length === 0 ? (
                <p className="text-center text-sm text-muted-foreground">
                  {t("market.empty.messages")}
                </p>
              ) : (
                <div className="flex w-full flex-col gap-2">
                  {activities.map((activity, index) =>
                    activity.kind === "listing" ? (
                      <ChatBubble
                        key={activity.key}
                        item={activity.message}
                        userId={userId}
                        date={date}
                        previous={
                          activities
                            .slice(0, index)
                            .reverse()
                            .find((entry) => entry.kind === "listing")?.message
                        }
                        onRead={handleRead}
                      />
                    ) : activity.kind === "barter-message" ? (
                      <BarterMessageBubble
                        key={activity.key}
                        exchange={activity.exchange}
                        message={activity.message}
                        userId={userId}
                        date={date}
                        onRead={handleBarterRead}
                      />
                    ) : activity.kind === "barter-offer" ? (
                      <BarterOfferBubble
                        key={activity.key}
                        exchange={activity.exchange}
                        offer={activity.offer}
                        event={activity.event}
                        userId={userId}
                        date={date}
                        onRead={handleBarterRead}
                        onUpdate={refreshExchange}
                      />
                    ) : activity.kind === "listing-transaction-event" ? (
                      <ListingTransactionEventBubble
                        key={activity.key}
                        transaction={activity.transaction}
                        event={activity.event}
                        userId={userId}
                        date={date}
                        onRead={handleListingTransactionRead}
                        onUpdate={refreshListingTransaction}
                      />
                    ) : activity.kind === "opportunity-message" ? (
                      <OpportunityMessageBubble
                        key={activity.key}
                        message={activity.message}
                        userId={userId}
                        date={date}
                        onRead={handleOpportunityRead}
                      />
                    ) : (
                      <BarterEventBubble
                        key={activity.key}
                        exchange={activity.exchange}
                        event={activity.event}
                        userId={userId}
                        date={date}
                        onRead={handleBarterRead}
                        onUpdate={refreshExchange}
                      />
                    )
                  )}
                </div>
              )}
              <div ref={bottomRef} />
            </div>
            <form
              className="flex shrink-0 items-end gap-2 border-t bg-background p-2 sm:px-3"
              onSubmit={async (event) => {
                event.preventDefault()
                const text = body.trim()
                if (!text || !replyContext || sending) return
                setSending(true)
                try {
                  if (replyContext.kind === "barter") {
                    const exchange = exchanges?.find(
                      (entry) => entry.id === replyContext.exchangeId
                    )
                    const sent = await sendBarterMessage(
                      replyContext.exchangeId,
                      text
                    )
                    setExchanges(
                      (current) =>
                        current?.map((exchange) =>
                          exchange.id === replyContext.exchangeId
                            ? {
                                ...exchange,
                                messages: [...exchange.messages, sent],
                                updated_at: sent.created_at,
                              }
                            : exchange
                        ) ?? null
                    )
                    updateConversationActivity(selected.participant_id, {
                      last_activity_at: sent.created_at,
                      last_activity_kind: "barter",
                      last_activity_body: "",
                      last_activity_listing_title: exchange?.target_title ?? "",
                      last_activity_need_id: null,
                      last_activity_need_title: "",
                    })
                  } else if (replyContext.kind === "opportunity") {
                    const sent = await sendOpportunityMessage(
                      replyContext.needId,
                      text,
                      replyContext.replyTo
                    )
                    setOpportunityMessages((current) => [
                      ...(current ?? []),
                      sent,
                    ])
                    updateConversationActivity(selected.participant_id, {
                      last_activity_at: sent.created_at,
                      last_activity_kind: "opportunity",
                      last_activity_body: sent.body,
                      last_activity_listing_title: "",
                      last_activity_need_id: sent.need_id,
                      last_activity_need_title: sent.need_title,
                    })
                  } else if (replyContext.kind === "general") {
                    const sent = await sendGeneralMessage(
                      selected.participant_id,
                      text
                    )
                    setItems((current) => [...(current ?? []), sent])
                    updateConversationActivity(selected.participant_id, {
                      last_message: sent,
                      last_activity_at: sent.created_at,
                      last_activity_kind: "listing",
                      last_activity_body: sent.body,
                      last_activity_listing_title: sent.listing_title,
                      last_activity_need_id: null,
                      last_activity_need_title: "",
                    })
                  } else {
                    const sent = await sendListingMessage(
                      replyContext.listingId,
                      text,
                      replyContext.replyTo
                    )
                    setItems((current) => [...(current ?? []), sent])
                    updateConversationActivity(selected.participant_id, {
                      last_message: sent,
                      last_activity_at: sent.created_at,
                      last_activity_kind: "listing",
                      last_activity_body: sent.body,
                      last_activity_listing_title: sent.listing_title,
                      last_activity_need_id: null,
                      last_activity_need_title: "",
                    })
                  }
                  setBody("")
                  requestAnimationFrame(() =>
                    bottomRef.current?.scrollIntoView({ block: "end" })
                  )
                } catch {
                  setFailed(true)
                } finally {
                  setSending(false)
                }
              }}
            >
              <div className="min-w-0 flex-1 space-y-1">
                {replyOptions.length > 1 ? (
                  <div className="flex min-w-0 items-center gap-2">
                    <label
                      className="shrink-0 text-[11px] text-muted-foreground"
                      htmlFor="reply-context-select"
                    >
                      {t("market.replyContextLabel")}
                    </label>
                    <select
                      aria-label={t("market.replyContext")}
                      id="reply-context-select"
                      className="max-w-full min-w-0 flex-1 rounded-md border bg-background px-2 py-1 text-xs"
                      value={replyContext?.id ?? ""}
                      onChange={(event) =>
                        setReplyContextId(event.target.value)
                      }
                    >
                      {replyOptions.map((option) => (
                        <option key={option.id} value={option.id}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <p className="m-0 truncate text-[11px] text-muted-foreground">
                    {t("market.replyContextLabel")}: {replyContext?.label}
                  </p>
                )}
                {replyContext.kind === "listing" &&
                  replyContext.listingOwnerId === userId &&
                  replyContext.listingMode !== "trueque" &&
                  !contextHasPending &&
                  !oneTimeAlreadyCompleted && (
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      {transactionReportFailed && (
                        <p
                          role="alert"
                          className="m-0 text-xs text-destructive"
                        >
                          {t("market.transactionError")}
                        </p>
                      )}
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={reportingListingId !== null}
                        onClick={async () => {
                          setReportingListingId(replyContext.listingId)
                          setTransactionReportFailed(false)
                          try {
                            const created = await reportListingTransaction(
                              replyContext.listingId,
                              selected.participant_id
                            )
                            await refreshListingTransaction(created)
                          } catch {
                            setTransactionReportFailed(true)
                          } finally {
                            setReportingListingId(null)
                          }
                        }}
                      >
                        {reportingListingId === replyContext.listingId
                          ? t("market.loading")
                          : t("market.reportTransaction")}
                      </Button>
                    </div>
                  )}
                <Textarea
                  aria-label={t("market.message")}
                  placeholder={
                    replyContext?.kind === "barter"
                      ? t("market.barterMessagePlaceholder")
                      : replyContext?.kind === "general"
                        ? t("market.message")
                        : t("market.replyPlaceholder")
                  }
                  rows={1}
                  maxLength={1000}
                  value={body}
                  onChange={(event) => setBody(event.target.value)}
                  onKeyDown={(event) => {
                    if (
                      event.key === "Enter" &&
                      !event.shiftKey &&
                      !event.nativeEvent.isComposing &&
                      event.nativeEvent.keyCode !== 229
                    ) {
                      event.preventDefault()
                      event.currentTarget.form?.requestSubmit()
                    }
                  }}
                  className="max-h-32 min-h-10 resize-y"
                />
              </div>
              <Button
                type="submit"
                size="icon"
                disabled={!body.trim() || sending || !replyContext}
                aria-label={t("market.send")}
                title={t("market.send")}
              >
                <Send className="size-4" />
              </Button>
            </form>
          </>
        )}
      </div>
    </section>
  )
}

function useReadWhenVisible(
  ref: RefObject<HTMLDivElement | null>,
  shouldRead: boolean,
  markRead: () => Promise<void>
) {
  const attempted = useRef(false)
  useEffect(() => {
    if (!shouldRead || !ref.current) return
    let current = true
    const mark = () => {
      if (attempted.current) return
      attempted.current = true
      markRead().catch(() => {
        attempted.current = false
      })
    }
    if (typeof IntersectionObserver === "undefined") {
      mark()
      return () => {
        current = false
      }
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer.disconnect()
          if (current) mark()
        }
      },
      { threshold: 0.2 }
    )
    observer.observe(ref.current)
    return () => {
      current = false
      observer.disconnect()
    }
  }, [markRead, ref, shouldRead])
}

function OpportunityMessageBubble({
  message,
  userId,
  date,
  onRead,
}: {
  message: OpportunityMessage
  userId: number
  date: Intl.DateTimeFormat
  onRead: (message: OpportunityMessage) => void
}) {
  const { t } = useI18n()
  const rowRef = useRef<HTMLDivElement>(null)
  const mine = message.sender_id === userId
  const markRead = useCallback(async () => {
    const result = await markOpportunityMessageRead(message.need_id, message.id)
    if (result.read) onRead(message)
  }, [message, onRead])
  useReadWhenVisible(rowRef, !mine && !message.read_at, markRead)

  return (
    <div
      ref={rowRef}
      className={`flex ${mine ? "justify-end" : "justify-start"}`}
    >
      <article
        className={`max-w-[88%] rounded-2xl px-3 py-2 shadow-sm sm:max-w-[75%] ${mine ? "rounded-br-sm bg-primary text-primary-foreground" : "rounded-bl-sm border bg-background"}`}
      >
        <p
          className={`mb-1 flex flex-wrap items-center gap-1 text-[11px] font-medium ${mine ? "text-primary-foreground" : "text-primary"}`}
        >
          <span>{t("market.opportunityActivity")}</span>
          <span aria-hidden="true">·</span>
          <span>{message.need_title}</span>
        </p>
        <p className="text-sm break-words whitespace-pre-wrap">
          {message.body}
        </p>
        <div
          className={`mt-1 flex items-center justify-end gap-2 text-[10px] ${mine ? "text-primary-foreground" : "text-muted-foreground"}`}
        >
          <time dateTime={message.created_at}>
            {date.format(new Date(message.created_at))}
          </time>
        </div>
        <MessageReportForm target="opportunity" messageId={message.id} />
      </article>
    </div>
  )
}

function BarterMessageBubble({
  exchange,
  message,
  userId,
  date,
  onRead,
}: {
  exchange: BarterTransaction
  message: BarterMessage
  userId: number
  date: Intl.DateTimeFormat
  onRead: (exchangeId: number, kind: "message" | "event", id: number) => void
}) {
  const { t } = useI18n()
  const location = useLocation()
  const rowRef = useRef<HTMLDivElement>(null)
  const mine = message.sender_id === userId
  const markRead = useCallback(async () => {
    const result = await markBarterMessageRead(message.id)
    if (result.read) onRead(exchange.id, "message", message.id)
  }, [exchange.id, message.id, onRead])
  useReadWhenVisible(rowRef, !mine && !message.read_at, markRead)

  return (
    <div
      ref={rowRef}
      className={`flex ${mine ? "justify-end" : "justify-start"}`}
    >
      <article
        className={`max-w-[88%] rounded-2xl px-3 py-2 shadow-sm sm:max-w-[75%] ${mine ? "rounded-br-sm bg-primary text-primary-foreground" : "rounded-bl-sm border bg-background"}`}
      >
        <p
          className={`mb-1 flex flex-wrap items-center gap-1 text-[11px] font-medium ${mine ? "text-primary-foreground" : "text-primary"}`}
        >
          <span>{t("market.barterActivity")}</span>
          <span aria-hidden="true">·</span>
          {exchange.target_listing_id ? (
            <ListingDetailLink
              className="underline decoration-current/50 underline-offset-2"
              to={`/listings/${exchange.target_listing_id}`}
              state={{ listingOrigin: location }}
            >
              {exchange.target_title}
            </ListingDetailLink>
          ) : (
            <span>{exchange.target_title}</span>
          )}
        </p>
        <p className="text-sm break-words whitespace-pre-wrap">
          {message.body}
        </p>
        <div
          className={`mt-1 flex items-center justify-end gap-2 text-[10px] ${mine ? "text-primary-foreground" : "text-muted-foreground"}`}
        >
          <time dateTime={message.created_at}>
            {date.format(new Date(message.created_at))}
          </time>
          {!mine && (
            <details className="text-foreground">
              <summary className="cursor-pointer">⋯</summary>
              <MessageReportForm target="barter" messageId={message.id} />
            </details>
          )}
        </div>
      </article>
    </div>
  )
}

function BarterOfferBubble({
  exchange,
  offer,
  event,
  userId,
  date,
  onRead,
  onUpdate,
}: {
  exchange: BarterTransaction
  offer: BarterOffer
  event?: BarterEvent
  userId: number
  date: Intl.DateTimeFormat
  onRead: (exchangeId: number, kind: "message" | "event", id: number) => void
  onUpdate: (exchange: BarterTransaction) => Promise<void>
}) {
  const { t } = useI18n()
  const location = useLocation()
  const rowRef = useRef<HTMLDivElement>(null)
  const [busy, setBusy] = useState(false)
  const [failureDetail, setFailureDetail] = useState<string | null>(null)
  const mine = offer.proposed_by_id === userId
  const latest = exchange.offers.at(-1)?.id === offer.id
  const offerStatus =
    latest && exchange.status === "cancelled" ? "cancelled" : offer.status
  const invalidOffer = offer.proposed_by_id === exchange.listing_owner_id
  const isCurrent = latest && (exchange.events.length === 0 || exchange.events.at(-1)?.id === event?.id)
  const canRespond = isCurrent && exchange.status === "pending" && !mine
  const markRead = useCallback(async () => {
    if (!event) return
    const result = await markBarterEventRead(event.id)
    if (result.read) onRead(exchange.id, "event", event.id)
  }, [event, exchange.id, onRead])
  useReadWhenVisible(
    rowRef,
    Boolean(event && !mine && !event.read_at),
    markRead
  )

  async function run(action: "accept" | "reject" | "cancel" | "confirm") {
    if (busy) return
    setBusy(true)
    setFailureDetail(null)
    try {
      await onUpdate(await actOnBarter(exchange.id, action))
    } catch (error) {
      setFailureDetail(error instanceof ApiError ? error.detail : "unknown_error")
    } finally {
      setBusy(false)
    }
  }


  return (
    <div
      ref={rowRef}
      className={`flex ${mine ? "justify-end" : "justify-start"}`}
    >
      <article
        className={`w-full max-w-[88%] space-y-2 rounded-xl border p-3 shadow-sm sm:max-w-[36rem] ${mine ? "border-primary/20 bg-primary/5" : "bg-background"}`}
      >
        <header className="flex flex-wrap items-center justify-between gap-2">
          <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-semibold">
            {t("market.barterOfferCard")}
          </span>
          <span className="text-xs text-muted-foreground">
            {t(`market.offerStatus.${offerStatus}`)}
          </span>
        </header>
        <p className="m-0 text-sm">
          {!mine && <><span className="font-medium">{offer.proposed_by}</span>{" "}</>}
          {t(mine ? "market.barterOfferOwn" : "market.barterOfferTheir")}{" "}
          {offer.offered_listing_id ? (
            <ListingDetailLink
              className="font-semibold text-primary underline underline-offset-2"
              to={`/listings/${offer.offered_listing_id}`}
              state={{ listingOrigin: location }}
            >
              {offer.offered_title}
            </ListingDetailLink>
          ) : (
            <span className="font-semibold">{offer.offered_title}</span>
          )}
        </p>
        <p className="m-0 text-xs text-muted-foreground">
          {t(exchange.listing_owner_id === userId ? "market.barterTargetYours" : "market.barterTargetTheirs")}{" "}
          {exchange.target_listing_id ? (
            <ListingDetailLink
              className="underline underline-offset-2"
              to={`/listings/${exchange.target_listing_id}`}
              state={{ listingOrigin: location }}
            >
              {exchange.target_title}
            </ListingDetailLink>
          ) : (
            exchange.target_title
          )}
        </p>
        <time
          className="block text-right text-[10px] text-muted-foreground"
          dateTime={offer.created_at}
        >
          {date.format(new Date(offer.created_at))}
        </time>
        {invalidOffer && <p role="alert" className="text-xs text-destructive">{t("market.barterInvalidCounter")}</p>}
        {latest && canRespond && (
          <div className="flex flex-wrap gap-2 border-t pt-2">
            <Button
              size="sm"
              disabled={busy || invalidOffer}
              onClick={() => void run("accept")}
            >
              {t("market.acceptOffer")}
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => void run("reject")}
            >
              {t("market.rejectOffer")}
            </Button>

          </div>
        )}
        {isCurrent && mine && exchange.status === "pending" && (
            <Button
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() => void run("cancel")}
            >
              {t("market.withdrawBarterOffer")}
            </Button>
          )}
        {failureDetail && (
          <p role="alert" className="m-0 text-xs text-destructive">
            {t(
              failureDetail === "barter_listing_unavailable"
                ? "market.barterListingUnavailable"
                : "market.error"
            )}
          </p>
        )}
      </article>
    </div>
  )
}

function BarterEventBubble({
  exchange,
  event,
  userId,
  date,
  onRead,
  onUpdate,
}: {
  exchange: BarterTransaction
  event: BarterEvent
  userId: number
  date: Intl.DateTimeFormat
  onRead: (exchangeId: number, kind: "message" | "event", id: number) => void
  onUpdate: (exchange: BarterTransaction) => Promise<void>
}) {
  const { t } = useI18n()
  const location = useLocation()
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const rowRef = useRef<HTMLDivElement>(null)
  const mine = event.actor_id === userId
  const latest = exchange.events.at(-1)?.id === event.id
  const interactive = latest && exchange.status === "accepted"
  const confirmed = exchange.requester_id === userId ? exchange.requester_confirmed : exchange.owner_confirmed
  const offer = exchange.offers.at(-1)
  const markRead = useCallback(async () => {
    const result = await markBarterEventRead(event.id)
    if (result.read) onRead(exchange.id, "event", event.id)
  }, [event.id, exchange.id, onRead])
  useReadWhenVisible(rowRef, !mine && !event.read_at, markRead)
  async function act(action: "confirm" | "cancel") {
    setBusy(true)
    setFailed(false)
    try { await onUpdate(await actOnBarter(exchange.id, action)) }
    catch { setFailed(true) }
    finally { setBusy(false) }
  }
  return (
    <div ref={rowRef} className="flex justify-center">
      <article className={`w-full max-w-[36rem] space-y-2 text-sm ${interactive ? "rounded-lg border bg-muted/40 p-3" : "border-s-2 border-border/70 py-1 ps-3"}`}>
        {event.action === "accepted" && mine ? (
          <p className="m-0">
            {t("market.barterAcceptedOwn", { name: exchange.requester })}{" "}
            {exchange.target_listing_id ? <ListingDetailLink className="font-semibold underline" to={`/listings/${exchange.target_listing_id}`} state={{ listingOrigin: location }}>{exchange.target_title}</ListingDetailLink> : <span className="font-semibold">{exchange.target_title}</span>}
            {" "}{t("market.barterAcceptedFor")}{" "}
            {offer?.offered_listing_id ? <ListingDetailLink className="font-semibold underline" to={`/listings/${offer.offered_listing_id}`} state={{ listingOrigin: location }}>{offer.offered_title}</ListingDetailLink> : <span className="font-semibold">{offer?.offered_title}</span>}.
          </p>
        ) : <>
        <p className="m-0"><span className="font-semibold">{event.actor}</span>{" "}{t(`market.barterEvent.${event.action}`)}</p>
        <p className="m-0 text-xs text-muted-foreground">
          {t("market.barterSummaryPrefix")}{" "}
          {offer?.offered_listing_id ? <ListingDetailLink className="underline" to={`/listings/${offer.offered_listing_id}`} state={{ listingOrigin: location }}>{offer.offered_title}</ListingDetailLink> : offer?.offered_title}
          {" "}{t("market.barterSummaryBetween")}{" "}
          {exchange.target_listing_id ? <ListingDetailLink className="underline" to={`/listings/${exchange.target_listing_id}`} state={{ listingOrigin: location }}>{exchange.target_title}</ListingDetailLink> : exchange.target_title}
        </p>
        </>}
        {latest && exchange.status === "completed" && <p className="m-0 text-sm font-medium">{t("market.bothConfirmed")}</p>}
        {latest && exchange.status === "accepted" && !confirmed && <p className="!mt-3 text-xs text-muted-foreground">{t("market.barterConfirmationHelp")}</p>}
        {latest && exchange.status === "accepted" && <div className="flex flex-wrap gap-2 border-t pt-2">
          {!confirmed && <Button size="sm" disabled={busy} onClick={() => void act("confirm")}>{t("market.confirmExchange")}</Button>}
          {confirmed && <span className="text-sm text-muted-foreground">{t("market.waitingBarterConfirmation")}</span>}
          <Button size="sm" variant="outline" disabled={busy} onClick={() => void act("cancel")}>{t("market.cancelExchange")}</Button>
        </div>}
        {failed && <p role="alert" className="m-0 text-xs text-destructive">{t("market.error")}</p>}
        <time className="block text-right text-[10px] text-muted-foreground" dateTime={event.created_at}>{date.format(new Date(event.created_at))}</time>
      </article>
    </div>
  )
}

function ListingTransactionEventBubble({
  transaction,
  event,
  userId,
  date,
  onRead,
  onUpdate,
}: {
  transaction: ListingTransaction
  event: ListingTransactionEvent
  userId: number
  date: Intl.DateTimeFormat
  onRead: (transactionId: number, eventId: number) => void
  onUpdate: (transaction: ListingTransaction) => Promise<void>
}) {
  const { t } = useI18n()
  const rowRef = useRef<HTMLDivElement>(null)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const mine = event.actor_id === userId
  const latest = transaction.events.at(-1)?.id === event.id
  const canBuyerRespond =
    latest &&
    transaction.status === "pending" &&
    userId === transaction.buyer_id
  const canSellerCancel =
    latest &&
    transaction.status === "pending" &&
    userId === transaction.seller_id
  const interactive = canBuyerRespond || canSellerCancel
  const markRead = useCallback(async () => {
    const result = await markListingTransactionEventRead(event.id)
    if (result.read) onRead(transaction.id, event.id)
  }, [event.id, onRead, transaction.id])
  useReadWhenVisible(rowRef, !mine && !event.read_at, markRead)

  async function act(action: "confirm" | "not_completed" | "cancel") {
    if (busy) return
    setBusy(true)
    setFailed(false)
    try {
      await onUpdate(await actOnListingTransaction(transaction.id, action))
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div ref={rowRef} className="flex justify-center py-1">
      <article className={`w-full max-w-lg space-y-2 text-start ${interactive ? "rounded-lg border bg-background/90 p-3" : "border-s-2 border-border/70 py-1 ps-3"}`}>
        <p className="m-0 text-xs text-muted-foreground">
          <span className="font-medium text-foreground">{event.actor}</span>{" "}
          {t(`market.transactionEvent.${event.action}`)} ·{" "}
          {transaction.listing_title}
          <time className="ms-2" dateTime={event.created_at}>
            {date.format(new Date(event.created_at))}
          </time>
        </p>
        <p className="m-0 text-sm">
          {t(`market.transactionStatus.${transaction.status}`)}
        </p>
        {canBuyerRespond && (
          <div className="flex flex-wrap justify-center gap-2">
            <Button
              size="sm"
              disabled={busy}
              onClick={() => void act("confirm")}
            >
              {t("market.confirmTransaction")}
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => void act("not_completed")}
            >
              {t("market.notCompleted")}
            </Button>
          </div>
        )}
        {canSellerCancel && (
          <Button
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() => void act("cancel")}
          >
            {t("market.cancelTransactionReport")}
          </Button>
        )}
        {failed && (
          <p role="alert" className="m-0 text-xs text-destructive">
            {t("market.transactionError")}
          </p>
        )}
      </article>
    </div>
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
          if (current && read)
            onRead({ ...item, read_at: new Date().toISOString() })
        },
        () => {
          attempted.current = false
        }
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
      { threshold: 0.2 }
    )
    observer.observe(row)
    return () => {
      current = false
      observer.disconnect()
    }
  }, [item, onRead, userId])

  const mine = item.sender_id === userId
  const newListingContext =
    !previous ||
    previous.listing_id !== item.listing_id ||
    previous.listing_title !== item.listing_title
  return (
    <div
      ref={rowRef}
      className={`flex ${mine ? "justify-end" : "justify-start"}`}
    >
      <article
        className={`max-w-[88%] rounded-2xl px-3 py-2 shadow-sm sm:max-w-[75%] ${mine ? "rounded-br-sm bg-primary text-primary-foreground" : "rounded-bl-sm border bg-background"}`}
      >
        {newListingContext &&
          (item.listing_id !== null || item.listing_title) && (
            <p
              className={`mb-1 flex items-center gap-1 text-[11px] font-medium ${mine ? "text-primary-foreground" : "text-primary"}`}
            >
              {item.listing_title ? (
                <>
                  <span aria-hidden="true">↳</span>
                  <span>{t("market.listingContext")} ·</span>
                </>
              ) : null}
              {item.listing_id ? (
                <ListingDetailLink
                  className="underline decoration-current/50 underline-offset-2 hover:decoration-current"
                  to={`/listings/${item.listing_id}`}
                  state={{ listingOrigin: location }}
                >
                  {item.listing_title}
                </ListingDetailLink>
              ) : (
                <span>{item.listing_title}</span>
              )}
            </p>
          )}
        <p className="text-sm break-words whitespace-pre-wrap">{item.body}</p>
        <div
          className={`mt-1 flex items-center justify-end gap-2 text-[10px] ${mine ? "text-primary-foreground" : "text-muted-foreground"}`}
        >
          <time dateTime={item.created_at}>
            {date.format(new Date(item.created_at))}
          </time>
          {!mine && item.body !== "[Mensaje oculto por moderación]" && (
            <details className="text-foreground">
              <summary className="cursor-pointer">⋯</summary>
              <MessageReportForm target="listing" messageId={item.id} />
            </details>
          )}
        </div>
      </article>
    </div>
  )
}
