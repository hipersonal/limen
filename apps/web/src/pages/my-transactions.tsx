import { useEffect, useMemo, useState } from "react"
import { Link, Navigate, useLocation } from "react-router-dom"
import { Grid2X2, List, Map as MapIcon, Search } from "lucide-react"
import { Badge } from "@workspace/ui/components/badge"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@workspace/ui/components/toggle-group"
import { ListingPagination } from "@/components/listing-pagination"
import {
  MemberPageContent,
  MemberPageFrame,
  MemberPageNotice,
} from "@/components/member-page"
import { useI18n } from "@/i18n"
import { useAdminAuth } from "@/lib/admin-auth"
import { getMyTransactionPage, type MemberTransactionSummary } from "@/lib/api"

export default function MyTransactionsPage() {
  const { state } = useAdminAuth()
  const location = useLocation()
  if (state.status === "anonymous")
    return <Navigate to="/login" replace state={{ from: location }} />
  return (
    <MemberPageFrame viewport>
      <MemberPageContent
        width="wide"
        className="min-h-0 gap-0 px-4 py-3 sm:px-6"
      >
        {state.status === "authenticated" ? (
          <TransactionHistory key={state.user.id} />
        ) : (
          <MemberPageNotice kind="loading">
            {state.status === "loading" ? "…" : null}
          </MemberPageNotice>
        )}
      </MemberPageContent>
    </MemberPageFrame>
  )
}

function TransactionHistory() {
  const { t, locale } = useI18n()
  const [items, setItems] = useState<MemberTransactionSummary[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [retry, setRetry] = useState(0)
  const [query, setQuery] = useState("")
  const [order, setOrder] = useState<"newest" | "oldest">("newest")
  const [format, setFormat] = useState<"list" | "cards">("list")
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  useEffect(() => {
    let current = true
    async function load() {
      const all: MemberTransactionSummary[] = []
      let offset: number | null = 0
      while (offset !== null) {
        const result = await getMyTransactionPage(offset, 50)
        all.push(...result.items)
        if (result.next_offset !== null && result.next_offset <= offset)
          throw new Error("Invalid transaction page")
        offset = result.next_offset
      }
      if (current) {
        setItems(all)
        setFailed(false)
      }
    }
    void load().catch(() => {
      if (current) setFailed(true)
    })
    return () => {
      current = false
    }
  }, [retry])
  const filtered = useMemo(() => {
    const normalize = (text: string) =>
      text.toLocaleLowerCase().normalize("NFD").replace(/\p{M}/gu, "")
    const terms = normalize(query).trim().split(/\s+/).filter(Boolean)
    return (items ?? [])
      .filter((item) => {
        const status = t(
          item.kind === "barter"
            ? `market.barterStatus.${item.status}`
            : `market.transactionStatus.${item.status}`
        )
        const text = normalize(
          [
            item.title,
            item.participant,
            status,
            t(
              item.kind === "barter"
                ? "market.barterActivity"
                : "market.transactionActivity"
            ),
          ].join(" ")
        )
        return terms.every((term) => text.includes(term))
      })
      .sort((a, b) =>
        order === "newest"
          ? Date.parse(b.updated_at) - Date.parse(a.updated_at)
          : Date.parse(a.updated_at) - Date.parse(b.updated_at)
      )
  }, [items, query, order, t])
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize))
  const currentPage = Math.min(page, pageCount)
  const visible = filtered.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  )
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium" })
  return (
    <section
      aria-label={t("market.myTransactions.title")}
      className="relative flex min-h-0 flex-1 flex-col bg-background"
    >
      <div className="grid shrink-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b px-3 py-2 sm:px-5 lg:grid-cols-[minmax(0,1fr)_minmax(12rem,24rem)_minmax(0,1fr)]">
        <div className="col-span-2 row-start-1 flex min-w-0 items-center gap-2 lg:col-span-1 lg:col-start-1">
          <Button
            size="sm"
            variant="outline"
            render={<Link to="/" />}
            nativeButton={false}
          >
            <MapIcon aria-hidden="true" />
            {t("home.view.map")}
          </Button>
          <h1 className="text-base font-semibold">
            {t("market.myTransactions.title")}
          </h1>
        </div>
        <div className="relative col-span-2 row-start-3 min-w-0 lg:col-span-1 lg:col-start-2 lg:row-start-1">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="search"
            className="h-8 border-[var(--color-outline-variant)] bg-[var(--color-surface-container-lowest)] ps-8"
            aria-label={t("listingResults.refine")}
            placeholder={t("listingResults.refine")}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setPage(1)
            }}
          />
        </div>
        <div className="col-span-2 col-start-1 row-start-2 flex w-full flex-wrap items-center justify-between gap-2 lg:col-span-1 lg:col-start-3 lg:row-start-1">
          {items && (
            <span aria-live="polite" className="text-xs text-muted-foreground">
              {t(filtered.length === 1 ? "market.myTransactions.countOne" : "market.myTransactions.count", { count: filtered.length })}
            </span>
          )}
          <select
            aria-label={t("listingResults.order")}
            className="h-8 w-28 rounded-md border bg-background px-1 text-sm"
            value={order}
            onChange={(event) => {
              setOrder(event.target.value as "newest" | "oldest")
              setPage(1)
            }}
          >
            <option value="newest">{t("listingResults.newest")}</option>
            <option value="oldest">{t("listingResults.oldest")}</option>
          </select>
          <ToggleGroup
            variant="outline"
            size="sm"
            spacing={0}
            aria-label={t("listingResults.format")}
            value={[format]}
            onValueChange={(values) => {
              if (values[0] === "list" || values[0] === "cards")
                setFormat(values[0])
            }}
          >
            <ToggleGroupItem
              value="list"
              aria-label={t("listingResults.list")}
              title={t("listingResults.list")}
            >
              <List aria-hidden="true" />
            </ToggleGroupItem>
            <ToggleGroupItem
              value="cards"
              aria-label={t("listingResults.cards")}
              title={t("listingResults.cards")}
            >
              <Grid2X2 aria-hidden="true" />
            </ToggleGroupItem>
          </ToggleGroup>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 sm:p-5">
        {failed ? (
          <MemberPageNotice
            kind="error"
            action={
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setItems(null)
                  setFailed(false)
                  setRetry((n) => n + 1)
                }}
              >
                {t("market.myTransactions.retry")}
              </Button>
            }
          >
            {t("market.myTransactions.loadError")}
          </MemberPageNotice>
        ) : !items ? (
          <MemberPageNotice kind="loading">
            {t("market.loading")}
          </MemberPageNotice>
        ) : filtered.length === 0 ? (
          <MemberPageNotice kind="empty">
            {query.trim()
              ? t("market.myTransactions.noMatches")
              : t("market.myTransactions.empty")}
          </MemberPageNotice>
        ) : (
          <ul
            className={
              format === "cards"
                ? "grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
                : "divide-y"
            }
          >
            {visible.map((item, index) => (
              <li key={`${item.kind}-${item.id}`}>
                <TransactionCard
                  item={item}
                  date={date.format(new Date(item.updated_at))}
                  first={index === 0}
                  cards={format === "cards"}
                />
              </li>
            ))}
          </ul>
        )}
      </div>
      {items && filtered.length > 0 && (
        <div className="shrink-0 border-t px-3 py-2 sm:px-5">
          <ListingPagination
            page={currentPage}
            pageCount={pageCount}
            pageSize={pageSize}
            sizes={[10, 25, 50, 100, 200]}
            onPageChange={setPage}
            onSizeChange={(size) => {
              setPageSize(size)
              setPage(1)
            }}
          />
        </div>
      )}
    </section>
  )
}

