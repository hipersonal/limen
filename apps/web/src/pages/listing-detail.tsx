import { useCallback, useEffect, useState } from "react"
import {
  Link,
  Navigate,
  useLocation,
  useNavigate,
  useParams,
} from "react-router-dom"
import { ArrowLeft, RefreshCw, X } from "lucide-react"

import { Badge } from "@workspace/ui/components/badge"
import { Separator } from "@workspace/ui/components/separator"
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "@workspace/ui/components/card"
import { Button } from "@workspace/ui/components/button"

import { ListingActions } from "@/components/listing-actions"
import { SiteFooter } from "@/components/site-footer"
import { SiteHeader } from "@/components/site-header"
import "@/components/listing-media.css"
import {
  fromPublishedListing,
  listingText,
  type ListingConfig,
} from "@/data/listings"
import { ApiError, getPublishedListing } from "@/lib/api"
import { useI18n } from "@/i18n"
import { useCategoryCatalog } from "@/data/use-category-catalog"
import { ListingCategoryBadges } from "@/components/categories/listing-category-badges"

export function ListingDetailPage({
  returnToCatalog = false,
}: {
  returnToCatalog?: boolean
}) {
  const { slug } = useParams()
  const { t } = useI18n()
  const navigate = useNavigate()
  const location = useLocation()
  const [result, setResult] = useState<{
    slug: string
    attempt: number
    listing?: ListingConfig
    error?: "unavailable" | "missing" | "session"
  } | null>(null)
  const [attempt, setAttempt] = useState(0)

  const returnToOrigin = useCallback(() => {
    const origin = (location.state as { listingOrigin?: unknown } | null)
      ?.listingOrigin
    if (origin) navigate(-1)
    else navigate("/")
  }, [location.state, navigate])

  useEffect(() => {
    if (!slug || !/^[1-9]\d*$/.test(slug)) return
    let current = true
    getPublishedListing(slug)
      .then((listing) => {
        if (current) setResult({ slug, attempt, listing: fromPublishedListing(listing) })
      })
      .catch((error: unknown) => {
        if (!current) return
        const kind = error instanceof ApiError
          ? error.status === 404
            ? "missing"
            : error.status === 401
              ? "session"
              : "unavailable"
          : "unavailable"
        setResult({ slug, attempt, error: kind })
      })
    return () => {
      current = false
    }
  }, [slug, attempt])

  if (slug && /^[1-9]\d*$/.test(slug)) {
    if (result?.slug !== slug || result.attempt !== attempt || result.error) {
      const error = result?.slug === slug && result.attempt === attempt ? result.error : undefined
      return (
        <>
          <SiteHeader />
          <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-4 p-6">
            <p className="m-0" role={error ? "alert" : "status"}>
              {error ? t(`webListing.${error}Error`) : t("webListing.loading")}
            </p>
            {error && (
              <div className="flex flex-wrap gap-2">
                {error !== "missing" && (
                  <Button type="button" onClick={() => setAttempt((value) => value + 1)}>
                    <RefreshCw aria-hidden="true" />
                    {t("webListing.retry")}
                  </Button>
                )}
                <Button type="button" variant="outline" onClick={returnToOrigin}>
                  <ArrowLeft aria-hidden="true" />
                  {t("webListing.backToResults")}
                </Button>
                {error === "session" && (
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => navigate("/admin/login", {
                      state: { from: { pathname: location.pathname } },
                    })}
                  >
                    {t("market.signIn")}
                  </Button>
                )}
              </div>
            )}
          </main>
          <SiteFooter />
        </>
      )
    }
    return result.listing ? (
      <ListingDetail
        listing={result.listing}
        returnToCatalog={returnToCatalog}
      />
    ) : (
      <Navigate to="/" replace />
    )
  }

  return <Navigate to="/" replace />
}

