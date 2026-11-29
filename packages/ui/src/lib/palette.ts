/**
 * Tonal palettes generated from a deployment's key colours.
 *
 * The three colours in /admin/design/branding are SEEDS, not role overrides.
 * This module turns each one into a full ramp, which is what makes branding
 * reach the whole design system: the semantic tier references the primitive
 * tier and the component tier references the semantic tier, so replacing the
 * primitive ramps re-resolves all three. Overriding a handful of semantic
 * roles instead would leave every component token at Limen's own palette.
 *
 * ## The ramp
 *
 * Limen's committed families (tokens/primitive/color.json) are Material
 * tonal palettes, and measuring them pins down what a generated ramp has to
 * reproduce:
 *
 *   - Tone N sits at CIE L* = N. True of all six families at all 89 tones,
 *     within ±0.4.
 *   - One hue holds across a family's ramp, at roughly the chroma of its own
 *     tone-40 key colour.
 *   - `neutral` and `neutral-variant` share a hue at two chromas — the pair
 *     Material derives from a single seed.
 *
 * So: take the seed's hue and chroma in OkLCh, and for each tone solve for
 * the lightness whose result lands at CIE L* = that tone, reducing chroma to
 * the sRGB gamut boundary where the seed's chroma is out of reach. Checked
 * against the committed families in palette.test.ts.
 *
 * OkLCh rather than CIELAB because Lab's blue hue shift drags a regenerated
 * indigo 13-20 ΔE off Limen's own, and rather than CAM16/HCT because the one
 * packaged JS implementation of it is unusable: @material/material-color-
 * utilities' barrel imports a file it does not ship, and its `exports` map
 * blocks the deep import that would skirt that. Against Limen's own families
 * this lands within 1.5 ΔE on the neutrals and 2.3 on the indigo, and it
 * tracks Material's own TonalPalette to ~2 ΔE throughout.
 */

import { clampChroma, converter, formatHex, parse } from 'culori';

import {
  KEY_TONE,
  LIMEN_PALETTES,
  PALETTE_FAMILIES,
  PALETTE_TONES,
  type PaletteFamily,
  type Ramp,
} from './palette-families';

export {
  KEY_TONE,
  LIMEN_PALETTES,
  PALETTE_FAMILIES,
  PALETTE_TONES,
  type PaletteFamily,
  type Ramp,
};

/** #rrggbb — the only colour form this design system accepts from a server. */
export const HEX_COLOR = /^#[0-9a-f]{6}$/i;

/** A generated set of ramps, keyed by family. Families absent from it keep
 *  Limen's own. */
export type BrandPalette = Partial<Record<PaletteFamily, Ramp>>;

/** The seeds an operator sets. A blank or absent seed keeps Limen's own
 *  ramp for the families it would have driven. */
export interface BrandSeeds {
  primary?: string;
  secondary?: string;
  neutral?: string;
}

/**
 * How far a neutral seed's chroma is allowed to carry.
 *
 * A neutral seed contributes its hue in full, but only so much of its
 * saturation: past roughly this much chroma a mid-tone stops reading as a
 * surface and starts reading as a colour, and surfaces that read as colours
 * make every foreground token on them a contrast problem. Limen's own
 * neutrals sit at 0.0063, well inside the cap, so its palette regenerates
 * from its own key colour untouched.
 *
 * `variant` is the higher chroma of the outline family. The 2.5x ratio is
 * Limen's own (0.0156 / 0.0063) and close to Material's 8/4.
 */
const NEUTRAL_CHROMA = { surface: 0.03, variant: 0.045, ratio: 2.5 } as const;

const toOklch = converter('oklch');
const toRgb = converter('rgb');

/**
 * CIE L* of an sRGB colour.
 *
 * Computed from relative luminance rather than read off a Lab conversion:
 * luminance is what the tone scale is anchored to and what contrast ratios
 * are computed from, so solving against it directly is what makes a
 * generated tone 90 as light as the committed tone 90.
 */
function lstar(color: { r: number; g: number; b: number }): number {
  const lin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const y = 0.2126729 * lin(color.r) + 0.7151522 * lin(color.g) + 0.072175 * lin(color.b);
  return y > 216 / 24389 ? 116 * Math.cbrt(y) - 16 : (24389 / 27) * y;
}

/** The in-gamut colour at this hue and chroma whose CIE L* is `tone`. */
function toneColor(tone: number, chroma: number, hue: number): string {
  // Bisect on OkLab lightness. L* of the clamped result rises monotonically
  // with it, and 40 halvings of [0, 1] land far inside 8-bit precision.
  let low = 0;
  let high = 1;
  for (let i = 0; i < 40; i += 1) {
    const mid = (low + high) / 2;
    if (lstar(toRgb(at(mid))) < tone) low = mid;
    else high = mid;
  }
  return formatHex(at((low + high) / 2));

  function at(lightness: number) {
    return clampChroma({ mode: 'oklch', l: lightness, c: chroma, h: hue }, 'oklch', 'rgb');
  }
}

