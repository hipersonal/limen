import { SidebarTrigger } from "@workspace/ui/components/sidebar"

import { LocaleMenu } from "@/components/locale-menu"
import { useI18n } from "@/i18n"

export function AdminTopbar() {
  const { t } = useI18n()

  return (
    <header
      id="admin-topbar"
      className="flex h-16 shrink-0 items-center justify-between gap-3 border-b bg-[var(--color-surface-container-lowest)] px-4"
    >
      <SidebarTrigger
        id="admin-topbar-sidebar-trigger"
        aria-label={t("admin.nav.toggleSidebar")}
      />
      <LocaleMenu />
    </header>
  )
}
