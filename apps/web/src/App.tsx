import { Navigate, Route, Routes } from "react-router-dom"

import { RequireAdminAuth } from "@/lib/admin-auth"
import { AdminThemeRoot } from "@/lib/admin-theme"
import { instanceRoutes } from "@/lib/instance"
import { AdminAccountsPage } from "@/pages/admin/accounts"
import { AdminDashboardPage } from "@/pages/admin/dashboard"
import { AdminDesignBrandingPage } from "@/pages/admin/design-branding"
import { AdminDesignLayoutPage } from "@/pages/admin/design-layout"
import { AdminLayout } from "@/pages/admin/layout"
import { AdminLocalityPage } from "@/pages/admin/locality"
import { AdminLoginPage } from "@/pages/admin/login"
import { AdminRegisterPage } from "@/pages/admin/register"
import { AdminThemesPage } from "@/pages/admin/themes"
import { KitchenSinkPage } from "@/pages/kitchen-sink"
import { ListingDetailPage } from "@/pages/listing-detail"
import { HomePage } from "@/pages/home"
import { PublishPage } from "@/pages/publish"
import { VendorProfilePage } from "@/pages/vendor-profile"

export function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/listings/:slug" element={<ListingDetailPage />} />
      <Route path="/publish" element={<PublishPage />} />
      <Route path="/vendors/:slug" element={<VendorProfilePage />} />
      <Route path="/kitchen-sink" element={<KitchenSinkPage />} />

      {/* Pages a deployment adds under src/instance/routes (docs/INSTANCES.md).
          Empty in Limen itself. */}
      {instanceRoutes.map((route) => (
        <Route key={route.path} path={route.path} element={route.element} />
      ))}

      {/* Operator/admin surface (Candidate_Stack.md). ZeroOne theme scopes
          to these routes via AdminThemeRoot; the session (AuthProvider) is
          app-wide in main.tsx so the marketplace header can read it too. */}
      <Route element={<AdminThemeRoot />}>
        <Route path="/admin/login" element={<AdminLoginPage />} />
        <Route path="/admin/register" element={<AdminRegisterPage />} />
        <Route
          path="/admin"
          element={
            <RequireAdminAuth>
              <AdminLayout />
            </RequireAdminAuth>
          }
        >
          <Route index element={<AdminDashboardPage />} />
          <Route path="accounts" element={<AdminAccountsPage />} />
          <Route path="locality" element={<AdminLocalityPage />} />
          <Route path="themes" element={<AdminThemesPage />} />
          <Route path="design">
            {/* /admin/design predates the split; keep old links working. */}
            <Route index element={<Navigate to="layout" replace />} />
            <Route path="layout" element={<AdminDesignLayoutPage />} />
            <Route path="branding" element={<AdminDesignBrandingPage />} />
          </Route>
        </Route>
      </Route>
    </Routes>
  )
}
