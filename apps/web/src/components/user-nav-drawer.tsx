import { Link } from "react-router-dom"
import {
  CircleHelp,
  LogOut,
  MoreHorizontal,
  Rocket,
  Settings,
} from "lucide-react"

import { Button } from "@workspace/ui/components/button"
import { IdentitySummary } from "@workspace/ui/components/identity-summary"
import { Separator } from "@workspace/ui/components/separator"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@workspace/ui/components/sheet"
import {
  sidebarMenuButtonVariants,
  useSidebar,
} from "@workspace/ui/components/sidebar"
import { cn } from "@workspace/ui/lib/utils"

import { CATEGORY_ICON_MAP } from "@/components/category-icons"
import { LocaleMenu } from "@/components/locale-menu"
import { ThemeToggle } from "@/components/theme-toggle"
import { CATEGORIES } from "@/data/categories"
import { DEMO_USER } from "@/data/demo-user"
import { useI18n } from "@/i18n"

/** Shared row visual language with AdminSidebar's SidebarMenuButton rows —
 *  see sidebarMenuButtonVariants (packages/ui/src/components/sidebar.tsx).
 *  This drawer can't use SidebarMenuButton itself (it calls useSidebar(),
 *  which throws outside a SidebarProvider), so it reuses just the variants. */
const navRowClassName = cn(
  sidebarMenuButtonVariants({ size: "default" }),
  "justify-start"
)

/** Sidebar nav shortcuts (Figma "SideNavBar"): a subset of the full category
 *  list, matched by slug so it stays in sync with data/categories.ts. */
const SHORTCUT_SLUGS = ["services", "food", "goods", "home", "jobs"]

/**
 * Account/quick-nav drawer (Figma "SideNavBar (Contextual logic)"): user
 * greeting, publish CTA, category shortcuts, settings + logout. Triggered
 * from the header's toggle button — see site-header.tsx. Must be rendered
 * inside the same SidebarProvider as that trigger: reads open state from
 * useSidebar() rather than its own prop, because SidebarProvider tracks
 * desktop (`open`) and mobile (`openMobile`) as two separate pieces of
 * state — only `open` is externally controllable, so a drawer that wants
 * to work on both needs to read whichever one is actually active itself,
 * the same way `<Sidebar>` does internally.
 */
export function UserNavDrawer() {
  const { t } = useI18n()
  const { isMobile, open, setOpen, openMobile, setOpenMobile } = useSidebar()
  const isOpen = isMobile ? openMobile : open
  const setIsOpen = isMobile ? setOpenMobile : setOpen
  // Explicit, not derived: the displayed "name" below is a full greeting
  // sentence ("Hola, Roberto"), which IdentitySummary's derivation can't
  // turn into correct initials on its own.
  const initials = DEMO_USER.name.slice(0, 2).toUpperCase()
  // Ordered by SHORTCUT_SLUGS (Figma's order), not CATEGORIES' order.
  const shortcuts = SHORTCUT_SLUGS.map((slug) =>
    CATEGORIES.find((category) => category.slug === slug)
  ).filter((category) => category !== undefined)

  return (
    <Sheet open={isOpen} onOpenChange={setIsOpen}>
      <SheetContent
        id="user-nav-drawer"
        side="left"
        className="gap-0 overflow-y-auto"
      >
        <SheetHeader>
          <SheetTitle className="sr-only">{t("nav.drawer.title")}</SheetTitle>
          <SheetDescription className="sr-only">
            {t("nav.drawer.description")}
          </SheetDescription>
          <IdentitySummary
            id="user-nav-drawer-profile"
            avatarSize="lg"
            initials={initials}
            name={t("nav.drawer.greeting", { name: DEMO_USER.name })}
            secondaryLine={t(DEMO_USER.subtitleKey)}
          />

          <Button
            id="user-nav-drawer-publish-button"
            className="mt-4 w-full gap-1.5"
          >
            {t("nav.publish")}
            <Rocket aria-hidden="true" />
          </Button>
        </SheetHeader>

        <nav
          id="user-nav-drawer-shortcuts"
          aria-label={t("home.categoriesHeading")}
          className="flex flex-col gap-1 px-6"
        >
          {shortcuts.map((category) => {
            const Icon = CATEGORY_ICON_MAP[category.slug]
            return (
              <Link
                key={category.slug}
                id={`user-nav-drawer-shortcut-${category.slug}`}
                to={category.href}
                className={cn(navRowClassName, "no-underline")}
              >
                {Icon ? <Icon aria-hidden="true" /> : null}
                <span>{t(category.labelKey)}</span>
              </Link>
            )
          })}
          <Link
            id="user-nav-drawer-shortcut-others"
            to="/"
            className={cn(navRowClassName, "no-underline")}
          >
            <MoreHorizontal aria-hidden="true" />
            <span>{t("nav.drawer.others")}</span>
          </Link>
        </nav>

        <Separator className="mt-4" />

        <SheetFooter>
          {/* The header drops help / theme / locale below `sm` to stay within
              the viewport; they live here instead so nothing becomes
              unreachable on phones. Ids are distinct from the header's
              because both copies stay in the DOM. */}
          <div
            id="user-nav-drawer-preferences"
            className="flex flex-col gap-2 sm:hidden"
          >
            <div className="flex items-center justify-between gap-2 px-3 text-sm">
              <span>{t("nav.theme")}</span>
              <ThemeToggle />
            </div>
            <div className="flex items-center justify-between gap-2 px-3 text-sm">
              <span>{t("nav.language")}</span>
              <LocaleMenu id="user-nav-drawer-locale-button" />
            </div>
            <Link
              id="user-nav-drawer-help-link"
              to="#"
              className={cn(navRowClassName, "no-underline")}
            >
              <CircleHelp aria-hidden="true" />
              <span>{t("nav.help")}</span>
            </Link>
            <Separator />
          </div>
          <Link
            id="user-nav-drawer-settings-link"
            to="#"
            className={cn(navRowClassName, "no-underline")}
          >
            <Settings aria-hidden="true" />
            <span>{t("nav.drawer.settings")}</span>
          </Link>
          <Link
            id="user-nav-drawer-logout-link"
            to="#"
            className={cn(navRowClassName, "text-destructive no-underline")}
          >
            <LogOut aria-hidden="true" />
            <span>{t("nav.drawer.logout")}</span>
          </Link>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
