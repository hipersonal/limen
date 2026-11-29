/**
 * Locale-aware number formatting for figures that appear in the UI.
 *
 * Lives outside the components that use it: react-refresh wants component
 * files to export only components, and more than one card needs the same
 * rating string.
 */

/** A 0–5 rating with exactly one decimal, in the reader's decimal style —
 *  "4.7" in English, "4,7" in Spanish. */
export function formatRating(rating: number, locale: string): string {
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(rating)
}

/** An integer count with the reader's digit grouping — "1,240" / "1.240". */
export function formatCount(value: number, locale: string): string {
  return new Intl.NumberFormat(locale).format(value)
}

/** A byte size in megabytes with one decimal — "12.4 MB" / "12,4 MB". */
export function formatMegabytes(bytes: number, locale: string): string {
  const value = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(bytes / (1024 * 1024))
  return `${value} MB`
}

/** Degrees to four decimals (about 10 m): enough to place a city centre. */
export function formatDegrees(value: number): string {
  return value.toFixed(4)
}
