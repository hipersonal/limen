import * as React from "react"
import { ArrowLeft, LoaderCircle } from "lucide-react"
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom"

import { Button } from "@workspace/ui/components/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@workspace/ui/components/card"
import {
  Field,
  FieldGroup,
  FieldLabel,
} from "@workspace/ui/components/field"
import { Input } from "@workspace/ui/components/input"

import {
  MemberPageContent,
  MemberPageFrame,
  MemberPageNotice,
  MemberPageTitle,
} from "@/components/member-page"
import { useI18n } from "@/i18n"
import { useAdminAuth } from "@/lib/admin-auth"
import { api, ApiError, type LoginResult } from "@/lib/api"

interface ReturnLocation {
  pathname: string
  search?: string
  hash?: string
  state?: unknown
}

interface MemberLoginState {
  from?: ReturnLocation
}

function getMemberReturnLocation(value: unknown): ReturnLocation {
  if (!value || typeof value !== "object") return { pathname: "/" }
  const from = (value as MemberLoginState).from
  if (!from || typeof from.pathname !== "string") return { pathname: "/" }

  const pathname = from.pathname
  if (
    !pathname.startsWith("/") ||
    pathname.startsWith("//") ||
    pathname.includes("\\") ||
    pathname === "/login" ||
    pathname === "/admin" ||
    pathname.startsWith("/admin/")
  ) {
    return { pathname: "/" }
  }

  return {
    pathname,
    search: typeof from.search === "string" ? from.search : "",
    hash: typeof from.hash === "string" ? from.hash : "",
    state: from.state,
  }
}

function returnLabel(pathname: string, t: (key: string) => string) {
  const destinations: Record<string, string> = {
    "/": "memberLogin.backHome",
    "/favorites": "memberLogin.backFavorites",
    "/messages": "memberLogin.backMessages",
    "/publish": "memberLogin.backPublish",
    "/opportunities": "memberLogin.backOpportunities",
  }
  return t(destinations[pathname] ?? "memberLogin.back")
}

export function MemberLoginPage() {
  const { t } = useI18n()
  const { state, setUser } = useAdminAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const returnTo = getMemberReturnLocation(location.state)
  const returnPath = {
    pathname: returnTo.pathname,
    search: returnTo.search,
    hash: returnTo.hash,
  }
  const [identifier, setIdentifier] = React.useState("")
  const [password, setPassword] = React.useState("")
  const [error, setError] = React.useState<string | null>(null)
  const [submitting, setSubmitting] = React.useState(false)

  if (state.status === "authenticated") {
    return <Navigate to={returnPath} state={returnTo.state} replace />
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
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
        navigate(returnPath, { replace: true, state: returnTo.state })
        return
      }

      // Staff accounts need the operator's second factor. The server has
      // already opened a short-lived pre-auth session, so continue that flow
      // on its clearly separate route without asking for the password twice.
      navigate("/admin/login", {
        replace: true,
        state: {
          from: returnTo,
          identifier,
          accessStep: result.status,
        },
      })
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 401) {
        setError(t("memberLogin.invalidCredentials"))
      } else if (cause instanceof ApiError && cause.status === 429) {
        setError(t("memberLogin.rateLimited"))
      } else if (
        cause instanceof TypeError ||
        (cause instanceof ApiError && cause.status >= 500)
      ) {
        setError(t("memberLogin.unavailable"))
      } else {
        setError(t("memberLogin.tryAgain"))
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <MemberPageFrame>
      <MemberPageContent className="items-center justify-center py-8 sm:py-12">
        <div className="w-full max-w-md">
          <Button
            variant="ghost"
            size="sm"
            className="mb-4 min-h-11"
            render={<Link to={returnPath} state={returnTo.state} />}
            nativeButton={false}
          >
            <ArrowLeft aria-hidden="true" />
            {returnLabel(returnTo.pathname, t)}
          </Button>

          <Card>
            <CardHeader className="gap-2">
              <MemberPageTitle className="text-[length:var(--typography-heading-large-size)]">
                {t("memberLogin.title")}
              </MemberPageTitle>
              <CardDescription>{t("memberLogin.description")}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              {error && <MemberPageNotice kind="error">{error}</MemberPageNotice>}
              <form onSubmit={submit} aria-busy={submitting}>
                <FieldGroup>
                  <Field>
                    <FieldLabel htmlFor="member-login-identifier">
                      {t("memberLogin.identifier")}
                    </FieldLabel>
                    <Input
                      id="member-login-identifier"
                      type="text"
                      autoComplete="username"
                      value={identifier}
                      onChange={(event) => setIdentifier(event.target.value)}
                      required
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="member-login-password">
                      {t("memberLogin.password")}
                    </FieldLabel>
                    <Input
                      id="member-login-password"
                      type="password"
                      autoComplete="current-password"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      required
                    />
                  </Field>
                  <Button
                    type="submit"
                    className="min-h-11 w-full"
                    disabled={submitting}
                  >
                    {submitting && (
                      <LoaderCircle aria-hidden="true" className="animate-spin" />
                    )}
                    {submitting
                      ? t("memberLogin.submitting")
                      : t("memberLogin.submit")}
                  </Button>
                </FieldGroup>
              </form>

              <p className="m-0 text-sm text-muted-foreground">
                {t("memberLogin.operatorPrompt")} {" "}
                <Link
                  to="/admin/login"
                  state={{
                    from: {
                      ...returnPath,
                      state: returnTo.state,
                    },
                  }}
                  className="font-medium text-primary underline underline-offset-4"
                >
                  {t("memberLogin.operatorLink")}
                </Link>
              </p>
            </CardContent>
          </Card>
        </div>
      </MemberPageContent>
    </MemberPageFrame>
  )
}
