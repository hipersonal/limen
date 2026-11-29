import { Outlet } from "react-router-dom"

import { SidebarInset, SidebarProvider } from "@workspace/ui/components/sidebar"

import { AdminSidebar } from "@/components/admin/admin-sidebar"
import { AdminTopbar } from "@/components/admin/admin-topbar"

/**
 * Admin shell: fixed sidebar (280px, 64px icon rail per DESIGN.md) + 64px
 * topbar + fluid content capped at DESIGN.md's container-max.
 */
export function AdminLayout() {
  return (
    <div
      id="admin-layout-root"
      className="bg-background font-sans text-[length:var(--typography-body-medium-size)] leading-[var(--typography-body-medium-line-height)] text-foreground antialiased"
    >
      <SidebarProvider
        id="admin-layout-sidebar-provider"
        style={
          {
            "--sidebar-width": "17.5rem",
            "--sidebar-width-icon": "4rem",
          } as React.CSSProperties
        }
      >
        <AdminSidebar />
        <SidebarInset id="admin-layout-sidebar-inset">
          <AdminTopbar />
          <main
            id="admin-layout-main"
            className="mx-auto w-full max-w-[90rem] flex-1 p-8 max-md:p-4"
          >
            <Outlet />
          </main>
        </SidebarInset>
      </SidebarProvider>
    </div>
  )
}
