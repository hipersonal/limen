import * as React from "react"

import { api, type ServerInfo } from "@/lib/api"

/**
 * `GET /api/server`, shared across callers.
 *
 * The response describes the whole deployment — its name, branding, cities —
 * so several unrelated parts of the page want it at once (the header wants
 * the brand, the map wants the cities). The in-flight promise is cached at
 * module scope so they make one request between them rather than one each.
 *
 * Deliberately not a context: there is no provider to forget to mount, and a
 * failed fetch is a non-event — every caller already has a fallback.
 */
let pending: Promise<ServerInfo> | null = null
let resolved: ServerInfo | null = null

export function fetchServerInfo(): Promise<ServerInfo> {
  // Not memoized past a failure: a server that was down when the page loaded
  // should be reachable again on the next mount.
  pending ??= api<ServerInfo>("/server").then(
    (info) => {
      resolved = info
      return info
    },
    (error: unknown) => {
      pending = null
      throw error
    }
  )
  return pending
}

export type ServerInfoSource = "loading" | "server" | "unavailable"

export interface ServerInfoState {
  info: ServerInfo | null
  source: ServerInfoSource
}

export function useServerInfo(): ServerInfoState {
  const [state, setState] = React.useState<ServerInfoState>(() =>
    resolved
      ? { info: resolved, source: "server" }
      : { info: null, source: "loading" }
  )

  React.useEffect(() => {
    let cancelled = false
    fetchServerInfo()
      .then((info) => {
        if (!cancelled) setState({ info, source: "server" })
      })
      .catch(() => {
        if (!cancelled) setState({ info: null, source: "unavailable" })
      })
    return () => {
      cancelled = true
    }
  }, [])

  return state
}
