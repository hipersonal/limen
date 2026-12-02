import { Link, useLocation } from "react-router-dom"

import { Button } from "@workspace/ui/components/button"
import { IdentitySummary } from "@workspace/ui/components/identity-summary"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@workspace/ui/components/sheet"
import { useSidebar } from "@workspace/ui/components/sidebar"

import { LocaleMenu } from "@/components/locale-menu"
import { ThemeToggle } from "@/components/theme-toggle"
import { useI18n } from "@/i18n"
import { useAdminAuth } from "@/lib/admin-auth"

export function UserNavDrawer() {
  const { t } = useI18n()
  const location = useLocation()
  const { state, logout } = useAdminAuth()
  const { isMobile, open, setOpen, openMobile, setOpenMobile } = useSidebar()
  const isOpen = isMobile ? openMobile : open
  const setIsOpen = isMobile ? setOpenMobile : setOpen
  const user = state.status === "authenticated" ? state.user : null

  return (
    <Sheet open={isOpen} onOpenChange={setIsOpen}>
      <SheetContent
        id="user-nav-drawer"
        side="left"
        className="overflow-y-auto"
      >
        <SheetHeader>
          <SheetTitle>{t("nav.drawer.title")}</SheetTitle>
          <SheetDescription className="sr-only">
            {t("nav.drawer.description")}
          </SheetDescription>
          {user && (
            <IdentitySummary
              name={user.name || user.username}
              avatarSize="lg"
            />
          )}
        </SheetHeader>
        <nav className="flex flex-col gap-3 px-6">
          <Link to="/publish" onClick={() => setIsOpen(false)}>
            {t("nav.publish")}
          </Link>
          <Link to="/favorites" onClick={() => setIsOpen(false)}>
            {t("nav.favorites")}
          </Link>
          {user && (
            <Link to="/my-reports" onClick={() => setIsOpen(false)}>
              {t("market.myReports.title")}
            </Link>
          )}
          {user && (
            <Link to="/my-invites" onClick={() => setIsOpen(false)}>
              {t("market.myInvites.title")}
            </Link>
          )}
          {user && (
            <Link to="/my-devices" onClick={() => setIsOpen(false)}>
              {t("market.mobileSessions.title")}
            </Link>
          )}
          <Link to="/messages" onClick={() => setIsOpen(false)}>
            {t("nav.messages")}
          </Link>
          {user && (
            <Link to="/opportunities" onClick={() => setIsOpen(false)}>
              {t("nav.opportunities")}
            </Link>
          )}
          {user && (
            <Link to="/exchanges" onClick={() => setIsOpen(false)}>
              {t("market.barterExchanges")}
            </Link>
          )}
          {state.status === "anonymous" && (
            <Link
              to="/admin/login"
              state={{ from: location }}
              onClick={() => setIsOpen(false)}
            >
              {t("market.signIn")}
            </Link>
          )}
        </nav>
        <SheetFooter>
          <div className="flex gap-2 sm:hidden">
            <ThemeToggle />
            <LocaleMenu id="user-nav-drawer-locale-button" />
          </div>
          {user && (
            <Button variant="outline" onClick={() => void logout()}>
              {t("nav.drawer.logout")}
            </Button>
          )}
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
