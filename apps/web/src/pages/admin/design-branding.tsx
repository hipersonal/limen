import * as React from "react"
import { Check, ImageOff, RotateCcw, Sparkles, Trash2, Upload } from "lucide-react"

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
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@workspace/ui/components/field"
import { Input } from "@workspace/ui/components/input"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@workspace/ui/components/input-group"
import { Separator } from "@workspace/ui/components/separator"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { Textarea } from "@workspace/ui/components/textarea"
import {
  generatePalette,
  LIMEN_PALETTES,
  PALETTE_FAMILIES,
  PALETTE_TONES,
  parsePalette,
  samePalette,
  serializePalette,
  type BrandPalette,
  type PaletteFamily,
} from "@workspace/ui/lib/palette"

import {
  BRAND_ASSET_ACCEPT,
  BRAND_ASSET_ERRORS,
  BRAND_ASSET_MAX_KB,
  BRAND_ASSETS,
  BRAND_COLORS,
  BRANDING_LIMITS,
  HEX_COLOR,
  PALETTE_FAMILY_LABELS,
  seedPlaceholder,
  type BrandAssetDef,
  type BrandColorDef,
} from "@/data/branding"
import {
  api,
  ApiError,
  type BrandAsset,
  type BrandAssetKind,
  type Branding,
  type BrandingInput,
} from "@/lib/api"
import { useI18n } from "@/i18n"

const CARD_TITLE =
  "font-heading text-[length:var(--typography-heading-medium-size)] font-semibold"

/** The fields that hold a string and compare by value. `palette` is not one
 *  of them: it is a map, and `samePalette` is what compares it. */
const TEXT_FIELDS = [
  "name",
  "description",
  ...BRAND_COLORS.map((def) => def.field),
] as const satisfies readonly (keyof BrandingInput)[]

type BrandingTextField = (typeof TEXT_FIELDS)[number]

function toInput(branding: Branding): BrandingInput {
  return {
    name: branding.name,
    description: branding.description,
    primary_color: branding.primary_color,
    secondary_color: branding.secondary_color,
    neutral_color: branding.neutral_color,
    palette: branding.palette,
  }
}

function isValidColor(value: string): boolean {
  return value === "" || HEX_COLOR.test(value)
}

function assetErrorKey(error: unknown): string {
  if (
    error instanceof ApiError &&
    (BRAND_ASSET_ERRORS as readonly string[]).includes(error.detail)
  ) {
    return `admin.branding.assetError.${error.detail}`
  }
  return "admin.branding.assetError.generic"
}

function ColorField({
  def,
  value,
  onChange,
}: {
  def: BrandColorDef
  value: string
  onChange: (value: string) => void
}) {
  const { t } = useI18n()
  const label = t(def.labelKey)
  const invalid = !isValidColor(value)
  const inputId = `branding-${def.field}`
  const pickerValue = HEX_COLOR.test(value)
    ? value.toLowerCase()
    : seedPlaceholder(def)

  return (
    <Field
      id={`branding-${def.field}-field`}
      data-invalid={invalid ? true : undefined}
    >
      <FieldLabel htmlFor={inputId}>{label}</FieldLabel>
      <div className="flex items-center gap-2">
        <Input
          id={`${inputId}-picker`}
          type="color"
          value={pickerValue}
          onChange={(event) => onChange(event.target.value)}
          aria-label={t("admin.branding.colorPick", { label })}
          className="size-9 shrink-0 cursor-pointer p-1"
        />
        <InputGroup>
          <InputGroupInput
            id={inputId}
            value={value}
            onChange={(event) => onChange(event.target.value.trim())}
            placeholder={t("admin.branding.colorDefault")}
            aria-invalid={invalid ? true : undefined}
            spellCheck={false}
            autoComplete="off"
            className="font-[family-name:var(--type-family-code)]"
          />
          <InputGroupAddon align="inline-end">
            <InputGroupButton
              id={`${inputId}-reset`}
              size="icon-xs"
              disabled={value === ""}
              onClick={() => onChange("")}
              aria-label={t("admin.branding.colorReset")}
              title={t("admin.branding.colorReset")}
            >
              <RotateCcw />
            </InputGroupButton>
          </InputGroupAddon>
        </InputGroup>
      </div>
      <FieldDescription id={`${inputId}-description`}>
        {invalid ? t("admin.branding.colorInvalid") : t(def.hintKey)}
      </FieldDescription>
    </Field>
  )
}

