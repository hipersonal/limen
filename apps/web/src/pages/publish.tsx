import * as React from "react"
import { Link, Navigate, useLocation, useParams } from "react-router-dom"
import { ArrowLeft, ArrowRight, Check, CircleCheck } from "lucide-react"

import { Alert, AlertDescription } from "@workspace/ui/components/alert"
import { Button } from "@workspace/ui/components/button"
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@workspace/ui/components/field"
import { Input } from "@workspace/ui/components/input"
import { Progress, ProgressLabel } from "@workspace/ui/components/progress"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { Textarea } from "@workspace/ui/components/textarea"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@workspace/ui/components/toggle-group"
import { cn } from "@workspace/ui/lib/utils"

import { CHOICE_PRESSED } from "@/components/publish/choice"
import { ListingPreviewCard } from "@/components/listing-preview-card"
import {
  MAX_PHOTOS,
  PhotoPicker,
  type DraftPhoto,
} from "@/components/publish/photo-picker"
import { ListingLocationField } from "@/components/listing-location-field"
import { SiteFooter } from "@/components/site-footer"
import { SiteHeader } from "@/components/site-header"
import { useCities } from "@/data/cities"
import type { Category } from "@/data/categories"
import { useCategoryCatalog } from "@/data/use-category-catalog"
import { useI18n } from "@/i18n"
import {
  ApiError,
  publishListing,
  getOwnedListing,
  editListing,
  type ListingAvailability,
  type ListingInput,
  type ListingMode,
  type PublishedListing,
} from "@/lib/api"
import { useSession } from "@/lib/use-session"

/** Mirror the limits the server enforces (apps/api/listings/rules.py). */
const TITLE_MAX = 60
const DESCRIPTION_MAX = 400
const TAGS_MAX = 8
const CATEGORIES_MAX = 10
const STEP_COUNT = 3

const MODES: {
  value: ListingMode
  labelKey: string
  hintKey: string
}[] = [
  {
    value: "pesos",
    labelKey: "publish.how.modePesos",
    hintKey: "publish.how.modePesosHint",
  },
  {
    value: "trueque",
    labelKey: "publish.how.modeTrueque",
    hintKey: "publish.how.modeTruequeHint",
  },
  {
    value: "both",
    labelKey: "publish.how.modeBoth",
    hintKey: "publish.how.modeBothHint",
  },
]

const AVAILABILITIES: { value: ListingAvailability; labelKey: string }[] = [
  { value: "now", labelKey: "publish.where.now" },
  { value: "today", labelKey: "publish.where.today" },
  { value: "week", labelKey: "publish.where.week" },
]

function releaseDraftPhoto(photo: DraftPhoto) {
  if ("blob" in photo) URL.revokeObjectURL(photo.url)
}

const EMPTY: ListingInput = {
  title: "",
  kind: "goods",
  fulfillment_mode: "one_time",
  category: "",
  categories: [],
  tags: [],
  mode: "pesos",
  price: "",
  description: "",
  availability: "today",
  pickup: "",
  service_details: "",
  city: "",
}

const acceptsPesos = (mode: ListingMode) => mode !== "trueque"

/** Whether a step has enough to move on, so the primary action is disabled
 *  rather than letting someone reach a dead end at submit. */
function canLeave(step: number, draft: ListingInput): boolean {
  if (step === 0) return draft.title.trim() !== "" && draft.category !== ""
  if (step === 1) return !acceptsPesos(draft.mode) || draft.price.trim() !== ""
  return true
}

export function PublishPage() {
  const session = useSession()
  const { slug } = useParams()
  const location = useLocation()

  if (session.status === "anonymous") {
    // Signing in is the admin surface's flow; it returns here afterwards.
    return <Navigate to="/admin/login" replace state={{ from: location }} />
  }

  return (
    <div
      id="publish-page"
      className="flex min-h-svh flex-col bg-background font-sans text-[length:var(--typography-body-medium-size)] leading-[var(--typography-body-medium-line-height)] tracking-[var(--typography-body-medium-tracking)] text-foreground antialiased"
    >
      <SiteHeader pageOwnsHeading />
      <main
        id="publish-main"
        className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 p-6"
      >
        {session.status === "loading" ? (
          <div className="flex flex-col gap-4" aria-busy="true">
            <Skeleton className="h-10 w-64" />
            <Skeleton className="h-64 w-full" />
          </div>
        ) : slug ? (
          <EditFormLoader key={slug} slug={slug} />
        ) : (
          <PublishForm author={session.user.name || session.user.username} />
        )}
      </main>
      <SiteFooter />
    </div>
  )
}

