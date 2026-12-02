import { useEffect, useState, type FormEvent } from "react"
import { Navigate, useLocation } from "react-router-dom"

import { Alert, AlertDescription } from "@workspace/ui/components/alert"
import { Button } from "@workspace/ui/components/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import { Field, FieldDescription, FieldLabel } from "@workspace/ui/components/field"
import { Input } from "@workspace/ui/components/input"

import { SiteFooter } from "@/components/site-footer"
import { SiteHeader } from "@/components/site-header"
import { useI18n } from "@/i18n"
import { ApiError, createMyInvite, getMyInvites, revokeMyInvite, type InviteCreated, type MemberInvitePage } from "@/lib/api"
import { useAdminAuth } from "@/lib/admin-auth"

export default function MyInvitesPage() {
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
        <h1 className="font-heading text-3xl font-bold">{t("market.myInvites.title")}</h1>
        {state.status === "authenticated" ? (
          <InvitePage key={state.user.id} />
        ) : (
          <p role="status">{t("market.loading")}</p>
        )}
      </main>
      <SiteFooter />
    </div>
  )
}

function InvitePage() {
  const { t, locale } = useI18n()
  const [page, setPage] = useState<MemberInvitePage | null>(null)
  const [created, setCreated] = useState<InviteCreated | null>(null)
  const [email, setEmail] = useState("")
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)

  async function refresh() {
    try {
      setPage(await getMyInvites())
      setFailed(false)
    } catch {
      setFailed(true)
    }
  }

  useEffect(() => {
    let current = true
    getMyInvites().then(
      (result) => {
        if (!current) return
        setPage(result)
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

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setFailed(false)
    setCreated(null)
    try {
      const invite = await createMyInvite(email)
      setCreated(invite)
      setEmail("")
      await refresh()
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  async function copyLink() {
    if (!created) return
    try {
      await navigator.clipboard.writeText(created.url)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      setFailed(true)
    }
  }

  async function revoke(id: string) {
    setBusy(true)
    setFailed(false)
    try {
      await revokeMyInvite(id)
      await refresh()
    } catch (error) {
      setFailed(true)
      if (error instanceof ApiError && error.status === 404) await refresh()
    } finally {
      setBusy(false)
    }
  }

  if (failed && !page) return <p role="alert">{t("market.myInvites.loadError")}</p>
  if (!page) return <p role="status">{t("market.loading")}</p>

  const full = page.limit === 0 || page.used_in_window >= page.limit
  return (
    <div className="space-y-5">
      {failed && <p role="alert" className="text-sm text-destructive">{t("market.myInvites.error")}</p>}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">{t("market.myInvites.inviteSomeone")}</CardTitle>
          <CardDescription>
            {page.limit === 0
              ? t("market.myInvites.disabled")
              : t("market.myInvites.quota", { used: page.used_in_window, limit: page.limit })}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form className="space-y-3" onSubmit={(event) => void create(event)}>
            <Field>
              <FieldLabel htmlFor="member-invite-email">{t("market.myInvites.emailLabel")}</FieldLabel>
              <Input
                id="member-invite-email"
                type="email"
                maxLength={254}
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder={t("market.myInvites.emailOptional")}
              />
              <FieldDescription>{t("market.myInvites.explanation")}</FieldDescription>
            </Field>
            <Button type="submit" disabled={busy || full}>
              {busy ? t("market.loading") : t("market.myInvites.create")}
            </Button>
          </form>
          {created && (
            <Alert>
              <AlertDescription className="space-y-3">
                <p className="m-0">{t("market.myInvites.created", { date: new Date(created.expires_at).toLocaleDateString(locale) })}</p>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input readOnly aria-label={t("market.myInvites.inviteLink")} value={created.url} onFocus={(event) => event.currentTarget.select()} />
                  <Button type="button" variant="outline" onClick={() => void copyLink()}>
                    {copied ? t("market.myInvites.copied") : t("market.myInvites.copy")}
                  </Button>
                </div>
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      <section className="space-y-3" aria-labelledby="member-invite-list-title">
        <h2 id="member-invite-list-title" className="m-0 text-lg font-semibold">{t("market.myInvites.history")}</h2>
        {page.items.length === 0 ? (
          <p role="status">{t("market.myInvites.empty")}</p>
        ) : (
          <ul className="space-y-2">
            {page.items.map((invite) => (
              <li key={invite.id}>
                <Card>
                  <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
                    <div>
                      <p className="m-0 font-medium">{invite.email || t("market.myInvites.openInvite")}</p>
                      <p className="m-0 text-sm text-muted-foreground">
                        {t(`market.myInvites.status.${invite.status}`)} · {t("market.myInvites.expiresOn", { date: new Date(invite.expires_at).toLocaleDateString(locale) })}
                      </p>
                    </div>
                    {invite.status === "pending" && (
                      <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void revoke(invite.id)}>
                        {t("market.myInvites.revoke")}
                      </Button>
                    )}
                  </CardContent>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
