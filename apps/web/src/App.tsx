import { lazy, Suspense } from "react"
import {
  Navigate,
  Route,
  Routes,
  useLocation,
  type Location,
} from "react-router-dom"

import { RequireAdminAuth } from "@/lib/admin-auth"
import { AdminThemeRoot } from "@/lib/admin-theme"
import { instanceRoutes } from "@/lib/instance"
import { AdminLayout } from "@/pages/admin/layout"
import { AdminLoginPage } from "@/pages/admin/login"
import { MemberLoginPage } from "@/pages/member-login"
import { AdminRegisterPage } from "@/pages/admin/register"
import { ListingDetailPage } from "@/pages/listing-detail"
import { HomePage } from "@/pages/home"
import { MarketInboxPage } from "@/pages/market-inbox"
import { CommunityPushPage } from "@/pages/community-push"
import { MemberAccountPage } from "@/pages/member-account"
import { VendorProfilePage } from "@/pages/vendor-profile"

const AdminAccountsPage = lazy(() =>
  import("@/pages/admin/accounts").then((module) => ({
    default: module.AdminAccountsPage,
  }))
)
const AdminCategoriesPage = lazy(() =>
  import("@/pages/admin/categories").then((module) => ({
    default: module.AdminCategoriesPage,
  }))
)
const AdminDashboardPage = lazy(() =>
  import("@/pages/admin/dashboard").then((module) => ({
    default: module.AdminDashboardPage,
  }))
)
const AdminDesignBrandingPage = lazy(() =>
  import("@/pages/admin/design-branding").then((module) => ({
    default: module.AdminDesignBrandingPage,
  }))
)
const AdminDesignLayoutPage = lazy(() =>
  import("@/pages/admin/design-layout").then((module) => ({
    default: module.AdminDesignLayoutPage,
  }))
)
const AdminLocalityPage = lazy(() =>
  import("@/pages/admin/locality").then((module) => ({
    default: module.AdminLocalityPage,
  }))
)
const AdminReportsPage = lazy(() =>
  import("@/pages/admin/reports").then((module) => ({
    default: module.AdminReportsPage,
  }))
)
const AdminMessageReportsPage = lazy(() =>
  import("@/pages/admin/message-reports").then((module) => ({
    default: module.AdminMessageReportsPage,
  }))
)
const AdminThemesPage = lazy(() =>
  import("@/pages/admin/themes").then((module) => ({
    default: module.AdminThemesPage,
  }))
)
const KitchenSinkPage = lazy(() =>
  import("@/pages/kitchen-sink").then((module) => ({
    default: module.KitchenSinkPage,
  }))
)
const MyListingsPage = lazy(() => import("@/pages/my-listings"))
const MyTransactionsPage = lazy(() => import("@/pages/my-transactions"))
const MyReportsPage = lazy(() => import("@/pages/my-reports"))
const MyInvitesPage = lazy(() => import("@/pages/my-invites"))
const MyDevicesPage = lazy(() => import("@/pages/my-devices"))
const PublishPage = lazy(() =>
  import("@/pages/publish").then((module) => ({ default: module.PublishPage }))
)

export function App() {
  const location = useLocation()
  const origin = (location.state as { listingOrigin?: Location } | null)
    ?.listingOrigin
  const showListingOverCatalog =
    /^\/listings\/[1-9]\d*\/?$/.test(location.pathname) &&
    (origin?.pathname === "/" || origin?.pathname === "/favorites")

  return (
    <Suspense>
      <div
        inert={showListingOverCatalog}
        className={showListingOverCatalog ? "invisible" : undefined}
      >
        <Routes location={showListingOverCatalog ? origin : location}>
          <Route path="/" element={<HomePage />} />
          <Route path="/login" element={<MemberLoginPage />} />
          <Route path="/listings/:slug" element={<ListingDetailPage />} />
          <Route path="/publish" element={<PublishPage />} />
          <Route path="/my-listings" element={<MyListingsPage />} />
          <Route path="/my-transactions" element={<MyTransactionsPage />} />
          <Route path="/my-reports" element={<MyReportsPage />} />
          <Route path="/my-invites" element={<MyInvitesPage />} />
          <Route path="/my-devices" element={<MyDevicesPage />} />
          <Route path="/account" element={<MemberAccountPage />} />
          <Route
            path="/exchanges"
            element={<Navigate to="/messages" replace />}
          />
          <Route path="/listings/:slug/edit" element={<PublishPage />} />
          <Route
            path="/favorites"
            element={<MarketInboxPage kind="favorites" />}
          />
          <Route
            path="/messages"
            element={<MarketInboxPage kind="messages" />}
          />
          <Route path="/opportunities" element={<CommunityPushPage />} />
          <Route path="/vendors/:slug" element={<VendorProfilePage />} />
          <Route
            path="/kitchen-sink"
            element={<Navigate to="/admin/ui-inventory" replace />}
          />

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
              path="/admin/ui-inventory"
              element={
                <RequireAdminAuth>
                  <KitchenSinkPage />
                </RequireAdminAuth>
              }
            />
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
              <Route path="categories" element={<AdminCategoriesPage />} />
              <Route path="reports" element={<AdminReportsPage />} />
              <Route
                path="message-reports"
                element={<AdminMessageReportsPage />}
              />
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
      </div>
      {showListingOverCatalog && (
        <div className="fixed inset-0 isolate z-40 overflow-y-auto bg-background">
          <Routes location={location}>
            <Route
              path="/listings/:slug"
              element={<ListingDetailPage returnToCatalog />}
            />
          </Routes>
        </div>
      )}
    </Suspense>
  )
}
