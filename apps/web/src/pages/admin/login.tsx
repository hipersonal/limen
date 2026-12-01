import * as React from "react"
import { Navigate, useLocation, useNavigate } from "react-router-dom"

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
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@workspace/ui/components/field"
import { Input } from "@workspace/ui/components/input"
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@workspace/ui/components/input-otp"

import { TotpEnrollment } from "@/components/admin/totp-enrollment"
import { useAdminAuth } from "@/lib/admin-auth"
import { api, ApiError, type AdminUser, type LoginResult } from "@/lib/api"
import { useI18n } from "@/i18n"

type Step = "password" | "totp" | "enroll"

export function AdminLoginPage() {
  const { t } = useI18n()
  const { state, setUser } = useAdminAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: { pathname: string } } | null)?.from
    ?.pathname

  const [step, setStep] = React.useState<Step>("password")
  const [identifier, setIdentifier] = React.useState("")
  const [password, setPassword] = React.useState("")
  const [code, setCode] = React.useState("")
  const [error, setError] = React.useState<string | null>(null)
  const [submitting, setSubmitting] = React.useState(false)

  if (state.status === "authenticated") {
    return (
      <Navigate
        to={from ?? (state.user.is_superuser ? "/admin" : "/publish")}
        replace
      />
    )
  }

  async function submitPassword(event: React.FormEvent) {
    event.preventDefault()
    if (submitting) return
    setSubmitting(true)
    setError(null)
    try {
      const result = await api<LoginResult>("/auth/login", {
        method: "POST",
        body: { identifier, password },
      })
      if (result.status === "authenticated") {
        setUser(result.user)
        navigate(from ?? "/publish", { replace: true })
      } else {
        setStep(result.status === "mfa_required" ? "totp" : "enroll")
      }
    } catch (err) {
      setError(
        err instanceof ApiError && err.detail === "invalid_credentials"
          ? t("admin.login.invalidCredentials")
          : t("admin.login.unreachable")
      )
    } finally {
      setSubmitting(false)
    }
  }

  async function submitCode(value: string) {
    if (submitting) return
    setSubmitting(true)
    setError(null)
    try {
      const { user } = await api<{ user: AdminUser }>("/auth/totp/verify", {
        method: "POST",
        body: { code: value },
      })
      setUser(user)
      navigate(from ?? (user.is_superuser ? "/admin" : "/publish"), {
        replace: true,
      })
    } catch (err) {
      setCode("")
      if (err instanceof ApiError && err.detail === "invalid_code") {
        setError(t("admin.login.invalidCode"))
      } else {
        // pre-auth expired or attempts exhausted — restart at password step.
        setError(t("admin.login.expired"))
        setStep("password")
        setPassword("")
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      id="admin-login-page"
      className="flex min-h-svh items-center justify-center bg-background p-6 font-sans text-foreground antialiased"
    >
      <Card id="login-card" className="w-full max-w-sm">
        <CardHeader id="login-card-header">
          <CardTitle
            id="login-card-title"
            className="font-heading text-[length:var(--typography-heading-large-size)] leading-[var(--typography-heading-large-line-height)] font-semibold"
          >
            {t("admin.login.title")}
          </CardTitle>
          <CardDescription id="login-card-description">
            {t("admin.login.subtitle")}
          </CardDescription>
        </CardHeader>
        <CardContent id="login-card-content">
          {step === "password" && (
            <form id="login-password-form" onSubmit={submitPassword}>
              <FieldGroup id="login-password-field-group">
                <Field id="login-identifier-field">
                  <FieldLabel htmlFor="login-identifier">
                    {t("admin.login.identifier")}
                  </FieldLabel>
                  <Input
                    id="login-identifier"
                    type="text"
                    autoComplete="username"
                    value={identifier}
                    onChange={(event) => setIdentifier(event.target.value)}
                    required
                    autoFocus
                  />
                </Field>
                <Field
                  id="login-password-field"
                  data-invalid={error ? true : undefined}
                >
                  <FieldLabel htmlFor="login-password">
                    {t("admin.login.password")}
                  </FieldLabel>
                  <Input
                    id="login-password"
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    required
                  />
                  {error && (
                    <FieldError id="login-password-error">{error}</FieldError>
                  )}
                </Field>
                <Button
                  id="login-submit-button"
                  type="submit"
                  disabled={submitting}
                >
                  {t("admin.login.submit")}
                </Button>
              </FieldGroup>
            </form>
          )}

          {step === "totp" && (
            <FieldGroup id="login-totp-field-group">
              <Field
                id="login-code-field"
                data-invalid={error ? true : undefined}
              >
                <FieldLabel htmlFor="login-code">
                  {t("admin.login.codeLabel")}
                </FieldLabel>
                <InputOTP
                  id="login-code"
                  maxLength={6}
                  value={code}
                  onChange={(value) => {
                    setCode(value)
                    if (value.length === 6) void submitCode(value)
                  }}
                  disabled={submitting}
                  autoFocus
                >
                  <InputOTPGroup id="login-code-otp-group">
                    {[0, 1, 2, 3, 4, 5].map((index) => (
                      <InputOTPSlot key={index} index={index} />
                    ))}
                  </InputOTPGroup>
                </InputOTP>
                {error && (
                  <FieldError id="login-totp-error">{error}</FieldError>
                )}
              </Field>
              <Button
                id="login-verify-button"
                disabled={code.length !== 6 || submitting}
                onClick={() => void submitCode(code)}
              >
                {t("admin.login.verify")}
              </Button>
            </FieldGroup>
          )}

          {step === "enroll" && <TotpEnrollment />}
        </CardContent>
      </Card>
    </div>
  )
}
