import { Link } from "react-router-dom"

import { SOCIAL_LINKS } from "@/data/social-links"
import { useI18n } from "@/i18n"

/** Shared page footer (Figma "Footer"): "Powered by Limen" + social links. */
export function SiteFooter() {
  const { t } = useI18n()

  return (
    <footer
      id="site-footer"
      className="border-t border-[var(--color-outline-variant)] px-6 py-8"
    >
      <div
        id="footer-inner"
        className="mx-auto flex w-full max-w-6xl flex-wrap items-start gap-x-12 gap-y-6"
      >
        <div id="footer-brand" className="flex flex-col gap-2">
          <span
            id="footer-powered-by"
            className="text-[length:var(--typography-label-small-size)] leading-[var(--typography-label-small-line-height)] font-semibold text-foreground"
          >
            {t("footer.poweredBy")}
          </span>
          <img
            id="footer-logo"
            // Root-absolute would resolve against the domain root rather than
            // the deploy base — BASE_URL already carries its trailing slash.
            src={`${import.meta.env.BASE_URL}brand/limen.svg`}
            alt="Limen"
            className="h-8 w-auto"
          />
        </div>

        <nav
          id="footer-social-nav"
          aria-label={t("footer.social.label")}
          className="flex flex-col gap-2"
        >
          {SOCIAL_LINKS.map((link) => (
            <Link
              key={link.slug}
              id={`footer-social-link-${link.slug}`}
              to={link.href}
              className="text-[length:var(--typography-body-medium-size)] leading-[var(--typography-body-medium-line-height)] text-foreground underline underline-offset-2 hover:text-primary"
            >
              {t(link.labelKey)}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  )
}
