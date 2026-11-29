import * as React from "react"
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  MapPinned,
  RotateCcw,
  Search,
  Star,
  Trash2,
  Upload,
} from "lucide-react"

import { Alert, AlertDescription } from "@workspace/ui/components/alert"
import { Badge } from "@workspace/ui/components/badge"
import { Button } from "@workspace/ui/components/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@workspace/ui/components/empty"
import {
  Field,
  FieldDescription,
  FieldLabel,
} from "@workspace/ui/components/field"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@workspace/ui/components/input-group"
import {
  Progress,
  ProgressLabel,
  ProgressValue,
} from "@workspace/ui/components/progress"
import { Skeleton } from "@workspace/ui/components/skeleton"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@workspace/ui/components/toggle-group"
import { cn } from "@workspace/ui/lib/utils"

import { LocalityMap, type LocalityArea } from "@/components/admin/locality-map"
import { boundsAround } from "@/data/cities"
import {
  AREA_PRESETS_KM,
  DOWNLOAD_ERRORS,
  DOWNLOAD_POLL_MS,
  extractCorners,
  MANUAL_FILES,
  OSM_EXTRACT_URL,
  PLANETILER_COMMANDS,
  slugify,
  TILES_UPLOAD_ACCEPT,
  UPLOAD_ERRORS,
} from "@/data/locality"
import {
  api,
  ApiError,
  type GeocodeResult,
  type Locality,
  type ServerCity,
  type TileDownload,
} from "@/lib/api"
import { formatCount, formatDegrees, formatMegabytes } from "@/lib/format"
import { countTiles, zoomFor, type Box } from "@/lib/tiles"
import { useI18n } from "@/i18n"

const CARD_TITLE =
  "font-heading text-[length:var(--typography-heading-medium-size)] font-semibold"
const OVERLINE =
  "text-[length:var(--type-size-xs)] font-semibold tracking-[var(--type-tracking-wider)] text-muted-foreground uppercase"
const MONO = "font-[family-name:var(--type-family-code)]"
const ACTIVE_BAR =
  "relative before:absolute before:inset-y-1 before:start-0 before:w-0.5 before:rounded-full before:bg-primary"

const OFM_TERMS_URL = "https://openfreemap.org/tos/"

type Mode = "automatic" | "manual"

function boxOf(
  city: Pick<ServerCity, "center_lng" | "center_lat" | "bounds_km">
): Box {
  return boundsAround([city.center_lng, city.center_lat], city.bounds_km)
}

function unionBox(boxes: Box[]): Box | null {
  if (boxes.length === 0) return null
  return [
    [
      Math.min(...boxes.map((b) => b[0][0])),
      Math.min(...boxes.map((b) => b[0][1])),
    ],
    [
      Math.max(...boxes.map((b) => b[1][0])),
      Math.max(...boxes.map((b) => b[1][1])),
    ],
  ]
}

function nearestPreset(km: number): number {
  return AREA_PRESETS_KM.reduce((best, preset) =>
    Math.abs(preset - km) < Math.abs(best - km) ? preset : best
  )
}

function hostOf(url: string): string {
  try {
    return new URL(url).host
  } catch {
    return url
  }
}

function errorKey(
  error: unknown,
  known: readonly string[],
  namespace: string
): string {
  if (error instanceof ApiError && known.includes(error.detail)) {
    return `${namespace}.${error.detail}`
  }
  return `${namespace}.generic`
}

function sameCatalog(
  a: { cities: ServerCity[]; default_city: string },
  b: { cities: ServerCity[]; default_city: string }
): boolean {
  return JSON.stringify(a) === JSON.stringify(b)
}

// ---- small pieces ------------------------------------------------------------

function useCopy() {
  const [copied, setCopied] = React.useState<string | null>(null)
  const copy = React.useCallback(async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(id)
      setTimeout(
        () => setCopied((current) => (current === id ? null : current)),
        2000
      )
    } catch {
      // Clipboard unavailable (permissions): the text stays selectable.
    }
  }, [])
  return { copied, copy }
}

function Readout({
  id,
  label,
  value,
}: {
  id: string
  label: string
  value: string
}) {
  return (
    <div id={id} className="flex min-w-0 flex-col gap-1">
      <span className={OVERLINE}>{label}</span>
      <span className={cn(MONO, "truncate text-[length:var(--type-size-sm)]")}>
        {value}
      </span>
    </div>
  )
}

