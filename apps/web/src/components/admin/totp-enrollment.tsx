import * as React from "react"
import { useNavigate, type To } from "react-router-dom"

import { Button } from "@workspace/ui/components/button"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@workspace/ui/components/field"
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@workspace/ui/components/input-otp"
import { Skeleton } from "@workspace/ui/components/skeleton"

import { useAdminAuth } from "@/lib/admin-auth"
import { api, ApiError, type AdminUser, type TotpSetup } from "@/lib/api"
import { useI18n } from "@/i18n"

/**
 * Shared TOTP enrollment step: first-login superusers and freshly registered
 * invitees both land here (the backend treats both as a pre-auth session).
 * QR is server-rendered SVG; the secret is shown for manual entry.
 */
export function TotpEnrollment({
  returnTo,
}: {
  returnTo?: { to: To; state?: unknown }
} = {}) {
  const { t } = useI18n()
  const { setUser } = useAdminAuth()
  const navigate = useNavigate()
  const [setup, setSetup] = React.useState<TotpSetup | null>(null)
  const [code, setCode] = React.useState("")
  const [error, setError] = React.useState<string | null>(null)
  const [submitting, setSubmitting] = React.useState(false)
  // StrictMode fires effects twice; two begin calls would race two secrets.
  const begun = React.useRef(false)

  React.useEffect(() => {
    if (begun.current) return
    begun.current = true
    api<TotpSetup>("/auth/totp/setup/begin", { method: "POST" })
      .then(setSetup)
      .catch((err: unknown) => {
        setError(
          err instanceof ApiError && err.detail === "pre_auth_expired"
            ? t("admin.enroll.expired")
            : t("admin.enroll.beginFailed")
        )
      })
  }, [t])

  async function confirm(value: string) {
    if (submitting) return
    setSubmitting(true)
    setError(null)
    try {
      const { user } = await api<{ user: AdminUser }>(
        "/auth/totp/setup/confirm",
        { method: "POST", body: { code: value } }
      )
      setUser(user)
      navigate(returnTo?.to ?? "/admin", {
        replace: true,
        state: returnTo?.state,
      })
    } catch (err) {
      setCode("")
      setError(
        err instanceof ApiError && err.detail === "invalid_code"
          ? t("admin.enroll.invalidCode")
          : t("admin.enroll.expired")
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div id="enroll-panel" className="flex flex-col gap-6">
      <div id="enroll-heading-block" className="flex flex-col gap-1">
        <h2
          id="enroll-title"
          className="m-0 font-heading text-[length:var(--typography-heading-medium-size)] leading-[var(--typography-heading-medium-line-height)] font-semibold"
        >
          {t("admin.enroll.title")}
        </h2>
        <p
          id="enroll-scan-hint"
          className="m-0 text-[length:var(--typography-body-medium-size)] leading-[var(--typography-body-medium-line-height)] text-muted-foreground"
        >
          {t("admin.enroll.scanHint")}
        </p>
      </div>

      {setup ? (
        <>
          <div
            id="enroll-qr-frame"
            className="flex justify-center rounded-lg border bg-[var(--color-surface-container-lowest)] p-4"
          >
            <img
              id="enroll-qr-image"
              src={`data:image/svg+xml;utf8,${encodeURIComponent(setup.qr_svg)}`}
              alt={t("admin.enroll.qrAlt")}
              className="size-44"
            />
          </div>
          <p
            id="enroll-manual-entry"
            className="m-0 text-center text-[length:var(--typography-label-small-size)] leading-[var(--typography-label-small-line-height)] text-muted-foreground"
          >
            {t("admin.enroll.manualEntry")}{" "}
            <code
              id="enroll-secret"
              className="font-[family-name:var(--type-family-code)] text-[length:var(--typography-code-default-size)]"
            >
              {setup.secret}
            </code>
          </p>
          <Field id="enroll-code-field" data-invalid={error ? true : undefined}>
            <FieldLabel id="enroll-code-label" htmlFor="enroll-code">
              {t("admin.enroll.codeLabel")}
            </FieldLabel>
            <InputOTP
              id="enroll-code"
              maxLength={6}
              value={code}
              onChange={(value) => {
                setCode(value)
                if (value.length === 6) void confirm(value)
              }}
              disabled={submitting}
              autoFocus
            >
              <InputOTPGroup id="enroll-code-group">
                {[0, 1, 2, 3, 4, 5].map((index) => (
                  <InputOTPSlot
                    id={`enroll-code-slot-${index}`}
                    key={index}
                    index={index}
                  />
                ))}
              </InputOTPGroup>
            </InputOTP>
            <FieldDescription id="enroll-code-hint">
              {t("admin.enroll.codeHint")}
            </FieldDescription>
            {error && <FieldError id="enroll-code-error">{error}</FieldError>}
          </Field>
          <Button
            id="enroll-confirm-button"
            disabled={code.length !== 6 || submitting}
            onClick={() => void confirm(code)}
          >
            {t("admin.enroll.confirm")}
          </Button>
        </>
      ) : error ? (
        <FieldError id="enroll-begin-error">{error}</FieldError>
      ) : (
        <div id="enroll-loading" className="flex flex-col items-center gap-4">
          <Skeleton id="enroll-qr-skeleton" className="size-44" />
          <Skeleton id="enroll-code-skeleton" className="h-10 w-full" />
        </div>
      )}
    </div>
  )
}
