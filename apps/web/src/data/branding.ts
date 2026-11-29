/**
 * Structure of the branding panel (/admin/design/branding). Copy lives in the
 * i18n dictionaries under `admin.branding.*`; this file holds what the panel
 * edits and how each field maps onto the design system.
 *
 * Server contract and validation: apps/api/server/{schemas,branding}.py.
 */

import {
  limenKeyColor,
  type BrandSeeds,
  type PaletteFamily,
} from "@workspace/ui/lib/palette"

import type { BrandAssetKind, BrandingInput } from "@/lib/api"

export type BrandColorField = Extract<
  keyof BrandingInput,
  "primary_color" | "secondary_color" | "neutral_color"
>

export interface BrandColorDef {
  field: BrandColorField
  labelKey: string
  hintKey: string
  /** Which seed in the design system's own terms this field holds. Also
   *  names the family whose key colour the picker opens on while the field
   *  is blank. */
  seed: keyof BrandSeeds
}

/** The key colours of the primary, secondary and neutral tonal palettes.
 *  Each is a seed a whole ramp is generated from, not a role override. */
export const BRAND_COLORS: BrandColorDef[] = [
  {
    field: "primary_color",
    labelKey: "admin.branding.colorPrimary",
    hintKey: "admin.branding.colorPrimaryHint",
    seed: "primary",
  },
  {
    field: "secondary_color",
    labelKey: "admin.branding.colorSecondary",
    hintKey: "admin.branding.colorSecondaryHint",
    seed: "secondary",
  },
  {
    field: "neutral_color",
    labelKey: "admin.branding.colorNeutral",
    hintKey: "admin.branding.colorNeutralHint",
    seed: "neutral",
  },
]

/** The design system's own key colour for a seed's family: what the native
 *  picker opens on while the field is blank, because that is the colour the
 *  deployment is using. */
export function seedPlaceholder(def: BrandColorDef): string {
  return limenKeyColor(def.seed)
}

/** Label for each family in the palette preview. Every family appears,
 *  including the two no seed reaches, so an operator can see that tertiary
 *  and error stayed the design system's. */
export const PALETTE_FAMILY_LABELS: Record<PaletteFamily, string> = {
  primary: "admin.branding.paletteFamilyPrimary",
  secondary: "admin.branding.paletteFamilySecondary",
  tertiary: "admin.branding.paletteFamilyTertiary",
  neutral: "admin.branding.paletteFamilyNeutral",
  "neutral-variant": "admin.branding.paletteFamilyNeutralVariant",
  error: "admin.branding.paletteFamilyError",
}

export interface BrandAssetDef {
  kind: BrandAssetKind
  labelKey: string
  hintKey: string
}

export const BRAND_ASSETS: BrandAssetDef[] = [
  {
    kind: "logo",
    labelKey: "admin.branding.logo",
    hintKey: "admin.branding.logoHint",
  },
  {
    kind: "favicon",
    labelKey: "admin.branding.favicon",
    hintKey: "admin.branding.faviconHint",
  },
]

/** What the file picker offers. The server decides by the file's bytes. */
export const BRAND_ASSET_ACCEPT = "image/svg+xml,image/png,.svg,.png"

/** Mirrors MAX_ASSET_BYTES in apps/api/server/branding.py. Checked here only
 *  to fail fast; the server enforces it. */
export const BRAND_ASSET_MAX_KB = 512

/** Error codes the upload endpoint returns, each with its own message. */
export const BRAND_ASSET_ERRORS = [
  "unsupported_type",
  "unsafe_svg",
  "too_large",
  "empty_file",
] as const

/** Mirrors the max_length of server.Branding's fields. */
export const BRANDING_LIMITS = { name: 80, description: 280 } as const

/** #rrggbb — the only colour form the server accepts. */
export const HEX_COLOR = /^#[0-9a-f]{6}$/i
