import {
  Boxes,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  MapPin,
  MoreVertical,
  Palette,
  PencilRuler,
  Puzzle,
  Users,
  UsersRound,
  Wrench,
} from "lucide-react"
import { Link, useLocation, useNavigate } from "react-router-dom"

import { Button } from "@workspace/ui/components/button"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@workspace/ui/components/collapsible"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu"
import { IdentitySummary } from "@workspace/ui/components/identity-summary"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from "@workspace/ui/components/sidebar"

import { useAdminAuth } from "@/lib/admin-auth"
import { useI18n } from "@/i18n"

/**
 * Wireframe: Figma "Mockups ADMIN" 108:666 — brand header, main nav with
 * collapsible Categories/Communities groups + count badges, SYSTEM CONFIG
 * group, user card + logout footer. Categories/Communities/Plugins/Tools are
 * dummy nav (wireframe fidelity); Dashboard/Accounts/Locality/Themes/Design
 * are real routes.
 */
/** Children of the Design entry (/admin/design/*). */
const DESIGN_SECTIONS = [
  {
    id: "layout",
    path: "/admin/design/layout",
    labelKey: "admin.nav.designLayout",
  },
  {
    id: "branding",
    path: "/admin/design/branding",
    labelKey: "admin.nav.designBranding",
  },
]