/** The seed's hue and chroma, or null when it is not a colour we accept. */
function seedHueChroma(seed: string): { hue: number; chroma: number } | null {
  if (!HEX_COLOR.test(seed)) return null;
  const parsed = parse(seed);
  if (parsed === undefined) return null;
  const { c, h } = toOklch(parsed);
  // A pure grey has no hue at all; OkLCh reports it as undefined. Hue is
  // then irrelevant, since the chroma it would steer is zero.
  return { hue: h ?? 0, chroma: c };
}

/**
 * One family's ramp from a seed.
 *
 * `chroma` overrides the seed's own, which is how the neutral pair is built
 * from the same seed at two saturations.
 */
export function generateRamp(
  family: PaletteFamily,
  seed: string,
  chroma?: number
): Ramp | null {
  const hc = seedHueChroma(seed);
  if (hc === null) return null;
  const ramp: Record<number, string> = {};
  for (const tone of PALETTE_TONES[family]) {
    ramp[tone] = toneColor(tone, chroma ?? hc.chroma, hc.hue);
  }
  return ramp;
}

/**
 * The palette a deployment's key colours produce.
 *
 * `tertiary` and `error` are never generated: neither is operator-settable,
 * because the barter accent and the destructive colour carry meaning that a
 * brand does not get to reassign.
 */
export function generatePalette(seeds: BrandSeeds): BrandPalette {
  const palette: BrandPalette = {};

  const primary = seeds.primary ? generateRamp('primary', seeds.primary) : null;
  if (primary) palette.primary = primary;

  const secondary = seeds.secondary ? generateRamp('secondary', seeds.secondary) : null;
  if (secondary) palette.secondary = secondary;

  if (seeds.neutral) {
    const hc = seedHueChroma(seeds.neutral);
    if (hc !== null) {
      const surface = Math.min(hc.chroma, NEUTRAL_CHROMA.surface);
      const variant = Math.min(hc.chroma * NEUTRAL_CHROMA.ratio, NEUTRAL_CHROMA.variant);
      const neutral = generateRamp('neutral', seeds.neutral, surface);
      const neutralVariant = generateRamp('neutral-variant', seeds.neutral, variant);
      if (neutral) palette.neutral = neutral;
      if (neutralVariant) palette['neutral-variant'] = neutralVariant;
    }
  }

  return palette;
}

/** Whether two palettes hold the same colours — what tells the branding
 *  panel that regenerating would change nothing. */
export function samePalette(a: BrandPalette, b: BrandPalette): boolean {
  const families = new Set([...Object.keys(a), ...Object.keys(b)] as PaletteFamily[]);
  for (const family of families) {
    const left = a[family];
    const right = b[family];
    if (left === undefined || right === undefined) return false;
    const tones = PALETTE_TONES[family];
    if (tones.some((tone) => left[tone] !== right[tone])) return false;
  }
  return true;
}

/**
 * A palette received from a server, with everything it must not be removed.
 *
 * Applied as CSS custom properties and as Flutter colours, so it is bounded
 * the way every other field from a server is: families and tones only from
 * the design system's own lists, values only #rrggbb, and a family dropped
 * whole rather than half-applied if any tone is missing or malformed. A
 * partial ramp would leave some tones branded and others Limen's, which
 * looks like a rendering bug rather than a rejected input.
 */
export function parsePalette(raw: unknown): BrandPalette {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return {};
  const source = raw as Record<string, unknown>;
  const palette: BrandPalette = {};
  for (const family of PALETTE_FAMILIES) {
    const entry = source[family];
    if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) continue;
    const tones = entry as Record<string, unknown>;
    const ramp: Record<number, string> = {};
    let complete = true;
    for (const tone of PALETTE_TONES[family]) {
      const value = tones[String(tone)];
      if (typeof value !== 'string' || !HEX_COLOR.test(value)) {
        complete = false;
        break;
      }
      ramp[tone] = value.toLowerCase();
    }
    if (complete) palette[family] = ramp;
  }
  return palette;
}

/** The CSS custom property a tone is published as, matching the name Style
 *  Dictionary emits into tokens.css. */
export function paletteVar(family: PaletteFamily, tone: number): string {
  return `--palette-${family}-${tone}`;
}

/** Limen's own key colour for a family — the swatch the branding panel shows
 *  while that family has no seed. */
export function limenKeyColor(family: PaletteFamily): string {
  return LIMEN_PALETTES[family][KEY_TONE];
}

/**
 * A palette as JSON: tone keys as strings, which is what the API stores and
 * serves. An explicit step rather than a cast, because the number-keyed form
 * this module works in and the string-keyed form the wire uses are genuinely
 * different types.
 */
export function serializePalette(
  palette: BrandPalette
): Record<string, Record<string, string>> {
  return Object.fromEntries(
    (Object.keys(palette) as PaletteFamily[]).map((family) => [
      family,
      Object.fromEntries(
        PALETTE_TONES[family].map((tone) => [String(tone), palette[family]![tone]])
      ),
    ])
  );
}
