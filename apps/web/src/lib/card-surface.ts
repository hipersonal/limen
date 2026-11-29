/**
 * Limen's card tokens (--component-card-*) layered onto the stock shadcn
 * Card at the call site. card.tsx stays byte-identical to base-luma; twMerge
 * strips the stock radius, shadow and ring that these replace.
 *
 * One definition for every Limen card (listing cards, vendor profile cards)
 * so a token rename is a one-line change instead of a hunt.
 */
export const LIMEN_CARD_SURFACE =
  "rounded-[var(--component-card-radius)] shadow-[var(--component-card-elevation)] ring-1 ring-[var(--component-card-outline)]"
