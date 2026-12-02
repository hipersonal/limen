import { useEffect, useState } from "react"
import { Navigate, useLocation } from "react-router-dom"

import { Button } from "@workspace/ui/components/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"

import { SiteFooter } from "@/components/site-footer"
import { SiteHeader } from "@/components/site-header"
import { useI18n } from "@/i18n"
import { getMyMobileTokens, revokeMyMobileToken, type MobileTokenSummary } from "@/lib/api"
import { useAdminAuth } from "@/lib/admin-auth"

export default function MyDevicesPage() {
  const { t } = useI18n()
  const { state } = useAdminAuth()
  const location = useLocation()

  if (state.status === "anonymous") {
    return <Navigate to="/admin/login" replace state={{ from: location }} />
  }

  return (
    <div className="flex min-h-svh flex-col">
      <SiteHeader pageOwnsHeading />
      <main className="mx-auto w-full max-w-3xl flex-1 space-y-5 p-6">
        <h1 className="font-heading text-3xl font-bold">{t("market.mobileSessions.title")}</h1>
        {state.status === "authenticated" ? (
          <MobileSessions key={state.user.id} />
        ) : (
          <p role="status">{t("market.loading")}</p>
        )}
      </main>
      <SiteFooter />
    </div>
  )
}

function MobileSessions() {
  const { t, locale } = useI18n()
  const [items, setItems] = useState<MobileTokenSummary[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [busyId, setBusyId] = useState<number | null>(null)

  useEffect(() => {
    let current = true
    getMyMobileTokens().then(
      ({ items: tokens }) => {
        if (!current) return
        setItems(tokens)
        setFailed(false)
      },
      () => {
        if (!current) return
        setFailed(true)
      },
    )
    return () => {
      current = false
    }
  }, [])

  async function revoke(id: number) {
    setBusyId(id)
    setFailed(false)
    try {
      await revokeMyMobileToken(id)
      const result = await getMyMobileTokens()
      setItems(result.items)
    } catch {
      setFailed(true)
    } finally {
      setBusyId(null)
    }
  }

  const dateTime = (value: string) =>
    new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value))

  if (!items && failed) return <p role="alert">{t("market.mobileSessions.loadError")}</p>
  if (!items) return <p role="status">{t("market.loading")}</p>

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">{t("market.mobileSessions.description")}</p>
      {failed && <p role="alert" className="text-sm text-destructive">{t("market.mobileSessions.error")}</p>}
      {items.length === 0 ? (
        <p role="status">{t("market.mobileSessions.empty")}</p>
      ) : (
        <ul className="space-y-3">
          {items.map((token) => (
            <li key={token.id}>
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">
                    {token.is_current ? t("market.mobileSessions.current") : t("market.mobileSessions.device")}
                  </CardTitle>
                  <CardDescription>
                    {t("market.mobileSessions.created", { date: dateTime(token.created_at) })}
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1 text-sm text-muted-foreground">
                    <p className="m-0">{t("market.mobileSessions.lastUsed", { date: token.last_used_at ? dateTime(token.last_used_at) : t("market.mobileSessions.notUsed") })}</p>
                    <p className="m-0">{t("market.mobileSessions.expires", { date: dateTime(token.expires_at) })}</p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busyId !== null}
                    onClick={() => void revoke(token.id)}
                  >
                    {busyId === token.id ? t("market.loading") : t("market.mobileSessions.revoke")}
                  </Button>
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
