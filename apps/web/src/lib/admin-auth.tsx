/* eslint-disable react-refresh/only-export-components */
import * as React from "react"
import { Navigate, useLocation } from "react-router-dom"

import { Skeleton } from "@workspace/ui/components/skeleton"

import { api, ApiError, type AdminUser } from "@/lib/api"

type AuthState =
  | { status: "loading" }
  | { status: "anonymous" }
  | { status: "authenticated"; user: AdminUser }

interface AuthContextValue {
  state: AuthState
  setUser: (user: AdminUser) => void
  logout: () => Promise<void>
}

const AuthContext = React.createContext<AuthContextValue | undefined>(undefined)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = React.useState<AuthState>({ status: "loading" })
  // StrictMode mounts effects twice; both calls are idempotent GETs, the
  // guard just avoids a redundant round-trip.
  const bootstrapped = React.useRef(false)

  React.useEffect(() => {
    if (bootstrapped.current) return
    bootstrapped.current = true
    ;(async () => {
      try {
        await api("/auth/csrf")
        const { user } = await api<{ user: AdminUser }>("/auth/me")
        setState({ status: "authenticated", user })
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          setState({ status: "anonymous" })
        } else {
          // API unreachable — treat as anonymous so the login page can show
          // a connection error on submit instead of hanging on a skeleton.
          setState({ status: "anonymous" })
        }
      }
    })()
  }, [])

  const value = React.useMemo<AuthContextValue>(
    () => ({
      state,
      setUser: (user) => setState({ status: "authenticated", user }),
      logout: async () => {
        await api("/auth/logout", { method: "POST" })
        setState({ status: "anonymous" })
      },
    }),
    [state]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAdminAuth() {
  const context = React.useContext(AuthContext)
  if (context === undefined) {
    throw new Error("useAdminAuth must be used within AuthProvider")
  }
  return context
}

export function RequireAdminAuth({ children }: { children: React.ReactNode }) {
  const { state } = useAdminAuth()
  const location = useLocation()

  if (state.status === "loading") {
    return (
      <div className="flex min-h-svh flex-col gap-4 p-8">
        <Skeleton className="h-16 w-full" />
        <div className="flex flex-1 gap-4">
          <Skeleton className="h-full w-64" />
          <Skeleton className="h-full flex-1" />
        </div>
      </div>
    )
  }
  if (state.status === "anonymous") {
    return <Navigate to="/admin/login" replace state={{ from: location }} />
  }
  if (!state.user.is_superuser) return <Navigate to="/" replace />
  return children
}
