import { useEffect, useState, type FormEvent } from "react"
import { Navigate, useLocation } from "react-router-dom"

import { Alert, AlertDescription } from "@workspace/ui/components/alert"
import { Button } from "@workspace/ui/components/button"
import {
  Card,
  CardContent,
} from "@workspace/ui/components/card"
import { Field, FieldDescription, FieldLabel } from "@workspace/ui/components/field"
import { Input } from "@workspace/ui/components/input"

import {
  MemberPageContent,
  MemberPageFrame,
  MemberPageNotice,
  MemberPageTitle,
} from "@/components/member-page"
import { useI18n } from "@/i18n"
import { ApiError, createMyInvite, getMyInvites, revokeMyInvite, type InviteCreated, type MemberInvitePage } from "@/lib/api"
import { useAdminAuth } from "@/lib/admin-auth"

export default function MyInvitesPage() {
  const { t } = useI18n()
  const { state } = useAdminAuth()
  const location = useLocation()

  if (state.status === "anonymous") {
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  return (
    <MemberPageFrame>
      <MemberPageContent className="max-w-3xl gap-5">
        <MemberPageTitle>{t("market.myInvites.title")}</MemberPageTitle>
        {state.status === "authenticated" ? (
          <InvitePage key={state.user.id} />
        ) : (
          <MemberPageNotice kind="loading">{t("market.loading")}</MemberPageNotice>
        )}
      </MemberPageContent>
    </MemberPageFrame>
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

  if (failed && !page) return <MemberPageNotice kind="error">{t("market.myInvites.loadError")}</MemberPageNotice>
  if (!page) return <MemberPageNotice kind="loading">{t("market.loading")}</MemberPageNotice>

  const full = page.limit === 0 || page.used_in_window >= page.limit
  return (
    <div className="space-y-5">
      {failed && <MemberPageNotice kind="error">{t("market.myInvites.error")}</MemberPageNotice>}
      <section aria-labelledby="member-invite-create-title" className="space-y-4 border-b pb-6">
        <header className="space-y-1">
          <h2 id="member-invite-create-title" className="text-lg font-semibold">{t("market.myInvites.inviteSomeone")}</h2>
          <p className="text-sm text-muted-foreground">
            {page.limit === 0
              ? t("market.myInvites.disabled")
              : t("market.myInvites.quota", { used: page.used_in_window, limit: page.limit })}
          </p>
        </header>
        <div className="space-y-4">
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
        </div>
      </section>

      <section className="space-y-3" aria-labelledby="member-invite-list-title">
        <h2 id="member-invite-list-title" className="m-0 text-lg font-semibold">{t("market.myInvites.history")}</h2>
        {page.items.length === 0 ? (
          <p role="status" className="m-0 text-sm text-muted-foreground">{t("market.myInvites.empty")}</p>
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
