/**
 * Applies the connected deployment's generated tonal palettes.
 *
 * Writes the primitive tier — `--palette-primary-40` and its 88 siblings —
 * and nothing else. That is the whole mechanism: tokens.css defines the
 * semantic tier as `var(--palette-…)` and the component tier as
 * `var(--color-…)`, so replacing the primitives re-resolves all three tiers
 * in both light and dark mode, and no component, page or style needs to know
 * that a brand exists.
 *
 * The ramps arrive generated, not seeded: the panel runs the design system's
 * generator once and stores the result (packages/ui/src/lib/palette.ts,
 * /admin/design/branding), so this module never computes a colour. It only
 * decides whether to trust one.
 */

import { paletteVar, parsePalette, PALETTE_TONES } from "@workspace/ui/lib/palette"

import { fetchServerInfo } from "@/lib/use-server-info"

/** The element the palette is written to. Its own <style> rather than inline
 *  styles on <html>, so that what the design system defines and what a
 *  deployment overrides stay separable in devtools. */
const STYLE_ID = "limen-brand-palette"

function styleElement(): HTMLStyleElement {
  const existing = document.getElementById(STYLE_ID)
  if (existing instanceof HTMLStyleElement) return existing
  const element = document.createElement("style")
  element.id = STYLE_ID
  document.head.append(element)
  return element
}

/**
 * Publish a palette as custom properties on `:root`.
 *
 * Every value has been through `parsePalette`, so each is a literal
 * `#rrggbb` from the design system's own list of families and tones. That
 * check is what makes this safe: these strings are written into a
 * stylesheet, and a server is not trusted to pick what goes in one.
 */
export function applyBrandPalette(raw: unknown): void {
  const palette = parsePalette(raw)
  const families = Object.keys(palette) as (keyof typeof palette)[]
  if (families.length === 0) {
    // Nothing generated, or nothing survived the check: leave the cascade
    // alone so the design system's own palette shows through.
    styleElement().textContent = ""
    return
  }
  const declarations = families.flatMap((family) =>
    PALETTE_TONES[family].map(
      (tone) => `  ${paletteVar(family, tone)}: ${palette[family]![tone]};`
    )
  )
  styleElement().textContent = `:root {\n${declarations.join("\n")}\n}\n`
}

/**
 * Fetch this deployment's branding and apply its palette.
 *
 * Run for its side effect from main.tsx rather than from a component: the
 * palette belongs to the document, every route wants it, and there is
 * nothing to render. A server that is unreachable or sends no palette is a
 * non-event — the page is already styled.
 *
 * It does land after first paint, so a branded deployment shows Limen's
 * palette for one request's worth of time. The alternative is blocking the
 * first paint on a network call, which is worse; a deployment that wants its
 * colours in the HTML itself can put them in src/instance/*.css, which
 * loads with the bundle (docs/INSTANCES.md).
 */
export function loadBrandPalette(): void {
  void fetchServerInfo()
    .then((info) => applyBrandPalette(info.branding?.palette))
    .catch(() => {
      /* Already styled: the design system's own palette stands. */
    })
}
