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

import {
  MemberPageContent,
  MemberPageFrame,
  MemberPageNotice,
  MemberPageTitle,
} from "@/components/member-page"
import { useI18n } from "@/i18n"
import { getMyMobileTokens, revokeMyMobileToken, type MobileTokenSummary } from "@/lib/api"
import { useAdminAuth } from "@/lib/admin-auth"

export default function MyDevicesPage() {
  const { t } = useI18n()
  const { state } = useAdminAuth()
  const location = useLocation()

  if (state.status === "anonymous") {
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  return (
    <MemberPageFrame>
      <MemberPageContent className="max-w-3xl gap-5">
        <MemberPageTitle>{t("market.mobileSessions.title")}</MemberPageTitle>
        {state.status === "authenticated" ? (
          <MobileSessions key={state.user.id} />
        ) : (
          <MemberPageNotice kind="loading">{t("market.loading")}</MemberPageNotice>
        )}
      </MemberPageContent>
    </MemberPageFrame>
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

  if (!items && failed) return <MemberPageNotice kind="error">{t("market.mobileSessions.loadError")}</MemberPageNotice>
  if (!items) return <MemberPageNotice kind="loading">{t("market.loading")}</MemberPageNotice>

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">{t("market.mobileSessions.description")}</p>
      {failed && <MemberPageNotice kind="error">{t("market.mobileSessions.error")}</MemberPageNotice>}
      {items.length === 0 ? (
        <p role="status" className="m-0 text-sm text-muted-foreground">
          {t("market.mobileSessions.empty")}
        </p>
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
