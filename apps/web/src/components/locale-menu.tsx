import { Languages } from "lucide-react"

import { Button } from "@workspace/ui/components/button"

import { localeName, useI18n } from "@/i18n"

export function LocaleMenu({ id = "locale-menu-button" }: { id?: string }) {
  const { locale, setLocale, available, t } = useI18n()
  const next = available.find((code) => code !== locale) ?? locale

  return (
    <Button
      id={id}
      variant="ghost"
      size="sm"
      aria-label={`${locale.toUpperCase()}. ${t("nav.language")}: ${localeName(next)}`}
      className="gap-1.5"
      onClick={() => setLocale(next)}
    >
      <Languages />
      {locale.toUpperCase()}
    </Button>
  )
}