/**
 * One family's ramp, dark tones to light.
 *
 * The admin theme is light-only and built from its own direct values
 * ([data-limen-theme="zero-one"]), so it deliberately does not follow the
 * brand. That makes a swatch row the honest way to show what a seed
 * produced: the panel stays readable whatever colour an operator picks, and
 * what they are about to publish is visible rather than inferred from the
 * chrome around it.
 */
function PaletteRow({
  family,
  ramp,
  own,
}: {
  family: PaletteFamily
  ramp: Readonly<Record<number, string>>
  own: boolean
}) {
  const { t } = useI18n()
  const label = t(PALETTE_FAMILY_LABELS[family])

  return (
    <div id={`palette-row-${family}`} className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-medium">{label}</span>
        <span className="text-xs text-muted-foreground">
          {own ? t("admin.branding.paletteFamilyOwn", { family: label }) : null}
        </span>
      </div>
      <div className="flex overflow-hidden rounded-md border">
        {PALETTE_TONES[family].map((tone) => (
          <div
            key={tone}
            // A swatch is the value — there is no text to read, so the tone
            // and the hex are what a screen reader is given.
            role="img"
            aria-label={t("admin.branding.paletteSwatch", {
              family: label,
              tone,
              value: ramp[tone],
            })}
            title={`${tone} · ${ramp[tone]}`}
            className="h-8 flex-1"
            style={{ backgroundColor: ramp[tone] }}
          />
        ))}
      </div>
    </div>
  )
}

/** Every family, showing the generated ramp where there is one and the
 *  design system's own where there is not. */
function PalettePreview({ palette }: { palette: BrandPalette }) {
  return (
    <div id="branding-palette-preview" className="flex flex-col gap-4">
      {PALETTE_FAMILIES.map((family) => (
        <PaletteRow
          key={family}
          family={family}
          ramp={palette[family] ?? LIMEN_PALETTES[family]}
          own={palette[family] === undefined}
        />
      ))}
    </div>
  )
}