function CommandBlock({
  id,
  label,
  command,
  copied,
  onCopy,
}: {
  id: string
  label: string
  command: string
  copied: boolean
  onCopy: () => void
}) {
  const { t } = useI18n()
  return (
    <div id={id} className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className={OVERLINE}>{label}</span>
        <Button
          id={`${id}-copy`}
          variant="ghost"
          size="xs"
          onClick={onCopy}
          aria-label={`${t("admin.locality.copy")}: ${label}`}
        >
          {copied ? <Check /> : <Copy />}
          {t(copied ? "admin.locality.copied" : "admin.locality.copy")}
        </Button>
      </div>
      <pre
        className={cn(
          MONO,
          "m-0 overflow-x-auto rounded-lg border bg-muted p-3 text-[length:var(--type-size-xs)] leading-relaxed"
        )}
      >
        {command}
      </pre>
    </div>
  )
}

function Step({
  id,
  index,
  title,
  children,
}: {
  id: string
  index: number
  title: string
  children: React.ReactNode
}) {
  return (
    <li id={id} className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
      <span
        aria-hidden="true"
        className={cn(
          MONO,
          "flex size-7 items-center justify-center rounded-full border text-[length:var(--type-size-xs)] font-semibold text-primary"
        )}
      >
        {index}
      </span>
      <h3 className="m-0 self-center text-[length:var(--typography-body-medium-size)] font-semibold">
        {title}
      </h3>
      <div className="col-start-2 flex min-w-0 flex-col gap-3">{children}</div>
    </li>
  )
}

// ---- page ----------------------------------------------------------------------

/**
 * /admin/locality: the cities this server covers and the map tiles it
 * serves. Cities are found by name (OpenStreetMap search, run on submit),
 * and their areas are what both the map and a tile download cover. Tiles are
 * either downloaded here from OpenFreeMap within its offline-download terms,
 * or generated with Planetiler and uploaded. Server side:
 * apps/api/server/locality_api.py.
 */
