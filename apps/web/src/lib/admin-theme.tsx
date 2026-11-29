/* eslint-disable react-refresh/only-export-components */
import * as React from "react"
import { Outlet } from "react-router-dom"

/**
 * Admin theme scoping. The attribute must live on <html> — Base UI dialogs,
 * tooltips and menus portal to document.body, so a wrapper div would leave
 * popups unthemed. The [data-limen-theme="zero-one"] block is emitted LAST in
 * tokens.css, so ZeroOne (light-only) deterministically wins over .dark.
 * Unmount cleanup restores the marketplace default when leaving /admin*.
 */

export type AdminTheme = "zero-one" | "limen"

const STORAGE_KEY = "admin-theme"
const DEFAULT_THEME: AdminTheme = "zero-one"

interface AdminThemeContextValue {
  theme: AdminTheme
  setTheme: (theme: AdminTheme) => void
}

const AdminThemeContext = React.createContext<
  AdminThemeContextValue | undefined
>(undefined)

export function AdminThemeRoot() {
  const [theme, setThemeState] = React.useState<AdminTheme>(() => {
    const stored = localStorage.getItem(STORAGE_KEY)
    return stored === "limen" || stored === "zero-one" ? stored : DEFAULT_THEME
  })

  React.useLayoutEffect(() => {
    const root = document.documentElement
    if (theme === "zero-one") {
      root.setAttribute("data-limen-theme", "zero-one")
    } else {
      root.removeAttribute("data-limen-theme")
    }
    return () => root.removeAttribute("data-limen-theme")
  }, [theme])

  const value = React.useMemo<AdminThemeContextValue>(
    () => ({
      theme,
      setTheme: (next) => {
        localStorage.setItem(STORAGE_KEY, next)
        setThemeState(next)
      },
    }),
    [theme]
  )

  return (
    <AdminThemeContext.Provider value={value}>
      <Outlet />
    </AdminThemeContext.Provider>
  )
}

export function useAdminTheme() {
  const context = React.useContext(AdminThemeContext)
  if (context === undefined) {
    throw new Error("useAdminTheme must be used within AdminThemeRoot")
  }
  return context
}
