import { useMemo, useRef, useState } from "react"
import { Grid2X2, Images, List, Map as MapIcon, Search } from "lucide-react"
import { ListingDetailLink } from "@/components/listing-detail-link"

import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@workspace/ui/components/toggle-group"
import { ListingPagination } from "@/components/listing-pagination"
import { useListingPagination } from "@/hooks/use-listing-pagination"
import { ListingCard } from "@/components/listing-card"
import { listingText, type ListingConfig } from "@/data/listings"
import { useI18n } from "@/i18n"

export function ListingResultRow({ listing }: { listing: ListingConfig }) {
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
      </span>
    </ListingDetailLink>
  )
}

function FullListingResultRow({ listing }: { listing: ListingConfig }) {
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
        <span className="block font-semibold break-words">{title}</span>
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
}: {
  listings: ListingConfig[]
  onBack?: () => void
  scopedToArea?: boolean
  title?: string
  emptyMessage?: string
  distanceBySlug?: ReadonlyMap<string, number>
}) {
  const { t, locale } = useI18n()
  const [format, setFormat] = useState<Format>("list")
  const [order, setOrder] = useState<Order>(
    distanceBySlug ? "nearest" : "newest"
  )
  const [query, setQuery] = useState("")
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
          t(`category.${listing.category}`),
          ...(listing.published?.tags ?? []),
        ].join(" ")
      )
      return terms.every((term) => fields.includes(term))
    })
  }, [sorted, query, t, locale])
  const pagination = useListingPagination(results, 10)
  const scrollBody = useRef<HTMLDivElement>(null)

  function goToPage(page: number) {
    pagination.setPage(page)
    if (scrollBody.current) scrollBody.current.scrollTop = 0
  }

  return (
    <section
      aria-label={title ?? t("listingResults.title")}
      className="absolute inset-0 z-20 flex min-h-0 flex-col bg-background"
    >
      <div className="grid shrink-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b px-3 py-2 sm:px-5 lg:grid-cols-[minmax(0,1fr)_minmax(12rem,24rem)_minmax(0,1fr)]">
        <div className="flex flex-wrap items-center gap-2">
          {onBack && (
            <Button size="sm" variant="outline" onClick={onBack}>
              <MapIcon aria-hidden="true" />
              {t("home.view.map")}
            </Button>
          )}
          {title ? (
            <h1 className="text-sm font-semibold">{title}</h1>
          ) : (
            <h2 className="text-sm font-semibold">
              {t("listingResults.title")}
            </h2>
          )}
          <span aria-live="polite" className="text-sm text-muted-foreground">
            {t(
              scopedToArea ? "webListing.areaListings" : "listingResults.count",
              {
                count: results.length,
              }
            )}
          </span>
        </div>
        <div className="relative col-span-2 row-start-2 min-w-0 lg:col-span-1 lg:col-start-2 lg:row-start-1">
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
              goToPage(1)
            }}
          />
        </div>
        <div className="col-start-2 row-start-1 ms-auto flex flex-wrap items-center justify-end gap-2 lg:col-start-3">
          <select
            aria-label={t("listingResults.order")}
            className="h-8 rounded-md border bg-background px-2 text-sm"
            value={order}
            onChange={(event) => {
              setOrder(event.target.value as Order)
              goToPage(1)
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
        {!results.length ? (
          <p role="status" className="text-sm text-muted-foreground">
            {(!listings.length && emptyMessage) || t("listingResults.empty")}
          </p>
        ) : format === "list" ? (
          <ul className="w-full divide-y">
            {pagination.items.map((listing) => (
              <li key={listing.slug}>
                <FullListingResultRow listing={listing} />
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
            {pagination.items.map((listing) => {
              if (format === "cards") {
                return (
                  <li key={listing.slug}>
                    <ListingCard listing={listing} />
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
                </li>
              )
            })}
          </ul>
        )}
      </div>
      {results.length > 0 && (
        <div className="shrink-0 border-t px-3 py-2 sm:px-5">
          <ListingPagination
            page={pagination.page}
            pageCount={pagination.pageCount}
            pageSize={pagination.pageSize}
            sizes={[10, 25, 50, 100, 200]}
            onPageChange={goToPage}
            onSizeChange={(size) => {
              pagination.changeSize(size)
              goToPage(1)
            }}
          />
        </div>
      )}
    </section>
  )
}
