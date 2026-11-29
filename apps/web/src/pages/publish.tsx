import * as React from "react"
import { Link, Navigate, useLocation } from "react-router-dom"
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
import { SiteFooter } from "@/components/site-footer"
import { SiteHeader } from "@/components/site-header"
import { CATEGORIES } from "@/data/categories"
import { useCities } from "@/data/cities"
import { useI18n } from "@/i18n"
import {
  ApiError,
  publishListing,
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
const STEP_COUNT = 3

/** "all" is a filter, not something you can post in; "trueque" is a trading
 *  mode here, chosen in step two. */
const POSTABLE_CATEGORIES = CATEGORIES.filter(
  (category) => category.slug !== "all" && category.slug !== "trueque"
)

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

const EMPTY: ListingInput = {
  title: "",
  category: "",
  tags: [],
  mode: "pesos",
  price: "",
  description: "",
  availability: "today",
  pickup: "",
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
        ) : (
          <PublishForm author={session.user.name || session.user.username} />
        )}
      </main>
      <SiteFooter />
    </div>
  )
}

function PublishForm({ author }: { author: string }) {
  const { t, locale } = useI18n()
  const { cities, defaultCity } = useCities()

  const [step, setStep] = React.useState(0)
  const [draft, setDraft] = React.useState<ListingInput>(EMPTY)
  const [photos, setPhotos] = React.useState<DraftPhoto[]>([])
  const [submitting, setSubmitting] = React.useState(false)
  const [errorCode, setErrorCode] = React.useState<string | null>(null)
  const [published, setPublished] = React.useState<PublishedListing | null>(
    null
  )

  const set = <K extends keyof ListingInput>(key: K, value: ListingInput[K]) =>
    setDraft((current) => ({ ...current, [key]: value }))

  // The server's default city until someone picks another. Derived rather than
  // stored so the draft stays valid if the list arrives after first paint.
  const city = draft.city || defaultCity
  const category = POSTABLE_CATEGORIES.find(
    (entry) => entry.slug === draft.category
  )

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
  React.useEffect(
    () => () =>
      photosRef.current.forEach((photo) => URL.revokeObjectURL(photo.url)),
    []
  )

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
    draft.pickup.trim(),
  ]
    .filter(Boolean)
    .join(" · ")

  async function submit() {
    setSubmitting(true)
    setErrorCode(null)
    try {
      const listing = await publishListing(
        { ...draft, city },
        photos.map((photo) => photo.blob)
      )
      setPublished(listing)
    } catch (error) {
      setErrorCode(error instanceof ApiError ? error.detail : "generic")
    } finally {
      setSubmitting(false)
    }
  }

  function startOver() {
    photos.forEach((photo) => URL.revokeObjectURL(photo.url))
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
            {t("publish.done.title")}
          </h1>
          <p className="m-0 text-muted-foreground">{t("publish.done.body")}</p>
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
          <Button variant="outline" onClick={startOver}>
            {t("publish.done.another")}
          </Button>
          <Button render={<Link to="/" />}>{t("publish.done.home")}</Button>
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
      <header className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-4">
          <h1 className="m-0 font-heading text-[length:var(--typography-heading-large-size)] leading-[var(--typography-heading-large-line-height)] font-semibold">
            {t("publish.title")}
          </h1>
          <Button variant="ghost" render={<Link to="/" />}>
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
                      tags: [],
                    }))
                  }}
                >
                  {POSTABLE_CATEGORIES.map((entry) => (
                    <ToggleGroupItem
                      key={entry.slug}
                      value={entry.slug}
                      className={CHOICE_PRESSED}
                    >
                      <span aria-hidden="true">{entry.emoji}</span>
                      {t(entry.labelKey)}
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
                      if (next[0]) set("city", next[0])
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

              <Field>
                <FieldLabel htmlFor="publish-pickup">
                  {t("publish.where.pickup")}
                </FieldLabel>
                <Input
                  id="publish-pickup"
                  value={draft.pickup}
                  maxLength={120}
                  placeholder={t("publish.where.pickupHint")}
                  autoComplete="off"
                  onChange={(event) => set("pickup", event.target.value)}
                />
                <FieldDescription>
                  {t("publish.where.privacy")}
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
                  {submitting ? t("publish.submitting") : t("publish.submit")}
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
