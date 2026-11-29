import * as React from "react"
import { useSearchParams } from "react-router-dom"

import { Alert, AlertDescription } from "@workspace/ui/components/alert"
import { Button } from "@workspace/ui/components/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@workspace/ui/components/field"
import { Input } from "@workspace/ui/components/input"
import { Skeleton } from "@workspace/ui/components/skeleton"

import { TotpEnrollment } from "@/components/admin/totp-enrollment"
import { api, ApiError } from "@/lib/api"
import { useI18n } from "@/i18n"

type TokenState =
  | { status: "checking" }
  | { status: "invalid"; reason: string }
  | { status: "valid"; email: string | null }

/** t() echoes the key when a translation is missing; fall back gracefully. */
function translated(
  t: (key: string) => string,
  key: string,
  fallback: string
): string {
  const value = t(key)
  return value === key ? fallback : value
}

export function AdminRegisterPage() {
  const { t } = useI18n()
  const [params] = useSearchParams()
  const token = params.get("token") ?? ""

  const [tokenState, setTokenState] = React.useState<TokenState>({
    status: "checking",
  })
  const [name, setName] = React.useState("")
  const [email, setEmail] = React.useState("")
  const [password, setPassword] = React.useState("")
  const [confirm, setConfirm] = React.useState("")
  const [error, setError] = React.useState<string | null>(null)
  const [submitting, setSubmitting] = React.useState(false)
  const [registered, setRegistered] = React.useState(false)
  const checked = React.useRef(false)

  React.useEffect(() => {
    if (checked.current) return
    checked.current = true
    ;(async () => {
      try {
        await api("/auth/csrf")
        const result = await api<{
          valid: boolean
          email: string | null
          reason: string | null
        }>(`/register/validate?token=${encodeURIComponent(token)}`)
        if (result.valid) {
          setTokenState({ status: "valid", email: result.email })
          if (result.email) setEmail(result.email)
        } else {
          setTokenState({
            status: "invalid",
            reason: result.reason ?? "invalid_token",
          })
        }
      } catch {
        setTokenState({ status: "invalid", reason: "unreachable" })
      }
    })()
  }, [token])

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (submitting) return
    if (password !== confirm) {
      setError(t("admin.register.passwordMismatch"))
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      await api("/register", {
        method: "POST",
        body: { token, name, email, password },
      })
      setRegistered(true)
    } catch (err) {
      setError(
        err instanceof ApiError
          ? translated(t, `admin.register.error.${err.detail}`, err.detail)
          : t("admin.login.unreachable")
      )
    } finally {
      setSubmitting(false)
    }
  }

  const emailLocked = tokenState.status === "valid" && tokenState.email !== null

  return (
    <div
      id="admin-register-page"
      className="flex min-h-svh items-center justify-center bg-background p-6 font-sans text-foreground antialiased"
    >
      <Card id="register-card" className="w-full max-w-sm">
        <CardHeader id="register-card-header">
          <CardTitle
            id="register-card-title"
            className="font-heading text-[length:var(--typography-heading-large-size)] leading-[var(--typography-heading-large-line-height)] font-semibold"
          >
            {t("admin.register.title")}
          </CardTitle>
          <CardDescription id="register-card-description">
            {t("admin.register.subtitle")}
          </CardDescription>
        </CardHeader>
        <CardContent id="register-card-content">
          {tokenState.status === "checking" && (
            <div
              id="register-checking-skeleton"
              className="flex flex-col gap-3"
            >
              <Skeleton
                id="register-checking-skeleton-1"
                className="h-10 w-full"
              />
              <Skeleton
                id="register-checking-skeleton-2"
                className="h-10 w-full"
              />
              <Skeleton
                id="register-checking-skeleton-3"
                className="h-10 w-full"
              />
            </div>
          )}

          {tokenState.status === "invalid" && (
            <Alert id="register-token-error" variant="destructive">
              <AlertDescription>
                {translated(
                  t,
                  `admin.register.tokenError.${tokenState.reason}`,
                  t("admin.register.tokenError.invalid_token")
                )}
              </AlertDescription>
            </Alert>
          )}

          {tokenState.status === "valid" &&
            (registered ? (
              <TotpEnrollment />
            ) : (
              <form id="register-form" onSubmit={submit}>
                <FieldGroup id="register-field-group">
                  <Field id="register-name-field">
                    <FieldLabel htmlFor="register-name">
                      {t("admin.register.name")}
                    </FieldLabel>
                    <Input
                      id="register-name"
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      required
                      autoFocus
                    />
                  </Field>
                  <Field id="register-email-field">
                    <FieldLabel htmlFor="register-email">
                      {t("admin.register.email")}
                    </FieldLabel>
                    <Input
                      id="register-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      readOnly={emailLocked}
                      required
                    />
                    {emailLocked && (
                      <FieldDescription id="register-email-locked-description">
                        {t("admin.register.emailLocked")}
                      </FieldDescription>
                    )}
                  </Field>
                  <Field id="register-password-field">
                    <FieldLabel htmlFor="register-password">
                      {t("admin.register.password")}
                    </FieldLabel>
                    <Input
                      id="register-password"
                      type="password"
                      autoComplete="new-password"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      required
                    />
                  </Field>
                  <Field
                    id="register-confirm-field"
                    data-invalid={error ? true : undefined}
                  >
                    <FieldLabel htmlFor="register-confirm">
                      {t("admin.register.confirmPassword")}
                    </FieldLabel>
                    <Input
                      id="register-confirm"
                      type="password"
                      autoComplete="new-password"
                      value={confirm}
                      onChange={(event) => setConfirm(event.target.value)}
                      required
                    />
                    {error && (
                      <FieldError id="register-confirm-error">
                        {error}
                      </FieldError>
                    )}
                  </Field>
                  <Button
                    id="register-submit-button"
                    type="submit"
                    disabled={submitting}
                  >
                    {t("admin.register.submit")}
                  </Button>
                </FieldGroup>
              </form>
            ))}
        </CardContent>
      </Card>
    </div>
  )
}
