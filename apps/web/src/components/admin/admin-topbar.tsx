import { Bell, Plus, Search, Settings } from "lucide-react"

import { Button } from "@workspace/ui/components/button"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@workspace/ui/components/input-group"
import { Separator } from "@workspace/ui/components/separator"
import { SidebarTrigger } from "@workspace/ui/components/sidebar"

import { LocaleMenu } from "@/components/locale-menu"
import { useI18n } from "@/i18n"

/** Wireframe topbar: search field, bell with unread dot, settings, Create New. */
export function AdminTopbar() {
  const { t } = useI18n()

  return (
    <header
      id="admin-topbar"
      className="flex h-16 shrink-0 items-center gap-3 border-b bg-[var(--color-surface-container-lowest)] px-4"
    >
      <SidebarTrigger
        id="admin-topbar-sidebar-trigger"
        aria-label={t("admin.nav.toggleSidebar")}
      />
      <Separator orientation="vertical" className="h-6" />
      <InputGroup id="admin-topbar-search" className="max-w-md flex-1">
        <InputGroupAddon>
          <Search aria-hidden="true" />
        </InputGroupAddon>
        <InputGroupInput
          id="admin-topbar-search-input"
          type="search"
          placeholder={t("admin.nav.search")}
          aria-label={t("admin.nav.search")}
        />
      </InputGroup>
      <div
        id="admin-topbar-actions"
        className="ms-auto flex items-center gap-1.5"
      >
        <Button
          id="admin-topbar-notifications-button"
          variant="ghost"
          size="icon"
          aria-label={t("admin.nav.notifications")}
          className="relative"
        >
          <Bell />
          <span className="absolute end-2 top-2 size-1.5 rounded-full bg-destructive" />
        </Button>
        <Button
          id="admin-topbar-settings-button"
          variant="ghost"
          size="icon"
          aria-label={t("admin.nav.settings")}
        >
          <Settings />
        </Button>
        <LocaleMenu />
        <Button id="admin-topbar-create-button" className="ms-1.5">
          <Plus />
          {t("admin.nav.createNew")}
        </Button>
      </div>
    </header>
  )
}
