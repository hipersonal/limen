import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@workspace/ui/components/toggle-group"

import { useAdminTheme, type AdminTheme } from "@/lib/admin-theme"
import { useI18n } from "@/i18n"

/** Theme picker (wireframe "Themes" nav item). Selection persists in
 *  localStorage; ZeroOne is light-only for now. */
export function AdminThemesPage() {
  const { t } = useI18n()
  const { theme, setTheme } = useAdminTheme()

  return (
    <div id="admin-themes-page" className="flex flex-col gap-6">
      <h1
        id="themes-page-title"
        className="m-0 font-heading text-[length:var(--typography-display-small-size)] leading-[var(--typography-display-small-line-height)] font-bold"
      >
        {t("admin.themes.title")}
      </h1>
      <Card id="themes-panel-card" className="max-w-xl">
        <CardHeader id="themes-panel-card-header">
          <CardTitle
            id="themes-panel-card-title"
            className="font-heading text-[length:var(--typography-heading-medium-size)] font-semibold"
          >
            {t("admin.themes.panelTheme")}
          </CardTitle>
          <CardDescription id="themes-panel-card-description">
            {t("admin.themes.description")}
          </CardDescription>
        </CardHeader>
        <CardContent id="themes-panel-card-content">
          <ToggleGroup
            id="themes-toggle-group"
            value={[theme]}
            onValueChange={(value) => {
              const next = value[0] as AdminTheme | undefined
              if (next) setTheme(next)
            }}
            variant="outline"
            spacing={0}
            aria-label={t("admin.themes.panelTheme")}
          >
            <ToggleGroupItem id="themes-toggle-zero-one" value="zero-one">
              {t("admin.themes.zeroOne")}
            </ToggleGroupItem>
            <ToggleGroupItem id="themes-toggle-limen" value="limen">
              {t("admin.themes.limen")}
            </ToggleGroupItem>
          </ToggleGroup>
          <p
            id="themes-light-only-note"
            className="mt-3 mb-0 text-[length:var(--typography-label-small-size)] text-muted-foreground"
          >
            {t("admin.themes.lightOnlyNote")}
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
