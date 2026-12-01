import { Monitor, Moon, Sun } from "lucide-react"

import {
  ToggleGroup,
  ToggleGroupItem,
} from "@workspace/ui/components/toggle-group"

import { useTheme } from "@/components/theme-provider"
import { useI18n } from "@/i18n"

type Theme = "system" | "light" | "dark"

export function ThemeToggle() {
  const { theme, setTheme } = useTheme()
  const { t } = useI18n()

  return (
    <ToggleGroup
      value={[theme]}
      onValueChange={(value) => {
        const next = value[0] as Theme | undefined
        if (next) setTheme(next)
      }}
      aria-label={t("nav.theme")}
      variant="outline"
      spacing={0}
    >
      <ToggleGroupItem
        value="system"
        aria-label={t("nav.themeSystem")}
        title={t("nav.themeSystem")}
      >
        <Monitor />
      </ToggleGroupItem>
      <ToggleGroupItem
        value="light"
        aria-label={t("nav.themeLight")}
        title={t("nav.themeLight")}
      >
        <Sun />
      </ToggleGroupItem>
      <ToggleGroupItem
        value="dark"
        aria-label={t("nav.themeDark")}
        title={t("nav.themeDark")}
      >
        <Moon />
      </ToggleGroupItem>
    </ToggleGroup>
  )
}
