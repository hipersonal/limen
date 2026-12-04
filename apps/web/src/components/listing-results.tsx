import { useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { Grid2X2, Images, List, Map as MapIcon, RefreshCw, Search } from "lucide-react"
import { ListingDetailLink } from "@/components/listing-detail-link"
import { ListingCategoryBadges } from "@/components/categories/listing-category-badges"

import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@workspace/ui/components/toggle-group"
import { ListingPagination } from "@/components/listing-pagination"
import { useListingPagination } from "@/hooks/use-listing-pagination"
import { ListingCard } from "@/components/listing-card"
import { MemberPageNotice, MemberPageTitle } from "@/components/member-page"
import {
  fromPublishedListing,
  listingText,
  type ListingConfig,
} from "@/data/listings"
import {
  searchFavoriteListingPage,
  searchPublishedListingPage,
  type FavoriteSearchParams,
  type ListingKind,
  type ListingSearchParams,
  type ListingSearchSort,
} from "@/lib/api"
import { useI18n } from "@/i18n"
import { useCategoryCatalog } from "@/data/use-category-catalog"
import { categoryLabel } from "@/data/categories"
import type { Category } from "@/data/categories"

export function ListingResultRow({
  listing,
  categoryCatalog,
}: {
  listing: ListingConfig
  categoryCatalog: Category[]
}) {
  const { t, locale } = useI18n()
  const { title, price } = listingText(listing, t, locale)

  return (
    <ListingDetailLink
      to={`/listings/${listing.slug}`}
      className="flex items-center gap-2 py-1.5 text-primary no-underline hover:underline"
    >
      {listing.image ? (
        <img
          src={listing.image}
          alt=""
          loading="lazy"
          className="size-8 shrink-0 rounded-xs object-cover"
        />
      ) : (
        <Images
          aria-hidden="true"
          className="size-8 shrink-0 text-muted-foreground"
        />
      )}
      <span className="min-w-0">
        <span className="block truncate font-semibold" title={title}>
          {title}
        </span>
        <span className="block text-xs text-muted-foreground">
          {price}
          {listing.published?.mode === "both" && ` · ${t("exchange.trueque")}`}
        </span>
        <ListingCategoryBadges
          slugs={listing.published?.categories ?? [listing.category]}
          catalog={categoryCatalog}
          className="mt-1"
        />
      </span>
    </ListingDetailLink>
  )
}

function FullListingResultRow({
  listing,
  categoryCatalog,
}: {
  listing: ListingConfig
  categoryCatalog: Category[]
}) {
  const { t, locale } = useI18n()
  const { title, body, price } = listingText(listing, t, locale)

  return (
    <ListingDetailLink
      to={`/listings/${listing.slug}`}
      className="grid grid-cols-[auto_minmax(0,1fr)_5.5rem] items-center gap-2 rounded-md px-2 py-3 hover:bg-muted/60 sm:grid-cols-[auto_minmax(0,1fr)_9rem] sm:gap-4 sm:px-4"
    >
      <span className="grid size-12 place-items-center overflow-hidden rounded-md bg-muted sm:size-16">
        {listing.image ? (
          <img
            src={listing.image}
            alt=""
            loading="lazy"
            className="size-full object-cover"
          />
        ) : (
          <Images aria-hidden="true" className="size-5 text-muted-foreground" />
        )}
      </span>
      <span className="min-w-0">
        <span className="flex flex-wrap items-center gap-2 font-semibold break-words">
          {title}
          {listing.published?.kind === "services" && (
            <span className="rounded-sm bg-secondary px-1.5 py-0.5 text-xs font-medium text-secondary-foreground">
              {t("listingResults.kindServices")}
            </span>
          )}
        </span>
        <ListingCategoryBadges
          slugs={listing.published?.categories ?? [listing.category]}
          catalog={categoryCatalog}
          className="mt-1"
        />
        {body && (
          <span className="mt-1 line-clamp-2 text-sm break-words text-muted-foreground">
            {body}
          </span>
        )}
      </span>
      <span className="text-end text-sm font-semibold [overflow-wrap:anywhere] tabular-nums sm:text-base">
        {price}
        {listing.published?.mode === "both" && (
          <span className="block text-xs font-normal text-muted-foreground">
            {t("exchange.trueque")}
          </span>
        )}
      </span>
    </ListingDetailLink>
  )
}

const formats = [
  { value: "photos", icon: Images },
  { value: "list", icon: List },
  { value: "cards", icon: Grid2X2 },
] as const

const orders = ["newest", "oldest", "cheapest", "priciest"] as const
type Format = (typeof formats)[number]["value"]
type Order = (typeof orders)[number] | "nearest"

function normalizeSearch(text: string) {
  return text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").trim()
}

export function ListingResults({
  listings,
  onBack,
  scopedToArea = false,
  title,
  emptyMessage,
  distanceBySlug,
  search,
  favoriteSearch = false,
  itemActions,
  headerAction,
  ownerListingsLayout = false,
}: {
  listings: ListingConfig[]
  onBack?: () => void
  scopedToArea?: boolean
  title?: string
  emptyMessage?: string
  distanceBySlug?: ReadonlyMap<string, number>
  search?: ListingSearchParams
  favoriteSearch?: boolean
  itemActions?: (listing: ListingConfig) => ReactNode
  headerAction?: ReactNode
  ownerListingsLayout?: boolean
}) {
  const { t, locale } = useI18n()
  const categoryCatalog = useCategoryCatalog()
  const [format, setFormat] = useState<Format>("list")
  const [order, setOrder] = useState<Order>(
    distanceBySlug ? "nearest" : "newest"
  )
  const [query, setQuery] = useState("")
  const [serverPage, setServerPage] = useState(1)
  const [serverPageSize, setServerPageSize] = useState(10)
  const [serverRetry, setServerRetry] = useState(0)
  const [kindFilter, setKindFilter] = useState<ListingKind | "all">("all")
  const [serverResult, setServerResult] = useState<{
    key: string
    items: ListingConfig[]
    total: number
    failed: boolean
  } | null>(null)
  const sorted = useMemo(
    () =>
      [...listings].sort((a, b) => {
        if (order === "nearest") {
          return (
            (distanceBySlug?.get(a.slug) ?? Number.MAX_VALUE) -
            (distanceBySlug?.get(b.slug) ?? Number.MAX_VALUE)
          )
        }
        if (order === "newest" || order === "oldest") {
          const dateA = Date.parse(a.published?.created_at ?? "") || 0
          const dateB = Date.parse(b.published?.created_at ?? "") || 0
          return order === "newest" ? dateB - dateA : dateA - dateB
        }
        const priceA = a.published?.price
        const priceB = b.published?.price
        if (priceA == null) return priceB == null ? 0 : 1
        if (priceB == null) return -1
        return order === "cheapest"
          ? Number(priceA) - Number(priceB)
          : Number(priceB) - Number(priceA)
      }),
    [listings, order, distanceBySlug]
  )

  const results = useMemo(() => {
    const terms = normalizeSearch(query).split(/\s+/).filter(Boolean)
    if (!terms.length) return sorted
    return sorted.filter((listing) => {
      const { title, body } = listingText(listing, t, locale)
      const fields = normalizeSearch(
        [
          title,
          body,
          ...(listing.published?.categories ?? [listing.category]).map(
            (slug) => {
              const category = categoryCatalog.categories.find(
                (entry) => entry.slug === slug
              )
              return category
                ? categoryLabel(category, locale, t)
                : t(`category.${slug}`)
            }
          ),
          ...(listing.published?.tags ?? []),
        ].join(" ")
      )
      return terms.every((term) => fields.includes(term))
    })
  }, [sorted, query, t, locale, categoryCatalog.categories])
  const pagination = useListingPagination(results, 10)
  const scrollBody = useRef<HTMLDivElement>(null)

  const serverSort: ListingSearchSort =
    order === "nearest"
      ? "nearest"
      : order === "cheapest"
        ? "price_asc"
        : order === "priciest"
          ? "price_desc"
          : order
  const serverParams = useMemo(() => {
    if (search) {
      return {
        mode: "search" as const,
        params: {
          ...search,
          ...(kindFilter === "all" ? {} : { kind: kindFilter }),
          query: [search.query, query].filter(Boolean).join(" "),
          sort: serverSort,
          limit: serverPageSize,
          offset: (serverPage - 1) * serverPageSize,
        } satisfies ListingSearchParams,
      }
    }
    if (favoriteSearch) {
      return {
        mode: "favorites" as const,
        params: {
          query,
          sort: serverSort === "nearest" ? "newest" : serverSort,
          limit: serverPageSize,
          offset: (serverPage - 1) * serverPageSize,
        } satisfies FavoriteSearchParams,
      }
    }
    return null
  }, [
    search,
    favoriteSearch,
    query,
    kindFilter,
    serverSort,
    serverPage,
    serverPageSize,
  ])
  const serverKey = serverParams
    ? `${JSON.stringify(serverParams)}:${serverRetry}`
    : ""

  useEffect(() => {
    if (!serverParams) return
    let current = true
    const request =
      serverParams.mode === "search"
        ? searchPublishedListingPage(serverParams.params)
        : searchFavoriteListingPage(serverParams.params)
    request.then(
      (page) => {
        if (current)
          setServerResult({
            key: serverKey,
            items: page.items.map(fromPublishedListing),
            total: page.total,
            failed: false,
          })
      },
      () => {
        if (current)
          setServerResult({ key: serverKey, items: [], total: 0, failed: true })
      }
    )
    return () => {
      current = false
    }
  }, [serverParams, serverKey])

  const isServerPaginated = Boolean(serverParams)
  const serverCurrent = isServerPaginated
    ? serverResult?.key === serverKey
    : false
  const serverLoading = Boolean(isServerPaginated && !serverCurrent)
  const serverFailed = Boolean(serverCurrent && serverResult?.failed)
  const visibleResults = isServerPaginated
    ? serverCurrent && serverResult && !serverResult.failed
      ? serverResult.items
      : []
    : pagination.items
  const visibleTotal = isServerPaginated
    ? serverCurrent && serverResult && !serverResult.failed
      ? serverResult.total
      : 0
    : results.length
  const visiblePageCount = Math.max(
    1,
    Math.ceil(
      visibleTotal / (isServerPaginated ? serverPageSize : pagination.pageSize)
    )
  )
  const visiblePage = isServerPaginated
    ? Math.min(serverPage, visiblePageCount)
    : pagination.page

  function goToPage(page: number) {
    if (isServerPaginated) setServerPage(page)
    else pagination.setPage(page)
    if (scrollBody.current) scrollBody.current.scrollTop = 0
  }

  function changePageSize(size: number) {
    if (isServerPaginated) {
      setServerPageSize(size)
      setServerPage(1)
    } else {
      pagination.changeSize(size)
    }
    if (scrollBody.current) scrollBody.current.scrollTop = 0
  }

  return (
    <section
      aria-label={title ?? t("listingResults.title")}
      className="absolute inset-0 z-20 flex min-h-0 flex-col bg-background"
    >
      <div className="grid shrink-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b px-3 py-2 sm:px-5 lg:grid-cols-[minmax(0,1fr)_minmax(12rem,24rem)_minmax(0,1fr)]">
        <div className={`flex min-w-0 flex-wrap items-center gap-2 ${ownerListingsLayout ? "col-span-2 row-start-1 flex-nowrap justify-between lg:col-span-1 lg:col-start-1" : ""}`}>
          {onBack && !ownerListingsLayout && (
            <Button size="sm" variant="outline" onClick={onBack}>
              <MapIcon aria-hidden="true" />
              {t("home.view.map")}
            </Button>
          )}
          {title ? (
            favoriteSearch ? (
              <MemberPageTitle className="text-xl sm:text-2xl">{title}</MemberPageTitle>
            ) : (
              <h1 className="text-sm font-semibold">{title}</h1>
            )
          ) : (
            <h2 className="text-sm font-semibold">
              {t("listingResults.title")}
            </h2>
          )}
          {headerAction}
          {!ownerListingsLayout && !serverLoading && !serverFailed && (
            <span aria-live="polite" className="text-sm text-muted-foreground">
              {t(
                scopedToArea ? "webListing.areaListings" : "listingResults.count",
                {
                  count: isServerPaginated ? visibleTotal : results.length,
                }
              )}
            </span>
          )}
        </div>
        <div className={`relative col-span-2 row-start-2 min-w-0 lg:col-span-1 lg:col-start-2 lg:row-start-1 ${ownerListingsLayout ? "row-start-3 lg:row-start-1" : ""}`}>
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
              if (isServerPaginated) setServerPage(1)
              else goToPage(1)
            }}
          />
        </div>
        <div className={ownerListingsLayout ? "col-span-2 col-start-1 row-start-2 ms-0 flex w-full flex-wrap items-center justify-between gap-2 lg:col-span-1 lg:col-start-3 lg:row-start-1 lg:ms-auto" : "col-start-2 row-start-1 ms-auto flex flex-wrap items-center justify-end gap-2 lg:col-start-3"}>
          {ownerListingsLayout && (
            <div className="flex min-w-0 shrink-0 items-center gap-1 text-xs text-muted-foreground">
              {onBack && (
                <Button size="sm" variant="ghost" className="size-8 shrink-0 p-0 text-foreground" onClick={onBack} aria-label={t("home.view.map")} title={t("home.view.map")}>
                  <MapIcon aria-hidden="true" />
                </Button>
              )}
              {!serverLoading && !serverFailed && (
                <span aria-live="polite" aria-label={t("listingResults.count", { count: isServerPaginated ? visibleTotal : results.length })} className="whitespace-nowrap">
                  <span className="sm:hidden">{isServerPaginated ? visibleTotal : results.length}</span>
                  <span className="hidden sm:inline">{t("listingResults.count", { count: isServerPaginated ? visibleTotal : results.length })}</span>
                </span>
              )}
            </div>
          )}
          {search && (
            <select
              aria-label={t("listingResults.kind")}
              className="h-8 rounded-md border bg-background px-2 text-sm"
              value={kindFilter}
              onChange={(event) => {
                setKindFilter(event.target.value as ListingKind | "all")
                setServerPage(1)
              }}
            >
              <option value="all">{t("listingResults.kindAll")}</option>
              <option value="goods">{t("listingResults.kindGoods")}</option>
              <option value="services">
                {t("listingResults.kindServices")}
              </option>
            </select>
          )}
          <select
            aria-label={t("listingResults.order")}
            className={`h-8 rounded-md border bg-background text-sm ${ownerListingsLayout ? "w-28 px-1" : "px-2"}`}
            value={order}
            onChange={(event) => {
              setOrder(event.target.value as Order)
              if (isServerPaginated) setServerPage(1)
              else goToPage(1)
            }}
          >
            {(distanceBySlug ? ["nearest", ...orders] : orders).map((value) => (
              <option key={value} value={value}>
                {t(`listingResults.${value}`)}
              </option>
            ))}
          </select>
          <ToggleGroup
            variant="outline"
            size="sm"
            spacing={0}
            aria-label={t("listingResults.format")}
            value={[format]}
            onValueChange={(values) => {
              const selected = formats.find(({ value }) => value === values[0])
              if (selected) {
                setFormat(selected.value)
                if (scrollBody.current) scrollBody.current.scrollTop = 0
              }
            }}
          >
            {formats.map(({ value, icon: Icon }) => (
              <ToggleGroupItem
                key={value}
                value={value}
                aria-label={t(`listingResults.${value}`)}
                title={t(`listingResults.${value}`)}
              >
                <Icon aria-hidden="true" />
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>
      </div>
      <div
        ref={scrollBody}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 sm:p-5"
      >
        {serverLoading ? (
          <MemberPageNotice kind="loading">{t("market.loading")}</MemberPageNotice>
        ) : serverFailed ? (
          <MemberPageNotice
            kind="error"
            action={
              <Button
                size="sm"
                variant="outline"
                onClick={() => setServerRetry((value) => value + 1)}
              >
                <RefreshCw aria-hidden="true" />
                {t("webListing.retry")}
              </Button>
            }
          >
            {t("market.error")}
          </MemberPageNotice>
        ) : !visibleTotal ? (
          <MemberPageNotice kind="empty">
            {(!query.trim() && !listings.length && emptyMessage) || t("listingResults.empty")}
          </MemberPageNotice>
        ) : format === "list" ? (
          <ul className="w-full divide-y">
            {visibleResults.map((listing) => (
              <li key={listing.slug}>
                <FullListingResultRow
                  listing={listing}
                  categoryCatalog={categoryCatalog.categories}
                />
                {itemActions?.(listing)}
              </li>
            ))}
          </ul>
        ) : (
          <ul
            className={
              format === "photos"
                ? "grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-7"
                : "grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
            }
          >
            {visibleResults.map((listing) => {
              if (format === "cards") {
                return (
                  <li key={listing.slug}>
                    <ListingCard
                      listing={listing}
                      categoryCatalog={categoryCatalog.categories}
                    />
                    {itemActions?.(listing)}
                  </li>
                )
              }
              const { title } = listingText(listing, t, locale)
              return (
                <li key={listing.slug}>
                  <ListingDetailLink
                    to={`/listings/${listing.slug}`}
                    title={title}
                    aria-label={title}
                    className="grid aspect-square place-items-center overflow-hidden rounded-md bg-muted"
                  >
                    {listing.image ? (
                      <img
                        src={listing.image}
                        alt=""
                        loading="lazy"
                        className="size-full object-cover"
                      />
                    ) : (
                      <Images
                        aria-hidden="true"
                        className="text-muted-foreground"
                      />
                    )}
                  </ListingDetailLink>
                  {itemActions?.(listing)}
                </li>
              )
            })}
          </ul>
        )}
      </div>
      {visibleTotal > 0 && !serverLoading && !serverFailed && (
        <div className="shrink-0 border-t px-3 py-2 sm:px-5">
          <ListingPagination
            page={visiblePage}
            pageCount={visiblePageCount}
            pageSize={isServerPaginated ? serverPageSize : pagination.pageSize}
            sizes={[10, 25, 50, 100, 200]}
            onPageChange={goToPage}
            onSizeChange={changePageSize}
          />
        </div>
      )}
    </section>
  )
}
