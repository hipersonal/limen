import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import {
  Bell,
  Bookmark,
  CircleHelp,
  LayoutDashboard,
  MessageSquare,
  Search,
} from "lucide-react"

import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import {
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@workspace/ui/components/sidebar"
import { cn } from "@workspace/ui/lib/utils"

import { AccountMenu } from "@/components/account-menu"
import { BrandMark } from "@/components/brand-mark"
import { LocaleMenu } from "@/components/locale-menu"
import { ThemeToggle } from "@/components/theme-toggle"
import { UserNavDrawer } from "@/components/user-nav-drawer"
import { useServerInfo } from "@/lib/use-server-info"
import { useI18n } from "@/i18n"
import { useAdminAuth } from "@/lib/admin-auth"
import {
  getUnreadMessageCount,
  UNREAD_MESSAGES_CHANGED_EVENT,
} from "@/lib/api"

interface SiteHeaderProps {
  /** Show a compact search field in the header — used to stand in for a
   *  page's own floating search bar once that scrolls out of view. */
  showSearch?: boolean
  searchQuery?: string
  onSearchQueryChange?: (query: string) => void
  /**
   * Whether this page has its own `<h1>`.
   *
   * The header's brand is the document's `<h1>` on pages whose subject IS the
   * deployment — the home feed. A listing or a vendor page is about something
   * else and names it in its own heading, so the brand steps down to a plain
   * element and the page keeps exactly one `<h1>`.
   */
  pageOwnsHeading?: boolean
}

const NAV_LINKS = [
  { key: "messages", to: "/messages", icon: MessageSquare, adminOnly: false },
  { key: "favorites", to: "/favorites", icon: Bookmark, adminOnly: false },
  { key: "wall", to: "/admin", icon: LayoutDashboard, adminOnly: true },
] as const

/**
 * Localized aria-label needs the current open state, which only exists
 * inside the SidebarProvider — so this is a child, not inline in the trigger.
 */
function HeaderSidebarTrigger() {
  const { t } = useI18n()
  const { isMobile, open, openMobile } = useSidebar()
  const isOpen = isMobile ? openMobile : open

  return (
    <SidebarTrigger
      id="header-sidebar-toggle"
      aria-label={t(isOpen ? "nav.closeMenu" : "nav.openMenu")}
    />
  )
}

function UnreadBadge({ count }: { count: number }) {
  if (count <= 0) return null
  return (
    <span
      aria-hidden="true"
      className="absolute -end-2 -top-2 grid min-h-5 min-w-5 place-items-center rounded-full bg-destructive px-1 text-[10px] leading-none font-bold text-destructive-foreground"
    >
      {count > 99 ? "99+" : count}
    </span>
  )
}

/**
 * Shared topnav (Figma "Header - TopNavBar"): brand wordmark + primary nav on
 * the left, an optional scroll-triggered search in the middle, and the
 * notification / help / theme / locale / account cluster on the right.
 */
export function SiteHeader({
  showSearch = false,
  searchQuery = "",
  onSearchQueryChange,
  pageOwnsHeading = false,
}: SiteHeaderProps) {
  const { t } = useI18n()
  const { info } = useServerInfo()
  const { state: authState } = useAdminAuth()

  // Same rule as RequireAdminAuth: any signed-in operator can open /admin.
  // Hidden while the session check is loading, so it never flashes for
  // shoppers.
  const isAdmin =
    authState.status === "authenticated" && authState.user.is_superuser
  const memberId = authState.status === "authenticated" ? authState.user.id : null
  const [unread, setUnread] = useState({ memberId: null as number | null, count: 0 })
  const unreadMessages = unread.memberId === memberId ? unread.count : 0
  const navLinks = NAV_LINKS.filter((link) => !link.adminOnly || isAdmin)

  useEffect(() => {
    if (memberId === null) {
      return
    }
    let current = true
    const refresh = () => {
      getUnreadMessageCount().then(
        ({ messages }) => {
          if (current) setUnread({ memberId, count: messages })
        },
        () => {},
      )
    }
    refresh()
    const timer = window.setInterval(refresh, 30_000)
    window.addEventListener(UNREAD_MESSAGES_CHANGED_EVENT, refresh)
    return () => {
      current = false
      window.clearInterval(timer)
      window.removeEventListener(UNREAD_MESSAGES_CHANGED_EVENT, refresh)
    }
  }, [memberId])

  const unreadLabel =
    unreadMessages === 1
      ? t("nav.unreadMessageOne", { count: unreadMessages })
      : t("nav.unreadMessages", { count: unreadMessages })
  const messagesLabel =
    unreadMessages > 0 ? `${t("nav.messages")}: ${unreadLabel}` : t("nav.messages")
  const notificationsLabel =
    unreadMessages > 0
      ? `${t("nav.notifications")}: ${unreadLabel}`
      : t("nav.notifications")

  return (
    <>
      <div aria-hidden="true" className="h-14 shrink-0" />
      <header
        id="site-header"
        className="fixed inset-x-0 top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-[var(--color-outline-variant)] bg-[var(--color-surface-container-lowest)] px-4 sm:gap-4 sm:px-6"
      >
        <div className="flex min-w-0 items-center gap-2">
          {/* Scoped to just the trigger + drawer: SidebarProvider isn't the
            page's layout root here (that's AdminLayout's job on /admin), so
            its own sizing is neutralized via `contents`. Uncontrolled
            (defaultOpen=false) — UserNavDrawer reads open state from this
            same provider via useSidebar() rather than a prop, since desktop
            (`open`) and mobile (`openMobile`) are two separate pieces of
            state and only `open` is externally controllable. */}
          <SidebarProvider defaultOpen={false} className="contents">
            <HeaderSidebarTrigger />
            <UserNavDrawer />
          </SidebarProvider>

          <div className="flex items-center gap-8">
            <Link
              id="header-logo"
              to="/"
              title={t("nav.home")}
              aria-label={info ? undefined : t("nav.home")}
              className="flex shrink-0 items-center"
            >
              {info ? (
                <BrandMark
                  name={info.name}
                  logoUrl={info.branding?.logo_url}
                  as={pageOwnsHeading ? "p" : "h1"}
                />
              ) : (
                <span aria-hidden="true" className="h-7 w-36" />
              )}
            </Link>
            <nav
              id="header-nav"
              aria-label={t("nav.brand")}
              className="hidden items-center gap-1 md:flex"
            >
              {navLinks.map(({ key, to, icon: Icon }) => (
                <Button
                  key={key}
                  id={`header-nav-${key}`}
                  variant="ghost"
                  size="icon"
                  aria-label={key === "messages" ? messagesLabel : t(`nav.${key}`)}
                  title={key === "messages" ? messagesLabel : t(`nav.${key}`)}
                  render={<Link to={to} />}
                >
                  <span className="relative inline-flex">
                    <Icon />
                    {key === "messages" && <UnreadBadge count={unreadMessages} />}
                  </span>
                </Button>
              ))}
            </nav>
          </div>
        </div>

        {/* Below `lg` there's no room between the brand/nav and the action
          cluster for the field, so it's removed from layout entirely (not just
          collapsed) — otherwise its border + padding would force overflow. */}
        <div
          id="header-search"
          className={cn(
            "hidden min-w-0 flex-1 items-center gap-2 rounded-[var(--component-search-radius)] border px-4 py-2 transition-all duration-200 lg:flex",
            showSearch
              ? "max-w-md border-[var(--color-outline-variant)] bg-[var(--color-surface-container-lowest)] opacity-100"
              : "pointer-events-none max-w-0 overflow-hidden border-transparent px-0 opacity-0"
          )}
        >
          <Search
            className="size-4 shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            id="header-search-input"
            type="search"
            placeholder={t("nav.search")}
            aria-label={t("nav.search")}
            title={t("nav.search")}
            value={searchQuery}
            onChange={(event) => onSearchQueryChange?.(event.target.value)}
            tabIndex={showSearch ? 0 : -1}
            className="h-auto border-0 bg-transparent p-0 shadow-none focus-visible:ring-0"
          />
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <Button
            id="header-notifications-button"
            variant="ghost"
            size="icon"
            aria-label={notificationsLabel}
            title={notificationsLabel}
            render={<Link to="/messages" />}
          >
            <span className="relative inline-flex">
              <Bell />
              <UnreadBadge count={unreadMessages} />
            </span>
          </Button>
          {/* Help / theme / locale are secondary: below `sm` they move into
            UserNavDrawer (see its `sm:hidden` preferences block) so the
            header keeps just notifications + account next to the logo. */}
          <Button
            id="header-help-button"
            variant="ghost"
            size="icon"
            aria-label={t("nav.help")}
            className="hidden sm:inline-flex"
          >
            <CircleHelp />
          </Button>
          <div className="hidden items-center gap-1 sm:flex">
            <ThemeToggle />
            <LocaleMenu />
          </div>
          <AccountMenu />
        </div>
      </header>
    </>
  )
}