export function AdminLocalityPage() {
  const { t, locale } = useI18n()
  const [locality, setLocality] = React.useState<Locality | null>(null)
  const [cities, setCities] = React.useState<ServerCity[]>([])
  const [defaultCity, setDefaultCity] = React.useState("")
  const [selected, setSelected] = React.useState<string | null>(null)
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<"loadError" | "saveError" | null>(
    null
  )

  const [query, setQuery] = React.useState("")
  const [results, setResults] = React.useState<GeocodeResult[] | null>(null)
  const [searching, setSearching] = React.useState(false)
  const [searchError, setSearchError] = React.useState<string | null>(null)
  const [candidate, setCandidate] = React.useState<GeocodeResult | null>(null)

  const [mode, setMode] = React.useState<Mode>("automatic")
  const [download, setDownload] = React.useState<TileDownload | null>(null)
  const [downloadError, setDownloadError] = React.useState<string | null>(null)
  const [uploading, setUploading] = React.useState(false)
  const [uploadError, setUploadError] = React.useState<string | null>(null)
  const [removeError, setRemoveError] = React.useState(false)
  const uploadRef = React.useRef<HTMLInputElement>(null)
  const { copied, copy } = useCopy()

  const apply = React.useCallback((next: Locality) => {
    setLocality(next)
    setCities(next.cities)
    setDefaultCity(next.default_city)
    setDownload(next.download)
    setSelected((current) =>
      next.cities.some((city) => city.slug === current)
        ? current
        : (next.cities.find((city) => city.slug === next.default_city)?.slug ??
          next.cities[0]?.slug ??
          null)
    )
  }, [])

  /** Refresh the tiles and download state only; leaves unsaved city edits. */
  const refreshTiles = React.useCallback(async () => {
    const next = await api<Locality>("/locality")
    setLocality(next)
    setDownload(next.download)
  }, [])

  React.useEffect(() => {
    let cancelled = false
    api<Locality>("/locality")
      .then((next) => {
        if (!cancelled) apply(next)
      })
      .catch(() => {
        if (!cancelled) setError("loadError")
      })
    return () => {
      cancelled = true
    }
  }, [apply])

  // While a download runs, follow it; when it ends, pick up the new tiles.
  const running = download?.status === "running"
  React.useEffect(() => {
    if (!running) return
    const timer = setInterval(() => {
      api<TileDownload>("/locality/tiles/download")
        .then((job) => {
          setDownload(job)
          if (job.status !== "running") void refreshTiles()
        })
        .catch(() => {
          /* the next tick tries again */
        })
    }, DOWNLOAD_POLL_MS)
    return () => clearInterval(timer)
  }, [running, refreshTiles])

  const dirty =
    locality !== null &&
    !sameCatalog(
      { cities, default_city: defaultCity },
      { cities: locality.cities, default_city: locality.default_city }
    )
  const untouchedFile = locality?.source === "file" && !dirty

  const boxes = React.useMemo(() => cities.map(boxOf), [cities])
  const selectedCity = cities.find((city) => city.slug === selected) ?? null
  const estimate = locality ? countTiles(boxes, locality.limits.max_zoom) : 0
  const overBudget = locality !== null && estimate > locality.limits.max_tiles

  const areas = React.useMemo<LocalityArea[]>(() => {
    const list: LocalityArea[] = cities.map((city, index) => ({
      id: city.slug,
      box: boxes[index],
      selected: city.slug === selected,
    }))
    if (candidate)
      list.push({ id: "candidate", box: boxOf(candidate), candidate: true })
    return list
  }, [cities, boxes, selected, candidate])

  const focus = candidate
    ? boxOf(candidate)
    : selectedCity
      ? boxOf(selectedCity)
      : unionBox(boxes)

  // ---- cities ----

  function updateCity(slug: string, patch: Partial<ServerCity>) {
    setCities((current) =>
      current.map((city) => (city.slug === slug ? { ...city, ...patch } : city))
    )
  }

  function addResult(result: GeocodeResult) {
    const bounds = nearestPreset(result.bounds_km)
    const city: ServerCity = {
      slug: slugify(
        result.name,
        untouchedFile ? [] : cities.map((existing) => existing.slug)
      ),
      name: result.name,
      country_code: result.country_code,
      center_lng: result.center_lng,
      center_lat: result.center_lat,
      zoom: zoomFor(bounds, result.center_lat),
      bounds_km: bounds,
    }
    // The first city chosen here replaces the file's placeholder list rather
    // than sitting beside it.
    if (untouchedFile) {
      setCities([city])
      setDefaultCity(city.slug)
    } else {
      setCities((current) => [...current, city])
      if (!defaultCity) setDefaultCity(city.slug)
    }
    setSelected(city.slug)
    setCandidate(null)
    setResults(null)
    setQuery("")
  }

  function removeCity(slug: string) {
    const rest = cities.filter((city) => city.slug !== slug)
    setCities(rest)
    if (defaultCity === slug) setDefaultCity(rest[0]?.slug ?? "")
    if (selected === slug) setSelected(rest[0]?.slug ?? null)
  }

  async function search(event: React.FormEvent) {
    event.preventDefault()
    if (searching) return
    if (query.trim().length < 2) {
      setSearchError("admin.locality.searchError.invalid_query")
      return
    }
    setSearching(true)
    setSearchError(null)
    setCandidate(null)
    try {
      const params = new URLSearchParams({ q: query.trim(), lang: locale })
      const { results: found } = await api<{ results: GeocodeResult[] }>(
        `/locality/search?${params}`
      )
      setResults(found)
    } catch (err) {
      setResults(null)
      setSearchError(
        errorKey(
          err,
          ["geocoder_unreachable", "invalid_query"],
          "admin.locality.searchError"
        )
      )
    } finally {
      setSearching(false)
    }
  }

  async function save() {
    setBusy(true)
    setError(null)
    try {
      apply(
        await api<Locality>("/locality", {
          method: "PUT",
          body: { cities, default_city: defaultCity },
        })
      )
    } catch {
      setError("saveError")
    } finally {
      setBusy(false)
    }
  }

  function discard() {
    if (locality) apply(locality)
    setCandidate(null)
  }

  // ---- tiles ----

  async function startDownload() {
    setDownloadError(null)
    try {
      const job = await api<TileDownload>("/locality/tiles/download", {
        method: "POST",
      })
      setDownload(job)
      if (job.status !== "running") await refreshTiles()
    } catch (err) {
      setDownloadError(
        errorKey(err, DOWNLOAD_ERRORS, "admin.locality.downloadError")
      )
    }
  }

  async function uploadTiles(file: File) {
    if (!locality) return
    setUploadError(null)
    if (file.size > locality.limits.max_upload_bytes) {
      setUploadError("admin.locality.uploadError.too_large")
      return
    }
    setUploading(true)
    try {
      const body = new FormData()
      body.append("file", file)
      const next = await api<Locality>("/locality/tiles", {
        method: "POST",
        body,
      })
      setLocality(next)
      setDownload(next.download)
    } catch (err) {
      setUploadError(errorKey(err, UPLOAD_ERRORS, "admin.locality.uploadError"))
    } finally {
      setUploading(false)
    }
  }

  async function removeTiles() {
    setRemoveError(false)
    try {
      const next = await api<Locality>("/locality/tiles", { method: "DELETE" })
      setLocality(next)
      setDownload(next.download)
    } catch {
      setRemoveError(true)
    }
  }

  // ---- render ----

  const limits = locality?.limits
  const maxMb = limits ? Math.round(limits.max_bytes / (1024 * 1024)) : 0
  const uploadCap = limits
    ? `${formatCount(Math.round(limits.max_upload_bytes / (1024 * 1024)), locale)} MB`
    : ""
  const dateFormat = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  })
  const corners = extractCorners(
    unionBox(boxes) ?? [
      [0, 0],
      [0, 0],
    ]
  )
  const tiles = locality?.tiles ?? null
  const previewTileUrl = tiles
    ? tiles.tilejson_url
    : (locality?.remote_tile_url ?? "")

  return (
    <div id="admin-locality-page" className="flex flex-col gap-6">
      <div
        id="locality-header"
        className="flex flex-wrap items-end justify-between gap-4"
      >
        <div className="flex flex-col gap-1">
          <h1
            id="locality-page-title"
            className="m-0 font-heading text-[length:var(--typography-display-small-size)] leading-[var(--typography-display-small-line-height)] font-bold"
          >
            {t("admin.locality.title")}
          </h1>
          <p id="locality-subtitle" className="m-0 text-muted-foreground">
            {t("admin.locality.subtitle")}
          </p>
        </div>
        <div id="locality-actions" className="flex items-center gap-2">
          {locality && (
            <Badge
              id="locality-status-badge"
              variant={dirty ? "secondary" : "outline"}
            >
              {t(
                dirty
                  ? "admin.locality.statusUnsaved"
                  : "admin.locality.statusSaved"
              )}
            </Badge>
          )}
          <Button
            id="locality-discard-button"
            variant="outline"
            disabled={busy || !dirty}
            onClick={discard}
          >
            <RotateCcw />
            {t("admin.locality.discard")}
          </Button>
          <Button
            id="locality-save-button"
            disabled={busy || !dirty}
            onClick={() => void save()}
          >
            <Check />
            {t("admin.locality.save")}
          </Button>
        </div>
      </div>

      {error && (
        <Alert id="locality-error" variant="destructive">
          <AlertDescription>{t(`admin.locality.${error}`)}</AlertDescription>
        </Alert>
      )}

      {!locality ? (
        error === "loadError" ? null : (
          <div
            id="locality-loading"
            className="grid grid-cols-5 gap-6 max-xl:grid-cols-1"
          >
            <Skeleton className="col-span-3 h-[28rem] rounded-xl max-xl:col-span-1" />
            <Skeleton className="col-span-2 h-[28rem] rounded-xl max-xl:col-span-1" />
            <Skeleton className="col-span-5 h-64 rounded-xl max-xl:col-span-1" />
          </div>
        )
      ) : (
        <>
          <div className="grid grid-cols-5 gap-6 max-xl:grid-cols-1">
            {/* ---- the survey: what the map covers, and what that costs ---- */}
            <Card
              id="locality-area-card"
              className="col-span-3 max-xl:col-span-1"
            >
              <CardHeader id="locality-area-header">
                <CardTitle className={CARD_TITLE}>
                  {t("admin.locality.areaTitle")}
                </CardTitle>
                <CardDescription>
                  {t("admin.locality.areaHint")}
                </CardDescription>
              </CardHeader>
              <CardContent
                id="locality-area-content"
                className="flex flex-col gap-5"
              >
                <div
                  role="img"
                  aria-label={t("admin.locality.mapLabel")}
                  className="overflow-hidden rounded-lg border"
                >
                  <LocalityMap
                    id="locality-map"
                    areas={areas}
                    focus={focus}
                    tileUrl={previewTileUrl}
                    className="h-80 w-full max-md:h-64"
                  />
                </div>

                <div
                  id="locality-readouts"
                  className="grid grid-cols-[2fr_1fr_1fr] gap-4 border-b pb-4 max-sm:grid-cols-1"
                >
                  <Readout
                    id="locality-readout-center"
                    label={t("admin.locality.center")}
                    value={
                      selectedCity
                        ? `${formatDegrees(selectedCity.center_lat)}, ${formatDegrees(selectedCity.center_lng)}`
                        : "—"
                    }
                  />
                  <Readout
                    id="locality-readout-area"
                    label={t("admin.locality.area")}
                    value={
                      selectedCity
                        ? t("admin.locality.areaValue", {
                            km: selectedCity.bounds_km,
                          })
                        : "—"
                    }
                  />
                  <Readout
                    id="locality-readout-zoom"
                    label={t("admin.locality.zoom")}
                    value={selectedCity ? String(selectedCity.zoom) : "—"}
                  />
                </div>

                <Field id="locality-radius-field">
                  <FieldLabel>{t("admin.locality.radius")}</FieldLabel>
                  {selectedCity ? (
                    <ToggleGroup
                      id="locality-radius"
                      value={
                        (AREA_PRESETS_KM as readonly number[]).includes(
                          selectedCity.bounds_km
                        )
                          ? [String(selectedCity.bounds_km)]
                          : []
                      }
                      onValueChange={(value) => {
                        const km = Number(value[0])
                        if (!km) return
                        updateCity(selectedCity.slug, {
                          bounds_km: km,
                          zoom: zoomFor(km, selectedCity.center_lat),
                        })
                      }}
                      variant="outline"
                      spacing={0}
                      aria-label={t("admin.locality.radius")}
                      className="w-fit flex-wrap"
                    >
                      {AREA_PRESETS_KM.map((km) => (
                        <ToggleGroupItem
                          key={km}
                          id={`locality-radius-${km}`}
                          value={String(km)}
                          className={MONO}
                        >
                          {t("admin.locality.areaValue", { km })}
                        </ToggleGroupItem>
                      ))}
                    </ToggleGroup>
                  ) : (
                    <FieldDescription>
                      {t("admin.locality.noSelection")}
                    </FieldDescription>
                  )}
                </Field>

                <Progress
                  id="locality-budget"
                  value={Math.min(
                    100,
                    (estimate / (limits?.max_tiles || 1)) * 100
                  )}
                  className={cn(
                    "flex-wrap gap-x-3 gap-y-2",
                    overBudget &&
                      "**:data-[slot=progress-indicator]:bg-destructive"
                  )}
                >
                  <ProgressLabel>
                    {t("admin.locality.budgetLabel")}
                  </ProgressLabel>
                  <ProgressValue className={MONO}>
                    {() =>
                      t("admin.locality.budgetValue", {
                        count: formatCount(estimate, locale),
                        max: formatCount(limits?.max_tiles ?? 0, locale),
                      })
                    }
                  </ProgressValue>
                </Progress>
                <p
                  id="locality-budget-hint"
                  className={cn(
                    "m-0 -mt-3 text-[length:var(--typography-label-small-size)]",
                    overBudget ? "text-destructive" : "text-muted-foreground"
                  )}
                >
                  {overBudget
                    ? t("admin.locality.budgetOver")
                    : t("admin.locality.budgetHint", {
                        zoom: limits?.max_zoom,
                        max: formatCount(limits?.max_tiles ?? 0, locale),
                        mb: maxMb,
                      })}
                </p>
              </CardContent>
            </Card>

            {/* ---- the catalog ---- */}
            <Card
              id="locality-cities-card"
              className="col-span-2 max-xl:col-span-1"
            >
              <CardHeader id="locality-cities-header">
                <CardTitle className={CARD_TITLE}>
                  {t("admin.locality.citiesTitle")}
                </CardTitle>
                <CardDescription>
                  {t(
                    locality.source === "file"
                      ? "admin.locality.citiesHintFile"
                      : "admin.locality.citiesHintPanel"
                  )}
                </CardDescription>
              </CardHeader>
              <CardContent
                id="locality-cities-content"
                className="flex flex-col gap-5"
              >
                <form id="locality-search-form" onSubmit={search}>
                  <Field
                    id="locality-search-field"
                    data-invalid={searchError ? true : undefined}
                  >
                    <FieldLabel htmlFor="locality-search">
                      {t("admin.locality.searchLabel")}
                    </FieldLabel>
                    <InputGroup>
                      <InputGroupAddon>
                        <Search aria-hidden="true" />
                      </InputGroupAddon>
                      <InputGroupInput
                        id="locality-search"
                        type="search"
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                        placeholder={t("admin.locality.searchPlaceholder")}
                        aria-invalid={searchError ? true : undefined}
                        autoComplete="off"
                      />
                      <InputGroupAddon align="inline-end">
                        <InputGroupButton
                          id="locality-search-button"
                          type="submit"
                          variant="secondary"
                          disabled={searching}
                        >
                          {t(
                            searching
                              ? "admin.locality.searching"
                              : "admin.locality.search"
                          )}
                        </InputGroupButton>
                      </InputGroupAddon>
                    </InputGroup>
                    <FieldDescription id="locality-search-description">
                      {searchError
                        ? t(searchError)
                        : t("admin.locality.searchHint")}
                    </FieldDescription>
                  </Field>
                </form>

                {results && (
                  <ul
                    id="locality-results"
                    className="m-0 flex list-none flex-col gap-1 p-0"
                    onMouseLeave={() => setCandidate(null)}
                  >
                    {results.length === 0 && (
                      <li className="text-[length:var(--typography-label-small-size)] text-muted-foreground">
                        {t("admin.locality.noResults")}
                      </li>
                    )}
                    {results.map((result, index) => (
                      <li
                        key={`${result.label}-${index}`}
                        id={`locality-result-${index}`}
                        className={cn(
                          "flex items-center gap-3 rounded-lg px-2 py-1.5",
                          candidate === result && "bg-muted"
                        )}
                        onMouseEnter={() => setCandidate(result)}
                        onFocus={() => setCandidate(result)}
                      >
                        <div className="flex min-w-0 flex-1 flex-col">
                          <span className="truncate font-medium">
                            {result.name}
                          </span>
                          <span className="truncate text-[length:var(--type-size-xs)] text-muted-foreground">
                            {result.label}
                          </span>
                        </div>
                        <Button
                          id={`locality-result-${index}-add`}
                          variant={untouchedFile ? "default" : "outline"}
                          size="sm"
                          onClick={() => addResult(result)}
                        >
                          {t(
                            untouchedFile
                              ? "admin.locality.use"
                              : "admin.locality.add"
                          )}
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}

                {cities.length === 0 ? (
                  <Empty id="locality-cities-empty" className="border">
                    <EmptyHeader>
                      <EmptyMedia variant="icon">
                        <MapPinned />
                      </EmptyMedia>
                      <EmptyTitle>{t("admin.locality.noCities")}</EmptyTitle>
                      <EmptyDescription>
                        {t("admin.locality.noCitiesHint")}
                      </EmptyDescription>
                    </EmptyHeader>
                  </Empty>
                ) : (
                  <ul
                    id="locality-cities"
                    className="m-0 flex list-none flex-col gap-1 p-0"
                  >
                    {cities.map((city) => {
                      const isDefault = city.slug === defaultCity
                      const isSelected = city.slug === selected
                      return (
                        <li
                          key={city.slug}
                          id={`locality-city-${city.slug}`}
                          className={cn(
                            "flex items-center gap-2 rounded-lg ps-3 pe-1",
                            isSelected && ["bg-muted", ACTIVE_BAR]
                          )}
                        >
                          <button
                            type="button"
                            id={`locality-city-${city.slug}-select`}
                            aria-pressed={isSelected}
                            onClick={() => setSelected(city.slug)}
                            className="flex min-w-0 flex-1 flex-col items-start bg-transparent py-2 text-start outline-none focus-visible:underline"
                          >
                            <span className="flex max-w-full items-center gap-2">
                              <span className="truncate font-medium">
                                {city.name}
                              </span>
                              {city.country_code && (
                                <Badge variant="outline" className={MONO}>
                                  {city.country_code}
                                </Badge>
                              )}
                            </span>
                            <span
                              className={cn(
                                MONO,
                                "text-[length:var(--type-size-xs)] text-muted-foreground"
                              )}
                            >
                              {formatDegrees(city.center_lat)},{" "}
                              {formatDegrees(city.center_lng)} ·{" "}
                              {t("admin.locality.areaValue", {
                                km: city.bounds_km,
                              })}
                            </span>
                          </button>
                          {isDefault ? (
                            <Badge id={`locality-city-${city.slug}-default`}>
                              {t("admin.locality.default")}
                            </Badge>
                          ) : (
                            <Button
                              id={`locality-city-${city.slug}-make-default`}
                              variant="ghost"
                              size="xs"
                              onClick={() => setDefaultCity(city.slug)}
                            >
                              <Star />
                              {t("admin.locality.makeDefault")}
                            </Button>
                          )}
                          <Button
                            id={`locality-city-${city.slug}-remove`}
                            variant="ghost"
                            size="icon-sm"
                            className="text-destructive"
                            onClick={() => removeCity(city.slug)}
                            aria-label={t("admin.locality.remove", {
                              name: city.name,
                            })}
                            title={t("admin.locality.remove", {
                              name: city.name,
                            })}
                          >
                            <Trash2 />
                          </Button>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>

          {/* ---- tiles ---- */}
          <Card id="locality-tiles-card">
            <CardHeader id="locality-tiles-header">
              <CardTitle className={CARD_TITLE}>
                {t("admin.locality.tilesTitle")}
              </CardTitle>
              <CardDescription>{t("admin.locality.tilesHint")}</CardDescription>
            </CardHeader>
            <CardContent
              id="locality-tiles-content"
              className="flex flex-col gap-6"
            >
              <div
                id="locality-tiles-status"
                className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b pb-4"
              >
                <Badge variant={tiles ? "default" : "outline"}>
                  {t(
                    tiles
                      ? "admin.locality.sourceOwn"
                      : "admin.locality.sourceRemote"
                  )}
                </Badge>
                {tiles ? (
                  <>
                    <span
                      className={cn(MONO, "text-[length:var(--type-size-sm)]")}
                    >
                      {t("admin.locality.ownSummary", {
                        count: formatCount(tiles.tile_count, locale),
                        size: formatMegabytes(tiles.size_bytes, locale),
                        min: tiles.minzoom,
                        max: tiles.maxzoom,
                      })}
                    </span>
                    <span className="text-[length:var(--type-size-sm)] text-muted-foreground">
                      {t(
                        tiles.origin === "download"
                          ? "admin.locality.ownDownloaded"
                          : "admin.locality.ownProvided",
                        { date: dateFormat.format(new Date(tiles.updated_at)) }
                      )}
                    </span>
                    <Button
                      id="locality-remove-tiles-button"
                      variant="ghost"
                      size="sm"
                      className="ms-auto text-destructive"
                      disabled={running}
                      onClick={() => void removeTiles()}
                    >
                      <Trash2 />
                      {t("admin.locality.removeTiles")}
                    </Button>
                  </>
                ) : (
                  <span className="text-[length:var(--type-size-sm)] text-muted-foreground">
                    {t("admin.locality.remoteSummary", {
                      host: hostOf(locality.remote_tile_url),
                    })}
                  </span>
                )}
                {removeError && (
                  <span className="basis-full text-[length:var(--type-size-sm)] text-destructive">
                    {t("admin.locality.removeError")}
                  </span>
                )}
              </div>

              <ToggleGroup
                id="locality-mode"
                value={[mode]}
                onValueChange={(value) => {
                  const next = value[0] as Mode | undefined
                  if (next) setMode(next)
                }}
                variant="outline"
                spacing={0}
                aria-label={t("admin.locality.modeLabel")}
                className="w-fit"
              >
                <ToggleGroupItem id="locality-mode-automatic" value="automatic">
                  <Download />
                  {t("admin.locality.modeAutomatic")}
                </ToggleGroupItem>
                <ToggleGroupItem id="locality-mode-manual" value="manual">
                  <Upload />
                  {t("admin.locality.modeManual")}
                </ToggleGroupItem>
              </ToggleGroup>

              {mode === "automatic" ? (
                <div
                  id="locality-automatic"
                  className="flex max-w-3xl flex-col gap-4"
                >
                  <p className="m-0 text-muted-foreground">
                    {t("admin.locality.automaticBody", {
                      host: hostOf(locality.remote_tile_url),
                      max: formatCount(limits?.max_tiles ?? 0, locale),
                      mb: maxMb,
                    })}{" "}
                    <a
                      href={OFM_TERMS_URL}
                      target="_blank"
                      rel="noreferrer"
                      className="text-primary underline-offset-4 hover:underline"
                    >
                      {t("admin.locality.terms")}
                    </a>
                  </p>

                  {running && download ? (
                    <Progress
                      id="locality-download-progress"
                      value={
                        download.tiles_total
                          ? (download.tiles_done / download.tiles_total) * 100
                          : null
                      }
                      className="flex-wrap gap-x-3 gap-y-2"
                    >
                      <ProgressLabel>
                        {t("admin.locality.downloading")}
                      </ProgressLabel>
                      <ProgressValue className={MONO}>
                        {() =>
                          t("admin.locality.downloadProgress", {
                            done: formatCount(download.tiles_done, locale),
                            total: formatCount(download.tiles_total, locale),
                            size: formatMegabytes(download.bytes_done, locale),
                          })
                        }
                      </ProgressValue>
                    </Progress>
                  ) : (
                    <div className="flex flex-wrap items-center gap-3">
                      <Button
                        id="locality-download-button"
                        disabled={dirty || overBudget || cities.length === 0}
                        onClick={() => void startDownload()}
                      >
                        <Download />
                        {t(
                          tiles?.origin === "download"
                            ? "admin.locality.downloadAgain"
                            : "admin.locality.download"
                        )}
                      </Button>
                      {dirty && (
                        <span className="text-[length:var(--typography-label-small-size)] text-muted-foreground">
                          {t("admin.locality.saveFirst")}
                        </span>
                      )}
                    </div>
                  )}

                  {downloadError && (
                    <Alert id="locality-download-error" variant="destructive">
                      <AlertDescription>
                        {t(downloadError, {
                          max: formatCount(limits?.max_tiles ?? 0, locale),
                          mb: maxMb,
                        })}
                      </AlertDescription>
                    </Alert>
                  )}
                  {!running &&
                    download?.status === "done" &&
                    tiles?.origin === "download" && (
                      <Alert id="locality-download-done">
                        <Check />
                        <AlertDescription>
                          {t("admin.locality.downloadDone")}
                        </AlertDescription>
                      </Alert>
                    )}
                  {!running &&
                    download &&
                    (download.status === "failed" ||
                      download.status === "interrupted") && (
                      <Alert
                        id="locality-download-failed"
                        variant="destructive"
                      >
                        <AlertDescription>
                          {t(
                            (DOWNLOAD_ERRORS as readonly string[]).includes(
                              download.error
                            )
                              ? `admin.locality.downloadError.${download.error}`
                              : "admin.locality.downloadError.unexpected",
                            {
                              max: formatCount(limits?.max_tiles ?? 0, locale),
                              mb: maxMb,
                            }
                          )}
                        </AlertDescription>
                      </Alert>
                    )}
                </div>
              ) : (
                <ol
                  id="locality-manual"
                  className="m-0 flex max-w-3xl list-none flex-col gap-6 p-0"
                >
                  <Step
                    id="locality-step-extract"
                    index={1}
                    title={t("admin.locality.step1Title")}
                  >
                    <p className="m-0 text-muted-foreground">
                      {t("admin.locality.step1Body", {
                        file: MANUAL_FILES.extract,
                      })}
                    </p>
                    <div className="grid grid-cols-2 gap-4 max-sm:grid-cols-1">
                      <Readout
                        id="locality-corner-sw"
                        label={t("admin.locality.cornerSW")}
                        value={`${formatDegrees(corners.west)}, ${formatDegrees(corners.south)}`}
                      />
                      <Readout
                        id="locality-corner-ne"
                        label={t("admin.locality.cornerNE")}
                        value={`${formatDegrees(corners.east)}, ${formatDegrees(corners.north)}`}
                      />
                    </div>
                    <Button
                      id="locality-open-extract"
                      variant="outline"
                      size="sm"
                      className="w-fit"
                      nativeButton={false}
                      render={
                        <a
                          href={OSM_EXTRACT_URL}
                          target="_blank"
                          rel="noreferrer"
                        />
                      }
                    >
                      <ExternalLink />
                      {t("admin.locality.openExtract")}
                    </Button>
                  </Step>

                  <Step
                    id="locality-step-planetiler"
                    index={2}
                    title={t("admin.locality.step2Title")}
                  >
                    <p className="m-0 text-muted-foreground">
                      {t("admin.locality.step2Body")}
                    </p>
                    <CommandBlock
                      id="locality-command-brew"
                      label={t("admin.locality.withBrew")}
                      command={PLANETILER_COMMANDS.brew}
                      copied={copied === "brew"}
                      onCopy={() => void copy("brew", PLANETILER_COMMANDS.brew)}
                    />
                    <CommandBlock
                      id="locality-command-docker"
                      label={t("admin.locality.withDocker")}
                      command={PLANETILER_COMMANDS.docker}
                      copied={copied === "docker"}
                      onCopy={() =>
                        void copy("docker", PLANETILER_COMMANDS.docker)
                      }
                    />
                  </Step>

                  <Step
                    id="locality-step-upload"
                    index={3}
                    title={t("admin.locality.step3Title", {
                      file: MANUAL_FILES.output,
                    })}
                  >
                    <p className="m-0 text-muted-foreground">
                      {t("admin.locality.step3Body", {
                        size: uploadCap,
                        path: locality.tiles_file,
                      })}
                    </p>
                    <div className="flex flex-wrap items-center gap-3">
                      <Button
                        id="locality-upload-button"
                        variant="outline"
                        disabled={uploading || running}
                        onClick={() => uploadRef.current?.click()}
                      >
                        <Upload />
                        {t(
                          uploading
                            ? "admin.locality.uploading"
                            : "admin.locality.upload"
                        )}
                      </Button>
                      <input
                        ref={uploadRef}
                        id="locality-upload-input"
                        type="file"
                        accept={TILES_UPLOAD_ACCEPT}
                        className="sr-only"
                        tabIndex={-1}
                        onChange={(event) => {
                          const file = event.target.files?.[0]
                          // Reset so the same file can be chosen again.
                          event.target.value = ""
                          if (file) void uploadTiles(file)
                        }}
                      />
                    </div>
                    {uploadError && (
                      <Alert id="locality-upload-error" variant="destructive">
                        <AlertDescription>
                          {t(uploadError, { size: uploadCap })}
                        </AlertDescription>
                      </Alert>
                    )}
                  </Step>
                </ol>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}
