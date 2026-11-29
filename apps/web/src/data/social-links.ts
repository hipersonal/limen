/**
 * Footer social links (Figma "Footer"). Placeholder hrefs — DB/CMS-ready:
 * swapping this array for a fetched list is a data-source change only.
 */

export interface SocialLink {
  slug: string
  /** i18n key under `footer.social.*` for the display label. */
  labelKey: string
  href: string
}

export const SOCIAL_LINKS: SocialLink[] = [
  { slug: "linkedin", labelKey: "footer.social.linkedin", href: "#" },
  { slug: "twitter", labelKey: "footer.social.twitter", href: "#" },
  { slug: "facebook", labelKey: "footer.social.facebook", href: "#" },
]
