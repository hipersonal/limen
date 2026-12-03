import * as React from "react"
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom"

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

interface LoginLocationState {
  from?: { pathname?: string; search?: string; hash?: string; state?: unknown }
  identifier?: string
  accessStep?: "mfa_required" | "mfa_setup_required"
}

function safeReturnTo(from: LoginLocationState["from"]) {
  if (!from || typeof from.pathname !== "string") return undefined
  if (
    !from.pathname.startsWith("/") ||
    from.pathname.startsWith("//") ||
    from.pathname.includes("\\")
  ) {
    return undefined
  }
  return {
    to: {
      pathname: from.pathname,
      search: typeof from.search === "string" ? from.search : "",
      hash: typeof from.hash === "string" ? from.hash : "",
    },
    state: from.state,
  }
}

export function AdminLoginPage() {
  const { t } = useI18n()
  const { state, setUser } = useAdminAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const loginState = (location.state as LoginLocationState | null) ?? null
  const from = safeReturnTo(loginState?.from)

  const [step, setStep] = React.useState<Step>(() =>
    loginState?.accessStep === "mfa_required"
      ? "totp"
      : loginState?.accessStep === "mfa_setup_required"
        ? "enroll"
        : "password"
  )
  const [identifier, setIdentifier] = React.useState(loginState?.identifier ?? "")
  const [password, setPassword] = React.useState("")
  const [code, setCode] = React.useState("")
  const [error, setError] = React.useState<string | null>(null)
  const [submitting, setSubmitting] = React.useState(false)

  if (state.status === "authenticated") {
    return (
      <Navigate
        to={from?.to ?? (state.user.is_superuser ? "/admin" : "/publish")}
        state={from?.state}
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
        navigate(from?.to ?? "/publish", {
          replace: true,
          state: from?.state,
        })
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
      navigate(from?.to ?? (user.is_superuser ? "/admin" : "/publish"), {
        replace: true,
        state: from?.state,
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
          {loginState?.accessStep && (
            <p
              role="status"
              className="mb-4 rounded-md border bg-muted/50 px-3 py-2 text-sm text-muted-foreground"
            >
              {t("admin.login.memberOperatorStep")}
            </p>
          )}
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

          {step === "enroll" && <TotpEnrollment returnTo={from} />}
          <p className="mt-5 text-sm text-muted-foreground">
            {t("admin.login.memberPrompt")} {" "}
            <Link
              to="/login"
              state={from ? { from: { ...from.to, state: from.state } } : undefined}
              className="font-medium text-primary underline underline-offset-4"
            >
              {t("admin.login.memberLink")}
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