function TransactionCard({
  item,
  date,
  first,
  cards,
}: {
  item: MemberTransactionSummary
  date: string
  first: boolean
  cards: boolean
}) {
  const { t } = useI18n()
  const roleKey =
    item.role === "seller"
      ? "soldTo"
      : item.role === "buyer"
        ? "boughtFrom"
        : item.role === "requester"
          ? "offeredBarterTo"
          : "receivedBarterFrom"
  const statusKey =
    item.kind === "barter"
      ? `market.barterStatus.${item.status}`
      : `market.transactionStatus.${item.status}`

  return (
    <article
      className={
        cards
          ? "h-full rounded-xl border bg-card p-4"
          : `px-2 py-4 ${first ? "pt-0" : ""}`
      }
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <h2 className="m-0 font-semibold break-words">{item.title}</h2>
          <Badge
            variant={item.status === "cancelled" ? "destructive" : "secondary"}
            className={
              item.status === "completed"
                ? "bg-green-100 text-green-900 dark:bg-green-950 dark:text-green-200"
                : undefined
            }
          >
            {t(statusKey)}
          </Badge>
        </div>
        <p className="mt-1 mb-0 text-sm text-muted-foreground">
          <span>
            {t(
              item.kind === "barter"
                ? "market.barterActivity"
                : "market.transactionActivity"
            )}
          </span>
          <span aria-hidden="true"> · </span>
          {t(`market.myTransactions.${roleKey}`, {
            participant: item.participant,
          })}
        </p>
        <div className="mt-2 flex items-center justify-between gap-4">
          <time className="text-muted-foreground" dateTime={item.updated_at}>
            {date}
          </time>
          <Button
            size="sm"
            variant="ghost"
            className="h-auto shrink-0 px-0 text-primary hover:bg-transparent hover:underline"
            render={<Link to={`/messages?contact=${item.participant_id}`} />}
            nativeButton={false}
          >
            {t("market.myTransactions.openConversation")}
          </Button>
        </div>
      </div>
    </article>
  )
}
