/**
 * The selected state for the pill choices on the publication page. The stock
 * outline toggle only tints a pressed item slightly, which is too faint to
 * read as "this one is chosen"; this layers the primary container tokens on
 * at the call site (the stock component stays untouched).
 */
export const CHOICE_PRESSED =
  "data-pressed:border-[var(--color-primary)] data-pressed:bg-[var(--color-primary-container)] data-pressed:text-[var(--color-on-primary-container)]"