function EditFormLoader({ slug }: { slug: string }) {
  const { t } = useI18n()
  const [listing, setListing] = React.useState<PublishedListing | null>(null)
  const [error, setError] = React.useState<string | null>(null)

  React.useEffect(() => {
    if (!/^[1-9]\d*$/.test(slug)) return
    let current = true
    getOwnedListing(slug).then(
      (item) => {
        if (current) setListing(item)
      },
      (reason: unknown) => {
        if (current)
          setError(
            reason instanceof ApiError && reason.status === 404
              ? "webListing.editMissing"
              : "market.error"
          )
      }
    )
    return () => {
      current = false
    }
  }, [slug])

  if (!listing) {
    return (
      <p role="status">
        {t(
          error ??
            (/^[1-9]\d*$/.test(slug)
              ? "webListing.loading"
              : "webListing.editMissing")
        )}
      </p>
    )
  }
  return <PublishForm author={listing.author} existing={listing} />
}

function PublishForm({
  author,
  existing,
}: {
  author: string
  existing?: PublishedListing
}) {
  const { t, locale } = useI18n()
  const categoryCatalog = useCategoryCatalog()
  const { cities, defaultCity, tileUrl, source: citiesSource } = useCities()

  const [step, setStep] = React.useState(0)
  const [draft, setDraft] = React.useState<ListingInput>(() =>
    existing
      ? {
          title: existing.title,
          kind: existing.kind,
          fulfillment_mode: existing.fulfillment_mode,
          category: existing.category,
          categories: existing.categories?.length
            ? existing.categories
            : [existing.category],
          tags: existing.tags,
          mode: existing.mode,
          price: existing.price ?? "",
          description: existing.description,
          availability: existing.availability,
          pickup: existing.pickup,
          service_details: existing.service_details,
          city: existing.city,
          point:
            existing.lng !== null && existing.lat !== null
              ? { lng: existing.lng, lat: existing.lat }
              : null,
        }
      : EMPTY
  )
  const [photos, setPhotos] = React.useState<DraftPhoto[]>(
    () =>
      existing?.images.map(({ id, url }) => ({
        id: `saved-${id}`,
        imageId: id,
        url,
      })) ?? []
  )
  const [submitting, setSubmitting] = React.useState(false)
  const [errorCode, setErrorCode] = React.useState<string | null>(null)
  const [published, setPublished] = React.useState<PublishedListing | null>(
    null
  )

  const set = <K extends keyof ListingInput>(key: K, value: ListingInput[K]) =>
    setDraft((current) => ({ ...current, [key]: value }))

  // The server's default city until someone picks another. Derived rather than
  // stored so the draft stays valid if the list arrives after first paint.
  const city =
    citiesSource !== "server" || cities.some(({ id }) => id === draft.city)
      ? draft.city || defaultCity
      : defaultCity
  const point = draft.city && draft.city !== city ? null : (draft.point ?? null)
  const formCategories = React.useMemo<Category[]>(() => {
    if (!existing) return categoryCatalog.postable
    const savedSlugs = existing.categories?.length
      ? existing.categories
      : [existing.category]
    const unavailable = savedSlugs.filter(
      (slug) => !categoryCatalog.postable.some((entry) => entry.slug === slug)
    )
    return [
      ...categoryCatalog.postable,
      ...unavailable.map((slug) => ({
        slug,
        nameEs: slug,
        nameEn: slug,
        emoji: "📦",
        href: `/c/${slug}`,
      })),
    ]
  }, [existing, categoryCatalog.postable])
  const category = formCategories.find((entry) => entry.slug === draft.category)

  // A new step starts at the top, not wherever the last one was scrolled to.
  React.useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [step])

  // Revoke the object URLs when the page goes; photos revoke their own on
  // removal.
  const photosRef = React.useRef(photos)
  React.useEffect(() => {
    photosRef.current = photos
  }, [photos])
  React.useEffect(() => () => photosRef.current.forEach(releaseDraftPhoto), [])

  function formatPrice(mode: ListingMode, raw: string | null): string | null {
    if (!acceptsPesos(mode) || raw === null) return null
    const value = Number(raw.replace(/,/g, ""))
    if (!raw.trim() || !Number.isFinite(value)) return null
    return new Intl.NumberFormat(locale, { style: "decimal" }).format(value)
  }

  /** The server's code as copy, or the generic line for a code we have none for. */
  function errorMessage(code: string): string {
    const key = `publish.error.${code}`
    const text = t(key)
    return text === key ? t("publish.error.generic") : text
  }

  const place = [
    cities.find((entry) => entry.id === city)?.name,
    (draft.kind === "services" ? draft.service_details : draft.pickup).trim(),
  ]
    .filter(Boolean)
    .join(" · ")

  async function submit() {
    setSubmitting(true)
    setErrorCode(null)
    try {
      const files: Blob[] = []
      const order = photos.map((photo) => {
        if ("imageId" in photo) return photo.imageId
        return -files.push(photo.blob)
      })
      const input = { ...draft, city, point }
      const listing = existing
        ? await editListing(existing.id, input, files, order)
        : await publishListing(input, files)
      setPublished(listing)
    } catch (error) {
      setErrorCode(error instanceof ApiError ? error.detail : "generic")
    } finally {
      setSubmitting(false)
    }
  }

  function startOver() {
    photos.forEach(releaseDraftPhoto)
    setPhotos([])
    setDraft(EMPTY)
    setStep(0)
    setPublished(null)
  }

  if (published) {
    return (
      <section
        id="publish-done"
        className="mx-auto flex w-full max-w-md flex-col gap-6"
      >
        <div className="flex flex-col items-center gap-3 text-center">
          <CircleCheck className="size-10 text-primary" aria-hidden="true" />
          <h1 className="m-0 font-heading text-[length:var(--typography-heading-large-size)] leading-[var(--typography-heading-large-line-height)] font-semibold">
            {t(existing ? "webListing.editSaved" : "publish.done.title")}
          </h1>
          {!existing && (
            <p className="m-0 text-muted-foreground">
              {t("publish.done.body")}
            </p>
          )}
        </div>
        <ListingPreviewCard
          title={published.title}
          description={published.description}
          mode={published.mode}
          price={formatPrice(published.mode, published.price)}
          imageUrl={published.images[0]?.url ?? null}
          author={published.author}
          place={place}
        />
        <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
          {existing ? (
            <>
              {published.is_published && (
                <Button render={<Link to={`/listings/${published.id}`} />}>
                  {t("listing.view")}
                </Button>
              )}
              <Button variant="outline" render={<Link to="/my-listings" />}>
                {t("market.myListings")}
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" onClick={startOver}>
                {t("publish.done.another")}
              </Button>
              <Button render={<Link to="/" />}>{t("publish.done.home")}</Button>
            </>
          )}
        </div>
      </section>
    )
  }

  const isLast = step === STEP_COUNT - 1
  const titles = [
    ["publish.what.title", "publish.what.subtitle"],
    ["publish.how.title", "publish.how.subtitle"],
    ["publish.where.title", "publish.where.subtitle"],
  ] as const

  return (
    <>
      {categoryCatalog.failed && (
        <Alert variant="destructive">
          <AlertDescription>{t("market.error")}</AlertDescription>
        </Alert>
      )}
      <header className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-4">
          <h1 className="m-0 font-heading text-[length:var(--typography-heading-large-size)] leading-[var(--typography-heading-large-line-height)] font-semibold">
            {t(existing ? "webListing.editTitle" : "publish.title")}
          </h1>
          <Button
            variant="ghost"
            render={<Link to={existing ? "/my-listings" : "/"} />}
          >
            {t("publish.close")}
          </Button>
        </div>
        <Progress
          value={((step + 1) / STEP_COUNT) * 100}
          aria-label={t("publish.stepsLabel")}
          className="gap-2"
        >
          <ProgressLabel
            aria-live="polite"
            className="text-[length:var(--typography-label-medium-size)] leading-[var(--typography-label-medium-line-height)] font-semibold text-muted-foreground"
          >
            {t("publish.step", { current: step + 1, total: STEP_COUNT })}
          </ProgressLabel>
        </Progress>
      </header>

      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <form
          id="publish-form"
          className="flex flex-col gap-6"
          onSubmit={(event) => {
            event.preventDefault()
            if (!canLeave(step, draft)) return
            if (isLast) void submit()
            else setStep(step + 1)
          }}
        >
          <div className="flex flex-col gap-1">
            <h2 className="m-0 font-heading text-[length:var(--typography-heading-medium-size)] leading-[var(--typography-heading-medium-line-height)] font-semibold">
              {t(titles[step][0])}
            </h2>
            <p className="m-0 text-muted-foreground">{t(titles[step][1])}</p>
          </div>

          {step === 0 && (
            <FieldGroup>
              <FieldSet>
                <FieldLegend variant="label">
                  {t("publish.what.kind")}
                </FieldLegend>
                <ToggleGroup
                  id="publish-kind"
                  variant="outline"
                  value={[draft.kind]}
                  onValueChange={(next) => {
                    if (next[0] === "goods" || next[0] === "services") {
                      setDraft((current) => ({
                        ...current,
                        kind: next[0] as "goods" | "services",
                        fulfillment_mode:
                          next[0] === "services" ? "ongoing" : "one_time",
                      }))
                    }
                  }}
                >
                  <ToggleGroupItem value="goods" className={CHOICE_PRESSED}>
                    {t("publish.what.goods")}
                  </ToggleGroupItem>
                  <ToggleGroupItem value="services" className={CHOICE_PRESSED}>
                    {t("publish.what.services")}
                  </ToggleGroupItem>
                </ToggleGroup>
              </FieldSet>

              <FieldSet>
                <FieldLegend variant="label">
                  {t("publish.what.fulfillment")}
                </FieldLegend>
                <FieldDescription>
                  {t("publish.what.fulfillmentHint")}
                </FieldDescription>
                <ToggleGroup
                  id="publish-fulfillment-mode"
                  variant="outline"
                  value={[draft.fulfillment_mode]}
                  onValueChange={(next) => {
                    if (next[0] === "one_time" || next[0] === "ongoing") {
                      set("fulfillment_mode", next[0])
                    }
                  }}
                >
                  <ToggleGroupItem value="one_time" className={CHOICE_PRESSED}>
                    {t("publish.what.oneTime")}
                  </ToggleGroupItem>
                  <ToggleGroupItem value="ongoing" className={CHOICE_PRESSED}>
                    {t("publish.what.ongoing")}
                  </ToggleGroupItem>
                </ToggleGroup>
              </FieldSet>

              <Field>
                <FieldLabel>{t("publish.what.photos")}</FieldLabel>
                <FieldDescription>
                  {t("publish.what.photosHint", { max: MAX_PHOTOS })}
                </FieldDescription>
                <PhotoPicker photos={photos} onChange={setPhotos} />
              </Field>

              <Field>
                <div className="flex items-baseline justify-between gap-3">
                  <FieldLabel htmlFor="publish-title">
                    {t("publish.what.titleLabel")}
                  </FieldLabel>
                  <span className="text-[length:var(--typography-label-small-size)] text-muted-foreground tabular-nums">
                    {t("publish.what.titleCount", {
                      count: draft.title.length,
                      max: TITLE_MAX,
                    })}
                  </span>
                </div>
                <Input
                  id="publish-title"
                  value={draft.title}
                  maxLength={TITLE_MAX}
                  placeholder={t("publish.what.titleHint")}
                  autoComplete="off"
                  onChange={(event) => set("title", event.target.value)}
                />
              </Field>

              <FieldSet>
                <FieldLegend variant="label">
                  {t("publish.what.category")}
                </FieldLegend>
                <FieldDescription>
                  {t("publish.what.categoryHint")}
                </FieldDescription>
                <ToggleGroup
                  id="publish-category"
                  variant="outline"
                  className="flex-wrap"
                  value={draft.category ? [draft.category] : []}
                  onValueChange={(next) => {
                    // A new category brings its own tags; the old ones go.
                    setDraft((current) => ({
                      ...current,
                      category: next[0] ?? "",
                      categories: [
                        ...new Set([next[0] ?? "", ...current.categories]),
                      ].filter(Boolean),
                      tags: [],
                    }))
                  }}
                >
                  {formCategories.map((entry) => (
                    <ToggleGroupItem
                      key={entry.slug}
                      value={entry.slug}
                      className={CHOICE_PRESSED}
                    >
                      <span aria-hidden="true">{entry.emoji}</span>
                      {locale.toLowerCase().startsWith("es")
                        ? (entry.nameEs ?? entry.labelKey ?? entry.slug)
                        : (entry.nameEn ??
                          entry.nameEs ??
                          entry.labelKey ??
                          entry.slug)}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
              </FieldSet>

              <FieldSet>
                <FieldLegend variant="label">
                  {t("publish.what.alsoCategories")}
                </FieldLegend>
                <FieldDescription>
                  {t("publish.what.alsoCategoriesHint", {
                    max: CATEGORIES_MAX,
                  })}
                </FieldDescription>
                <ToggleGroup
                  id="publish-also-categories"
                  multiple
                  variant="outline"
                  className="flex-wrap"
                  value={draft.categories.filter(
                    (slug) => slug !== draft.category
                  )}
                  onValueChange={(next) =>
                    set(
                      "categories",
                      [
                        ...new Set([
                          draft.category,
                          ...next.slice(0, CATEGORIES_MAX - 1),
                        ]),
                      ].filter(Boolean)
                    )
                  }
                >
                  {formCategories
                    .filter((entry) => entry.slug !== draft.category)
                    .map((entry) => (
                      <ToggleGroupItem
                        key={entry.slug}
                        value={entry.slug}
                        className={CHOICE_PRESSED}
                      >
                        <span aria-hidden="true">{entry.emoji}</span>
                        {locale.toLowerCase().startsWith("es")
                          ? (entry.nameEs ?? entry.labelKey ?? entry.slug)
                          : (entry.nameEn ??
                            entry.nameEs ??
                            entry.labelKey ??
                            entry.slug)}
                      </ToggleGroupItem>
                    ))}
                </ToggleGroup>
              </FieldSet>

              {category?.tags && category.tags.length > 0 && (
                <FieldSet>
                  <FieldLegend variant="label">
                    {t("publish.what.tags")}
                  </FieldLegend>
                  <FieldDescription>
                    {t("publish.what.tagsHint", { max: TAGS_MAX })}
                  </FieldDescription>
                  <ToggleGroup
                    id="publish-tags"
                    multiple
                    variant="outline"
                    size="sm"
                    className="flex-wrap"
                    value={draft.tags}
                    onValueChange={(next) =>
                      set("tags", next.slice(0, TAGS_MAX))
                    }
                  >
                    {category.tags.map((tag) => (
                      <ToggleGroupItem
                        key={tag.slug}
                        value={tag.slug}
                        className={CHOICE_PRESSED}
                      >
                        {tag.label}
                      </ToggleGroupItem>
                    ))}
                  </ToggleGroup>
                </FieldSet>
              )}
            </FieldGroup>
          )}

          {step === 1 && (
            <FieldGroup>
              <FieldSet>
                <FieldLegend className="sr-only">
                  {t("publish.how.title")}
                </FieldLegend>
                <ToggleGroup
                  id="publish-mode"
                  variant="outline"
                  className="grid w-full grid-cols-3"
                  value={[draft.mode]}
                  onValueChange={(next) => {
                    if (next[0]) set("mode", next[0] as ListingMode)
                  }}
                >
                  {MODES.map((mode) => (
                    <ToggleGroupItem
                      key={mode.value}
                      value={mode.value}
                      className={cn(
                        "h-auto flex-col items-start gap-0.5 px-4 py-3 text-start",
                        CHOICE_PRESSED
                      )}
                    >
                      <span className="font-semibold">{t(mode.labelKey)}</span>
                      <span className="text-[length:var(--typography-label-small-size)] font-normal text-muted-foreground">
                        {t(mode.hintKey)}
                      </span>
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
              </FieldSet>

              {acceptsPesos(draft.mode) && (
                <Field>
                  <FieldLabel htmlFor="publish-price">
                    {t("publish.how.price")}
                  </FieldLabel>
                  <Input
                    id="publish-price"
                    inputMode="decimal"
                    value={draft.price}
                    placeholder={t("publish.how.priceHint")}
                    autoComplete="off"
                    onChange={(event) =>
                      set("price", event.target.value.replace(/[^\d.,]/g, ""))
                    }
                  />
                  <FieldDescription>
                    {t("publish.how.perUnit")}
                  </FieldDescription>
                </Field>
              )}

              <Field>
                <div className="flex items-baseline justify-between gap-3">
                  <FieldLabel htmlFor="publish-description">
                    {t("publish.how.description")}
                  </FieldLabel>
                  <span className="text-[length:var(--typography-label-small-size)] text-muted-foreground tabular-nums">
                    {t("publish.how.descriptionCount", {
                      count: draft.description.length,
                      max: DESCRIPTION_MAX,
                    })}
                  </span>
                </div>
                <Textarea
                  id="publish-description"
                  rows={4}
                  value={draft.description}
                  maxLength={DESCRIPTION_MAX}
                  placeholder={t("publish.how.descriptionHint")}
                  onChange={(event) => set("description", event.target.value)}
                />
              </Field>
            </FieldGroup>
          )}

          {step === 2 && (
            <FieldGroup>
              {cities.length > 1 && (
                <FieldSet>
                  <FieldLegend variant="label">
                    {t("publish.where.city")}
                  </FieldLegend>
                  <ToggleGroup
                    id="publish-city"
                    variant="outline"
                    className="flex-wrap"
                    value={[city]}
                    onValueChange={(next) => {
                      if (next[0])
                        setDraft((current) => ({
                          ...current,
                          city: next[0],
                          point: null,
                        }))
                    }}
                  >
                    {cities.map((entry) => (
                      <ToggleGroupItem
                        key={entry.id}
                        value={entry.id}
                        className={CHOICE_PRESSED}
                      >
                        {entry.name}
                      </ToggleGroupItem>
                    ))}
                  </ToggleGroup>
                </FieldSet>
              )}

              <FieldSet>
                <FieldLegend variant="label">
                  {t("publish.where.availability")}
                </FieldLegend>
                <ToggleGroup
                  id="publish-availability"
                  variant="outline"
                  value={[draft.availability]}
                  onValueChange={(next) => {
                    if (next[0]) {
                      set("availability", next[0] as ListingAvailability)
                    }
                  }}
                >
                  {AVAILABILITIES.map((entry) => (
                    <ToggleGroupItem
                      key={entry.value}
                      value={entry.value}
                      className={CHOICE_PRESSED}
                    >
                      {t(entry.labelKey)}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
              </FieldSet>

              <ListingLocationField
                city={cities.find((entry) => entry.id === city)}
                tileUrl={tileUrl}
                point={point}
                onChange={(point) =>
                  setDraft((current) => ({ ...current, city, point }))
                }
              />

              <Field>
                <FieldLabel
                  htmlFor={
                    draft.kind === "services"
                      ? "publish-service-details"
                      : "publish-pickup"
                  }
                >
                  {t(
                    draft.kind === "services"
                      ? "publish.where.serviceDetails"
                      : "publish.where.pickup"
                  )}
                </FieldLabel>
                <Input
                  id={
                    draft.kind === "services"
                      ? "publish-service-details"
                      : "publish-pickup"
                  }
                  value={
                    draft.kind === "services"
                      ? draft.service_details
                      : draft.pickup
                  }
                  maxLength={draft.kind === "services" ? 240 : 120}
                  placeholder={t(
                    draft.kind === "services"
                      ? "publish.where.serviceDetailsHint"
                      : "publish.where.pickupHint"
                  )}
                  autoComplete="off"
                  onChange={(event) =>
                    set(
                      draft.kind === "services" ? "service_details" : "pickup",
                      event.target.value
                    )
                  }
                />
                <FieldDescription>
                  {t(
                    draft.kind === "services"
                      ? "publish.where.servicePrivacy"
                      : "publish.where.privacy"
                  )}
                </FieldDescription>
              </Field>
            </FieldGroup>
          )}

          {errorCode && (
            <Alert id="publish-error" variant="destructive">
              <AlertDescription>{errorMessage(errorCode)}</AlertDescription>
            </Alert>
          )}

          <div className="flex items-center justify-between gap-3">
            <Button
              type="button"
              variant="ghost"
              className={cn(step === 0 && "invisible")}
              onClick={() => setStep(step - 1)}
            >
              <ArrowLeft aria-hidden="true" />
              {t("publish.back")}
            </Button>
            <Button
              id="publish-next"
              type="submit"
              disabled={!canLeave(step, draft) || submitting}
            >
              {isLast ? (
                <>
                  <Check aria-hidden="true" />
                  {submitting
                    ? t("publish.submitting")
                    : t(existing ? "webListing.editSave" : "publish.submit")}
                </>
              ) : (
                <>
                  {t("publish.next")}
                  <ArrowRight aria-hidden="true" />
                </>
              )}
            </Button>
          </div>
        </form>

        <aside
          id="publish-preview"
          aria-label={t("publish.where.preview")}
          className="flex flex-col gap-3 lg:sticky lg:top-6"
        >
          <p className="m-0 text-[length:var(--typography-label-medium-size)] leading-[var(--typography-label-medium-line-height)] font-semibold text-muted-foreground">
            {t("publish.where.preview")}
          </p>
          <ListingPreviewCard
            title={draft.title.trim()}
            description={draft.description.trim()}
            mode={draft.mode}
            price={formatPrice(draft.mode, draft.price)}
            imageUrl={photos[0]?.url ?? null}
            author={author}
            place={step === 2 ? place : ""}
          />
        </aside>
      </div>
    </>
  )
}
