/**
 * Up to two initials from a display name — "Lucía's Bakery" → "LB".
 *
 * Skips lowercase connector words ("de", "del", "and") so "Carrito de Sonia"
 * reads "CS" rather than "CD". Names with no capitalised word at all
 * ("admin@example.com") fall back to their plain first letters.
 *
 * Only correct when `name` IS the raw name, not a greeting or sentence; callers
 * with anything else should pass their own initials. Its own module because
 * react-refresh wants component files to export only components.
 */
export function deriveInitials(name: string): string {
  const words = name.split(/\s+/).filter(Boolean)
  const capitalised = words.filter((word) => word[0] !== word[0]!.toLowerCase())

  return (capitalised.length > 0 ? capitalised : words)
    .map((word) => word[0])
    .slice(0, 2)
    .join("")
    .toUpperCase()
}