function AssetField({
  def,
  asset,
  busy,
  errorKey,
  onUpload,
  onRemove,
}: {
  def: BrandAssetDef
  asset: BrandAsset | null
  busy: boolean
  errorKey: string | undefined
  onUpload: (file: File) => void
  onRemove: () => void
}) {
  const { t } = useI18n()
  const inputRef = React.useRef<HTMLInputElement>(null)
  const inputId = `branding-${def.kind}-input`

  return (
    <Field
      id={`branding-${def.kind}-field`}
      data-invalid={errorKey ? true : undefined}
    >
      <FieldLabel htmlFor={inputId}>{t(def.labelKey)}</FieldLabel>
      <div className="flex items-center gap-4">
        <div
          id={`branding-${def.kind}-preview`}
          className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted p-2"
        >
          {asset ? (
            <img
              src={asset.url}
              alt={t(def.labelKey)}
              className="max-h-full max-w-full object-contain"
            />
          ) : (
            <>
              <ImageOff
                aria-hidden="true"
                className="size-5 text-muted-foreground"
              />
              <span className="sr-only">{t("admin.branding.noAsset")}</span>
            </>
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <div className="flex flex-wrap gap-2">
            <Button
              id={`branding-${def.kind}-upload-button`}
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() => inputRef.current?.click()}
            >
              <Upload />
              {t(asset ? "admin.branding.replace" : "admin.branding.upload")}
            </Button>
            {asset && (
              <Button
                id={`branding-${def.kind}-remove-button`}
                variant="ghost"
                size="sm"
                disabled={busy}
                onClick={onRemove}
                className="text-destructive"
              >
                <Trash2 />
                {t("admin.branding.remove")}
              </Button>
            )}
          </div>
          <FieldDescription id={`branding-${def.kind}-description`}>
            {errorKey
              ? t(errorKey, { size: BRAND_ASSET_MAX_KB })
              : t(def.hintKey)}
          </FieldDescription>
        </div>
      </div>
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept={BRAND_ASSET_ACCEPT}
        className="sr-only"
        tabIndex={-1}
        onChange={(event) => {
          const file = event.target.files?.[0]
          // Reset so choosing the same file again still fires a change.
          event.target.value = ""
          if (file) onUpload(file)
        }}
      />
    </Field>
  )
}

function BrandingSkeleton() {
  return (
    <div
      id="branding-loading"
      className="grid grid-cols-2 gap-6 max-xl:grid-cols-1"
    >
      <Skeleton className="h-72 rounded-xl" />
      <Skeleton className="h-72 rounded-xl" />
      <Skeleton className="col-span-2 h-48 rounded-xl max-xl:col-span-1" />
    </div>
  )
}

/**
 * /admin/design/branding: name, description, logo, favicon and the key
 * colours of the brand palettes. Text and colours save together; uploads
 * apply as soon as they finish. Every field is optional, and blank falls back
 * to the deployment's defaults (see apps/api/server/models.py).
 */
export function AdminDesignBrandingPage() {
  const { t } = useI18n()
  const [saved, setSaved] = React.useState<Branding | null>(null)
  const [form, setForm] = React.useState<BrandingInput | null>(null)
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<"loadError" | "saveError" | null>(
    null
  )
  const [assetBusy, setAssetBusy] = React.useState<BrandAssetKind | null>(null)
  const [assetErrors, setAssetErrors] = React.useState<
    Partial<Record<BrandAssetKind, string>>
  >({})

  React.useEffect(() => {
    let cancelled = false
    api<Branding>("/server/branding")
      .then((branding) => {
        if (cancelled) return
        setSaved(branding)
        setForm(toInput(branding))
      })
      .catch(() => {
        if (!cancelled) setError("loadError")
      })
    return () => {
      cancelled = true
    }
  }, [])

  // The palette is bounded on the way in from the server and on the way out
  // of the generator, so these are the two comparable forms of it.
  const savedPalette = React.useMemo(
    () => parsePalette(saved?.palette),
    [saved]
  )
  const formPalette = React.useMemo(
    () => parsePalette(form?.palette),
    [form?.palette]
  )
  // What regenerating would produce. The three seeds are read out one by one
  // rather than passing the form, so that typing a name does not rebuild 89
  // ramps on every keystroke.
  const primarySeed = form?.primary_color ?? ""
  const secondarySeed = form?.secondary_color ?? ""
  const neutralSeed = form?.neutral_color ?? ""
  const nextPalette = React.useMemo(
    () =>
      generatePalette({
        primary: primarySeed,
        secondary: secondarySeed,
        neutral: neutralSeed,
      }),
    [primarySeed, secondarySeed, neutralSeed]
  )

  /** Whether regenerating would change anything — which is what enables the
   *  button, and is true as soon as any key colour moves. */
  const paletteStale = !samePalette(formPalette, nextPalette)

  const dirty =
    saved !== null &&
    form !== null &&
    (TEXT_FIELDS.some((field) => form[field] !== saved[field]) ||
      !samePalette(formPalette, savedPalette))
  const valid =
    form !== null && BRAND_COLORS.every((def) => isValidColor(form[def.field]))

  function update(field: BrandingTextField, value: string) {
    setForm((current) => (current ? { ...current, [field]: value } : current))
  }

  /** Rebuild the ramps from the key colours. Writes to the form, like every
   *  other edit in this panel: Save is still what publishes them. */
  function regenerate() {
    setForm((current) =>
      current ? { ...current, palette: serializePalette(nextPalette) } : current
    )
  }

  async function save() {
    if (!form || !valid) return
    setBusy(true)
    setError(null)
    try {
      const branding = await api<Branding>("/server/branding", {
        method: "PUT",
        body: form,
      })
      document.title = branding.name || branding.defaults.name
      setSaved(branding)
      setForm(toInput(branding))
    } catch {
      setError("saveError")
    } finally {
      setBusy(false)
    }
  }

  /** Uploads and removals replace only the asset; unsaved text and colour
   *  edits stay in the form. */
  async function changeAsset(kind: BrandAssetKind, file: File | null) {
    setAssetErrors((current) => ({ ...current, [kind]: undefined }))
    if (file && file.size > BRAND_ASSET_MAX_KB * 1024) {
      setAssetErrors((current) => ({
        ...current,
        [kind]: "admin.branding.assetError.too_large",
      }))
      return
    }
    setAssetBusy(kind)
    try {
      let branding: Branding
      if (file) {
        const body = new FormData()
        body.append("file", file)
        branding = await api<Branding>(`/server/branding/${kind}`, {
          method: "POST",
          body,
        })
      } else {
        branding = await api<Branding>(`/server/branding/${kind}`, {
          method: "DELETE",
        })
      }
      setSaved(branding)
    } catch (err) {
      setAssetErrors((current) => ({
        ...current,
        [kind]: file ? assetErrorKey(err) : "admin.branding.assetError.remove",
      }))
    } finally {
      setAssetBusy(null)
    }
  }

  return (
    <div id="admin-branding-page" className="flex flex-col gap-6">
      <div
        id="branding-header"
        className="flex flex-wrap items-end justify-between gap-4"
      >
        <div className="flex flex-col gap-1">
          <h1
            id="branding-page-title"
            className="m-0 font-heading text-[length:var(--typography-display-small-size)] leading-[var(--typography-display-small-line-height)] font-bold"
          >
            {t("admin.branding.title")}
          </h1>
          <p id="branding-subtitle" className="m-0 text-muted-foreground">
            {t("admin.branding.subtitle")}
          </p>
        </div>

        <div id="branding-actions" className="flex items-center gap-2">
          {saved && (
            <Badge
              id="branding-status-badge"
              variant={dirty ? "secondary" : "outline"}
            >
              {t(
                dirty
                  ? "admin.branding.statusUnsaved"
                  : "admin.branding.statusSaved"
              )}
            </Badge>
          )}
          <Button
            id="branding-discard-button"
            variant="outline"
            disabled={busy || !dirty}
            onClick={() => saved && setForm(toInput(saved))}
          >
            <RotateCcw />
            {t("admin.branding.discard")}
          </Button>
          <Button
            id="branding-save-button"
            disabled={busy || !dirty || !valid}
            onClick={() => void save()}
          >
            <Check />
            {t("admin.branding.save")}
          </Button>
        </div>
      </div>

      {error && (
        <Alert id="branding-error" variant="destructive">
          <AlertDescription>{t(`admin.branding.${error}`)}</AlertDescription>
        </Alert>
      )}

      {!saved || !form ? (
        error === "loadError" ? null : (
          <BrandingSkeleton />
        )
      ) : (
        <div className="grid grid-cols-2 gap-6 max-xl:grid-cols-1">
          <Card id="branding-identity-card">
            <CardHeader id="branding-identity-header">
              <CardTitle className={CARD_TITLE}>
                {t("admin.branding.identityTitle")}
              </CardTitle>
              <CardDescription>
                {t("admin.branding.identityHint")}
              </CardDescription>
            </CardHeader>
            <CardContent id="branding-identity-content">
              <FieldGroup>
                <Field id="branding-name-field">
                  <FieldLabel htmlFor="branding-name">
                    {t("admin.branding.name")}
                  </FieldLabel>
                  <Input
                    id="branding-name"
                    value={form.name}
                    maxLength={BRANDING_LIMITS.name}
                    placeholder={saved.defaults.name}
                    onChange={(event) => update("name", event.target.value)}
                  />
                  <FieldDescription id="branding-name-description">
                    {t("admin.branding.defaultHint", {
                      value: saved.defaults.name,
                    })}
                  </FieldDescription>
                </Field>
                <Field id="branding-description-field">
                  <FieldLabel htmlFor="branding-description">
                    {t("admin.branding.description")}
                  </FieldLabel>
                  <Textarea
                    id="branding-description"
                    value={form.description}
                    maxLength={BRANDING_LIMITS.description}
                    placeholder={saved.defaults.description}
                    onChange={(event) =>
                      update("description", event.target.value)
                    }
                  />
                  <FieldDescription id="branding-description-description">
                    {t("admin.branding.defaultHint", {
                      value: saved.defaults.description,
                    })}
                  </FieldDescription>
                </Field>
              </FieldGroup>
            </CardContent>
          </Card>

          <Card id="branding-assets-card">
            <CardHeader id="branding-assets-header">
              <CardTitle className={CARD_TITLE}>
                {t("admin.branding.assetsTitle")}
              </CardTitle>
              <CardDescription>
                {t("admin.branding.assetsHint", { size: BRAND_ASSET_MAX_KB })}
              </CardDescription>
            </CardHeader>
            <CardContent id="branding-assets-content">
              <FieldGroup>
                {BRAND_ASSETS.map((def) => (
                  <AssetField
                    key={def.kind}
                    def={def}
                    asset={saved[def.kind]}
                    busy={assetBusy !== null}
                    errorKey={assetErrors[def.kind]}
                    onUpload={(file) => void changeAsset(def.kind, file)}
                    onRemove={() => void changeAsset(def.kind, null)}
                  />
                ))}
              </FieldGroup>
            </CardContent>
          </Card>

          <Card
            id="branding-colors-card"
            className="col-span-2 max-xl:col-span-1"
          >
            <CardHeader id="branding-colors-header">
              <CardTitle className={CARD_TITLE}>
                {t("admin.branding.colorsTitle")}
              </CardTitle>
              <CardDescription>
                {t("admin.branding.colorsHint")}
              </CardDescription>
            </CardHeader>
            <CardContent
              id="branding-colors-content"
              className="flex flex-col gap-6"
            >
              <div className="grid grid-cols-3 gap-6 max-lg:grid-cols-1">
                {BRAND_COLORS.map((def) => (
                  <ColorField
                    key={def.field}
                    def={def}
                    value={form[def.field]}
                    onChange={(value) => update(def.field, value)}
                  />
                ))}
              </div>

              <Separator />

              <div
                id="branding-regenerate"
                className="flex flex-wrap items-center justify-between gap-4"
              >
                <div className="flex min-w-0 flex-col gap-1">
                  <span className="text-sm font-medium">
                    {t("admin.branding.paletteTitle")}
                  </span>
                  <p
                    id="branding-regenerate-status"
                    className="m-0 text-sm text-muted-foreground"
                  >
                    {!valid
                      ? t("admin.branding.colorInvalid")
                      : paletteStale
                        ? t("admin.branding.regenerateStale")
                        : t("admin.branding.regenerateUpToDate")}
                  </p>
                </div>
                <Button
                  id="branding-regenerate-button"
                  variant="outline"
                  // Enabled as soon as the key colours would produce a
                  // different palette, and back to disabled the moment they
                  // would not — including straight after regenerating.
                  disabled={busy || !valid || !paletteStale}
                  onClick={regenerate}
                >
                  <Sparkles />
                  {t("admin.branding.regenerate")}
                </Button>
              </div>

              <PalettePreview palette={formPalette} />
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}
