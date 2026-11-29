import { cn } from "@workspace/ui/lib/utils"

import { BrandLogo } from "@/components/brand-logo"

/**
 * The deployment's mark in the header.
 *
 * Three cases, one element tree. The heading is ALWAYS rendered and always
 * carries the deployment's name — what changes is whether it is the thing you
 * see:
 *
 *   logo uploaded  — the image is what shows; the heading goes visually
 *                    hidden so the name still reaches crawlers and screen
 *                    readers, and the image is marked decorative so the name
 *                    is not announced twice.
 *   name, no logo  — the heading IS the mark, set in the display face at
 *                    `component.header-logo.*`.
 *   neither        — the built-in Limen wordmark, as before branding existed.
 *
 * Sibling of components/brand-logo.tsx, which stays the pure built-in SVG so
 * the kitchen sink can render it without any server state.
 *
 * Takes the branding as props rather than fetching: the header already has
 * the server info, and a component that fetches cannot be put in a specimen.
 */
export function BrandMark({
  name,
  logoUrl,
  as: Heading = "h1",
  className,
}: {
  /** The deployment's name. Empty until the server answers. */
  name?: string
  /** Uploaded logo, or null/undefined when the operator has set none. */
  logoUrl?: string | null
  /**
   * The heading level. `h1` by default — on the homepage the deployment name
   * is the page's subject. Pages that own their own `h1` (a listing, a
   * vendor) should pass a non-heading element so the document keeps one.
   */
  as?: "h1" | "h2" | "p" | "span"
  className?: string
}) {
  // Nothing from the server yet, and nothing to fall back on but the mark the
  // app ships with.
  if (!name) return <BrandLogo className={cn("h-7 w-auto", className)} />

  if (logoUrl) {
    return (
      <>
        {/* Decorative: the heading below is the accessible name, so the
            image must not repeat it. */}
        <img
          id="header-logo-image"
          src={logoUrl}
          alt=""
          aria-hidden="true"
          className={cn("h-7 w-auto", className)}
        />
        <Heading id="header-logo-wordmark" className="sr-only">
          {name}
        </Heading>
      </>
    )
  }

  return (
    <Heading
      id="header-logo-wordmark"
      className={cn(
        "m-0 whitespace-nowrap",
        "font-[family-name:var(--component-header-logo-font-family)]",
        "text-[length:var(--component-header-logo-font-size)]",
        "leading-[var(--component-header-logo-line-height)]",
        "font-[weight:var(--component-header-logo-font-weight)]",
        "tracking-[var(--component-header-logo-tracking)]",
        className
      )}
    >
      {name}
    </Heading>
  )
}
