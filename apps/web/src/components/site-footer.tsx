import { SOCIAL_LINKS } from "@/data/social-links"
import { useI18n } from "@/i18n"

const SOCIAL_ICONS = {
  linkedin:
    "M20.5 2h-17A1.5 1.5 0 0 0 2 3.5v17A1.5 1.5 0 0 0 3.5 22h17a1.5 1.5 0 0 0 1.5-1.5v-17A1.5 1.5 0 0 0 20.5 2ZM8 19H5V9h3ZM6.5 7.7a1.7 1.7 0 1 1 0-3.4 1.7 1.7 0 0 1 0 3.4ZM19 19h-3v-5.4c0-1.3-.5-2-1.6-2s-1.9.8-1.9 2V19h-3V9h3v1.3a3.5 3.5 0 0 1 3-1.6c2.1 0 3.5 1.3 3.5 4.2Z",
  twitter:
    "M18.9 2H22l-6.8 7.8L23.2 22H17l-4.9-7.4L5.7 22H2.5l7.3-8.4L2 2h6.4l4.7 6.9L18.9 2Zm-1.1 18h1.7L7.4 3.9H5.6L17.8 20Z",
  facebook:
    "M13.9 22v-9h3l.5-3.5h-3.5V7.3c0-1 .3-1.7 1.8-1.7h1.9V2.5a25 25 0 0 0-2.8-.2c-2.8 0-4.7 1.7-4.7 4.8v2.4H7V13h3.1v9Z",
}

export function SiteFooter() {
  const { t } = useI18n()

  return (
    <>
      <div aria-hidden="true" className="h-[30px] shrink-0" />
      <footer
        id="site-footer"
        className="fixed inset-x-0 bottom-0 z-30 flex h-[30px] items-center border-t border-[var(--color-outline-variant)] bg-background px-4"
      >
        <div
          id="footer-inner"
          className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3"
        >
          <div id="footer-brand" className="flex items-center gap-2">
            <span
              id="footer-powered-by"
              className="text-xs whitespace-nowrap text-muted-foreground"
            >
              {t("footer.poweredBy")}
            </span>
            <img
              id="footer-logo"
              src={`${import.meta.env.BASE_URL}brand/limen.svg`}
              alt="Limen"
              title="Limen"
              className="h-4 w-auto"
            />
          </div>

          <nav
            id="footer-social-nav"
            aria-label={t("footer.social.label")}
            className="flex items-center gap-0.5"
          >
            {SOCIAL_LINKS.map(({ slug, href, labelKey }) => (
              <a
                key={slug}
                id={`footer-social-link-${slug}`}
                href={href}
                aria-label={t(labelKey)}
                title={t(labelKey)}
                className="grid size-7 place-items-center rounded-sm text-muted-foreground hover:text-primary focus-visible:outline-2 focus-visible:outline-primary"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  className="size-3.5"
                  aria-hidden="true"
                >
                  <path d={SOCIAL_ICONS[slug]} />
                </svg>
              </a>
            ))}
          </nav>
        </div>
      </footer>
    </>
  )
}