function ListingDetail({
  listing,
  returnToCatalog,
}: {
  listing: ListingConfig
  returnToCatalog: boolean
}) {
  const navigate = useNavigate()
  const location = useLocation()
  const hasOrigin = Boolean(
    (location.state as { listingOrigin?: unknown } | null)?.listingOrigin
  )
  const canReturn = returnToCatalog || hasOrigin
  const { t, locale } = useI18n()
  const categoryCatalog = useCategoryCatalog()
  const { title, author, body, price, meta } = listingText(listing, t, locale)
  const {
    slug,

    thumbClassName,
    image,
    tone,
  } = listing

  return (
    <div
      id="listing-detail-page"
      data-listing={slug}
      className="flex h-dvh flex-col overflow-hidden bg-background font-sans text-[length:var(--typography-body-medium-size)] leading-[var(--typography-body-medium-line-height)] tracking-[var(--typography-body-medium-tracking)] text-foreground antialiased"
    >
      {/* the listing's title is the page's subject, so the brand is not this page's h1. */}
      <SiteHeader pageOwnsHeading />

      <main
        id="listing-detail-main"
        className="mx-auto flex min-h-0 w-full max-w-5xl flex-1 flex-col p-3 sm:p-5"
      >
        <Card
          id="listing-detail-card"
          className="grid min-h-0 flex-1 grid-rows-[auto_minmax(0,1fr)] gap-0 overflow-hidden p-0 md:max-h-[34rem] md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] md:grid-rows-1"
        >
          <div
            id="listing-detail-media"
            className={`${thumbClassName} h-[min(26dvh,12rem)] w-full rounded-none md:h-full md:min-h-0`}
          >
            {image ? <img src={image} alt={title} /> : null}
          </div>
          <div className="flex min-h-0 flex-col">
            <CardHeader
              id="listing-detail-header"
              className="gap-1.5 p-3 sm:p-4"
            >
              <div className="flex items-center justify-between gap-3">
                <Badge
                  id="listing-detail-exchange-badge"
                  variant={tone}
                  dot
                  className="self-start"
                >
                  {t(`exchange.${tone}`)}
                </Badge>
                <Button
                  id="listing-detail-close"
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t(
                    canReturn ? "webListing.closeDetail" : "listing.close"
                  )}
                  title={t(
                    canReturn ? "webListing.closeDetail" : "listing.close"
                  )}
                  onClick={() => {
                    if (canReturn) navigate(-1)
                    else navigate("/")
                  }}
                >
                  <X aria-hidden="true" />
                </Button>
              </div>
              <h1
                id="listing-detail-title"
                className="m-0 font-heading text-xl leading-tight font-bold sm:text-2xl"
              >
                {title}
              </h1>
              <p
                id="listing-detail-author"
                className="m-0 text-xs leading-tight font-semibold text-primary"
              >
                {listing.published ? (
                  <Link
                    id="listing-detail-author-link"
                    to={`/vendors/${listing.published.author_id}`}
                    className="text-inherit no-underline hover:underline focus-visible:underline"
                  >
                    {t("listing.postedBy", { name: author })}
                  </Link>
                ) : (
                  t("listing.postedBy", { name: author })
                )}
              </p>
              <ListingCategoryBadges
                slugs={listing.published?.categories ?? [listing.category]}
                catalog={categoryCatalog.categories}
                className="mt-2"
              />
            </CardHeader>

            <Separator id="listing-detail-separator" />

            <CardContent
              id="listing-detail-body-scroll"
              className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4"
            >
              <p
                id="listing-detail-body"
                className="m-0 text-[length:var(--typography-body-large-size)] leading-[var(--typography-body-large-line-height)] text-foreground"
              >
                {body}
              </p>

              <div
                id="listing-detail-pricing-row"
                className="mt-5 flex items-end justify-between gap-4"
              >
                <div id="listing-detail-pricing" className="flex flex-col">
                  <p
                    id="listing-detail-price"
                    className="m-0 font-heading text-[length:var(--typography-heading-large-size)] leading-[var(--typography-heading-large-line-height)] font-semibold"
                  >
                    {price}
                  </p>
                  <p
                    id="listing-detail-meta"
                    className="m-0 text-[length:var(--typography-label-medium-size)] leading-[var(--typography-label-medium-line-height)] text-muted-foreground"
                  >
                    {meta}
                  </p>
                </div>
              </div>
            </CardContent>
            <CardFooter
              id="listing-detail-actions"
              className="shrink-0 flex-wrap items-center gap-2 border-t !p-3"
            >
              {listing.published && (
                <ListingActions
                  key={listing.published.id}
                  listing={listing.published}
                />
              )}
            </CardFooter>
          </div>
        </Card>
      </main>

      <SiteFooter />
    </div>
  )
}
