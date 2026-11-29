import * as React from "react"

import { api, type AdminUser } from "@/lib/api"

export type Session =
  | { status: "loading" }
  | { status: "anonymous" }
  | { status: "signed-in"; user: AdminUser }

/**
 * The browser's session, for the public pages that need one (publishing).
 * `AuthProvider` only wraps /admin*, so this asks the server directly:
 * GET /auth/csrf seeds the token cookie that writes send back, and
 * GET /auth/me answers 401 for an anonymous visitor.
 */
export function useSession(): Session {
  const [session, setSession] = React.useState<Session>({ status: "loading" })

  React.useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        await api("/auth/csrf")
        const { user } = await api<{ user: AdminUser }>("/auth/me")
        if (!cancelled) setSession({ status: "signed-in", user })
      } catch {
        // An unreachable API is treated like anonymous: the sign-in page
        // reports the connection problem when it is tried.
        if (!cancelled) setSession({ status: "anonymous" })
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  return session
}