export function AdminSidebar() {
  const { t } = useI18n()
  const { state, logout } = useAdminAuth()
  const location = useLocation()
  const navigate = useNavigate()

  const user = state.status === "authenticated" ? state.user : null
  const displayName = user?.name || user?.username || ""

  async function handleLogout() {
    await logout()
    navigate("/admin/login", { replace: true })
  }

  return (
    <Sidebar id="admin-sidebar" collapsible="icon">
      <SidebarHeader id="admin-sidebar-header">
        <div
          id="admin-sidebar-brand"
          className="flex items-center gap-2 px-2 py-1.5"
        >
          <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <LayoutDashboard className="size-4" />
          </div>
          <div className="flex flex-col overflow-hidden group-data-[collapsible=icon]:hidden">
            <span className="truncate font-heading text-[length:var(--typography-heading-small-size)] font-semibold text-primary">
              {t("admin.nav.brand")}
            </span>
            <span className="truncate text-[length:var(--type-size-xs)] font-semibold tracking-[var(--type-tracking-wider)] text-muted-foreground uppercase">
              {t("admin.nav.brandSub")}
            </span>
          </div>
        </div>
      </SidebarHeader>

      <SidebarContent id="admin-sidebar-content">
        <SidebarGroup id="admin-sidebar-main-group">
          <SidebarGroupContent>
            <SidebarMenu id="admin-sidebar-main-menu">
              <SidebarMenuItem>
                <SidebarMenuButton
                  id="admin-sidebar-nav-dashboard"
                  render={<Link to="/admin" />}
                  isActive={location.pathname === "/admin"}
                  tooltip={t("admin.nav.dashboard")}
                  className="relative data-active:before:absolute data-active:before:inset-y-1 data-active:before:start-0 data-active:before:w-0.5 data-active:before:rounded-full data-active:before:bg-primary"
                >
                  <LayoutDashboard />
                  <span>{t("admin.nav.dashboard")}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>

              <Collapsible defaultOpen className="group/collapsible">
                <SidebarMenuItem>
                  <CollapsibleTrigger
                    render={
                      <SidebarMenuButton
                        id="admin-sidebar-categories-trigger"
                        tooltip={t("admin.nav.categories")}
                      >
                        <Boxes />
                        <span>{t("admin.nav.categories")}</span>
                        <ChevronDown className="ms-auto transition-transform group-data-[panel-open]/collapsible:rotate-180" />
                      </SidebarMenuButton>
                    }
                  />
                  <SidebarMenuBadge
                    id="admin-sidebar-categories-badge"
                    className="me-6"
                  >
                    12
                  </SidebarMenuBadge>
                  <CollapsibleContent>
                    <SidebarMenuSub id="admin-sidebar-categories-submenu">
                      <SidebarMenuSubItem>
                        <SidebarMenuSubButton id="admin-sidebar-categories-services">
                          <span>{t("category.services")}</span>
                        </SidebarMenuSubButton>
                      </SidebarMenuSubItem>
                      <SidebarMenuSubItem>
                        <SidebarMenuSubButton id="admin-sidebar-categories-goods">
                          <span>{t("category.goods")}</span>
                        </SidebarMenuSubButton>
                      </SidebarMenuSubItem>
                    </SidebarMenuSub>
                  </CollapsibleContent>
                </SidebarMenuItem>
              </Collapsible>

              <Collapsible className="group/collapsible">
                <SidebarMenuItem>
                  <CollapsibleTrigger
                    render={
                      <SidebarMenuButton
                        id="admin-sidebar-communities-trigger"
                        tooltip={t("admin.nav.communities")}
                      >
                        <UsersRound />
                        <span>{t("admin.nav.communities")}</span>
                        <ChevronDown className="ms-auto transition-transform group-data-[panel-open]/collapsible:rotate-180" />
                      </SidebarMenuButton>
                    }
                  />
                  <SidebarMenuBadge
                    id="admin-sidebar-communities-badge"
                    className="me-6"
                  >
                    5
                  </SidebarMenuBadge>
                  <CollapsibleContent>
                    <SidebarMenuSub id="admin-sidebar-communities-submenu">
                      <SidebarMenuSubItem>
                        <SidebarMenuSubButton id="admin-sidebar-communities-1">
                          <span>{t("admin.nav.community")} 1</span>
                        </SidebarMenuSubButton>
                      </SidebarMenuSubItem>
                      <SidebarMenuSubItem>
                        <SidebarMenuSubButton id="admin-sidebar-communities-2">
                          <span>{t("admin.nav.community")} 2</span>
                        </SidebarMenuSubButton>
                      </SidebarMenuSubItem>
                    </SidebarMenuSub>
                  </CollapsibleContent>
                </SidebarMenuItem>
              </Collapsible>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup id="admin-sidebar-system-group">
          <SidebarGroupLabel id="admin-sidebar-system-label">
            {t("admin.nav.systemConfig")}
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu id="admin-sidebar-system-menu">
              <SidebarMenuItem>
                <SidebarMenuButton
                  id="admin-sidebar-nav-accounts"
                  render={<Link to="/admin/accounts" />}
                  isActive={location.pathname === "/admin/accounts"}
                  tooltip={t("admin.nav.accounts")}
                  className="relative data-active:before:absolute data-active:before:inset-y-1 data-active:before:start-0 data-active:before:w-0.5 data-active:before:rounded-full data-active:before:bg-primary"
                >
                  <Users />
                  <span>{t("admin.nav.accounts")}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton
                  id="admin-sidebar-nav-locality"
                  render={<Link to="/admin/locality" />}
                  isActive={location.pathname === "/admin/locality"}
                  tooltip={t("admin.nav.locality")}
                  className="relative data-active:before:absolute data-active:before:inset-y-1 data-active:before:start-0 data-active:before:w-0.5 data-active:before:rounded-full data-active:before:bg-primary"
                >
                  <MapPin />
                  <span>{t("admin.nav.locality")}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton
                  id="admin-sidebar-nav-plugins"
                  tooltip={t("admin.nav.plugins")}
                >
                  <Puzzle />
                  <span>{t("admin.nav.plugins")}</span>
                </SidebarMenuButton>
                <SidebarMenuBadge
                  id="admin-sidebar-plugins-badge"
                  className="bg-[var(--color-tertiary)] text-[var(--color-on-tertiary)]"
                >
                  3
                </SidebarMenuBadge>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton
                  id="admin-sidebar-nav-themes"
                  render={<Link to="/admin/themes" />}
                  isActive={location.pathname === "/admin/themes"}
                  tooltip={t("admin.nav.themes")}
                  className="relative data-active:before:absolute data-active:before:inset-y-1 data-active:before:start-0 data-active:before:w-0.5 data-active:before:rounded-full data-active:before:bg-primary"
                >
                  <Palette />
                  <span>{t("admin.nav.themes")}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <Collapsible
                defaultOpen={location.pathname.startsWith("/admin/design")}
                className="group/collapsible"
              >
                <SidebarMenuItem>
                  <CollapsibleTrigger
                    render={
                      <SidebarMenuButton
                        id="admin-sidebar-design-trigger"
                        tooltip={t("admin.nav.design")}
                      >
                        <PencilRuler />
                        <span>{t("admin.nav.design")}</span>
                        <ChevronDown className="ms-auto transition-transform group-data-[panel-open]/collapsible:rotate-180" />
                      </SidebarMenuButton>
                    }
                  />
                  <CollapsibleContent>
                    <SidebarMenuSub id="admin-sidebar-design-submenu">
                      {DESIGN_SECTIONS.map((section) => (
                        <SidebarMenuSubItem key={section.path}>
                          <SidebarMenuSubButton
                            id={`admin-sidebar-nav-design-${section.id}`}
                            render={<Link to={section.path} />}
                            isActive={location.pathname === section.path}
                          >
                            <span>{t(section.labelKey)}</span>
                          </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                      ))}
                    </SidebarMenuSub>
                  </CollapsibleContent>
                </SidebarMenuItem>
              </Collapsible>
              <SidebarMenuItem>
                <SidebarMenuButton
                  id="admin-sidebar-nav-tools"
                  tooltip={t("admin.nav.tools")}
                >
                  <Wrench />
                  <span>{t("admin.nav.tools")}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter id="admin-sidebar-footer">
        <div
          id="admin-sidebar-user"
          className="flex items-center gap-2 px-2 py-1.5 group-data-[collapsible=icon]:px-0"
        >
          <IdentitySummary
            id="admin-sidebar-user-summary"
            className="min-w-0 flex-1"
            name={displayName}
            secondaryLine={
              user?.is_superuser
                ? t("admin.nav.roleSuperuser")
                : t("admin.nav.roleMember")
            }
            textClassName="group-data-[collapsible=icon]:hidden"
          />
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  id="admin-sidebar-user-menu-trigger"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t("admin.nav.userMenu")}
                  className="group-data-[collapsible=icon]:hidden"
                >
                  <MoreVertical />
                </Button>
              }
            />
            <DropdownMenuContent
              id="admin-sidebar-user-menu-content"
              side="top"
              align="end"
            >
              <DropdownMenuItem
                id="admin-sidebar-user-menu-logout"
                onClick={() => void handleLogout()}
              >
                <LogOut />
                {t("admin.nav.logout")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <Button
          id="admin-sidebar-logout-button"
          variant="outline"
          className="text-destructive group-data-[collapsible=icon]:hidden"
          onClick={() => void handleLogout()}
        >
          <LogOut />
          {t("admin.nav.logout")}
        </Button>
      </SidebarFooter>
    </Sidebar>
  )
}
