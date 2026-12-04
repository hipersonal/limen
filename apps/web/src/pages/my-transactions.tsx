import { useCallback, useEffect, useState } from "react"
import { Link, Navigate, useLocation } from "react-router-dom"

import { Badge } from "@workspace/ui/components/badge"
import { Button } from "@workspace/ui/components/button"

import {
  MemberPageContent,
  MemberPageDescription,
  MemberPageFrame,
  MemberPageNotice,
  MemberPageTitle,
} from "@/components/member-page"
import { useI18n } from "@/i18n"
import { useAdminAuth } from "@/lib/admin-auth"
import { getMyTransactionPage, type MemberTransactionSummary } from "@/lib/api"

const PAGE_SIZE = 20

export default function MyTransactionsPage() {
  const { t } = useI18n()
  const { state } = useAdminAuth()
  const location = useLocation()

  if (state.status === "anonymous") {
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  return (
    <MemberPageFrame>
      <MemberPageContent
        width="wide"
        className="gap-3 py-3 md:justify-center md:py-6"
      >
        <section className="mx-auto w-full max-w-4xl">
          <header className="mb-5 space-y-1">
            <MemberPageTitle>
              {t("market.myTransactions.title")}
            </MemberPageTitle>
            <MemberPageDescription>
              {t("market.myTransactions.description")}
            </MemberPageDescription>
          </header>
          {state.status === "authenticated" ? (
            <TransactionHistory key={state.user.id} />
          ) : (
            <MemberPageNotice kind="loading">
              {t("market.loading")}
            </MemberPageNotice>
          )}
        </section>
      </MemberPageContent>
    </MemberPageFrame>
  )
}

function TransactionHistory() {
  const { t, locale } = useI18n()
  const [items, setItems] = useState<MemberTransactionSummary[] | null>(null)
  const [nextOffset, setNextOffset] = useState<number | null>(0)
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)

  const load = useCallback(async (offset: number) => {
    setLoading(true)
    setFailed(false)
    try {
      const page = await getMyTransactionPage(offset, PAGE_SIZE)
      setItems((current) =>
        offset === 0 ? page.items : [...(current ?? []), ...page.items]
      )
      setNextOffset(page.next_offset)
    } catch {
      setFailed(true)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let current = true
    getMyTransactionPage(0, PAGE_SIZE)
      .then(
        (page) => {
          if (!current) return
          setItems(page.items)
          setNextOffset(page.next_offset)
        },
        () => {
          if (current) setFailed(true)
        }
      )
      .finally(() => {
        if (current) setLoading(false)
      })
    return () => {
      current = false
    }
  }, [])

  if (items === null && loading) {
    return (
      <MemberPageNotice kind="loading">{t("market.loading")}</MemberPageNotice>
    )
  }

  if (items === null && failed) {
    return (
      <MemberPageNotice
        kind="error"
        action={
          <Button variant="outline" onClick={() => void load(0)}>
            {t("market.myTransactions.retry")}
          </Button>
        }
      >
        {t("market.myTransactions.loadError")}
      </MemberPageNotice>
    )
  }

  if (!items) return null

  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium" })

  return (
    <section
      aria-label={t("market.myTransactions.title")}
      className="space-y-3"
    >
      {failed && (
        <MemberPageNotice
          kind="error"
          action={
            <Button
              variant="outline"
              disabled={loading || nextOffset === null}
              onClick={() => nextOffset !== null && void load(nextOffset)}
            >
              {t("market.myTransactions.retry")}
            </Button>
          }
        >
          {t("market.myTransactions.moreError")}
        </MemberPageNotice>
      )}

      {items.length === 0 && !loading ? (
        <MemberPageNotice kind="empty">
          {t("market.myTransactions.empty")}
        </MemberPageNotice>
      ) : (
        <ul className="divide-y">
          {items.map((item, index) => (
            <li key={`${item.kind}-${item.id}`}>
              <TransactionCard
                item={item}
                date={date.format(new Date(item.updated_at))}
                first={index === 0}
              />
            </li>
          ))}
        </ul>
      )}

      {loading && items.length > 0 && (
        <MemberPageNotice kind="loading">
          {t("market.loading")}
        </MemberPageNotice>
      )}

      {nextOffset !== null && !loading && !failed && (
        <Button variant="outline" onClick={() => void load(nextOffset)}>
          {t("home.loadMore")}
        </Button>
      )}
    </section>
  )
}

function TransactionCard({
  item,
  date,
  first,
}: {
  item: MemberTransactionSummary
  date: string
  first: boolean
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
    <article className={`py-4 ${first ? "pt-0" : ""}`}>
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
