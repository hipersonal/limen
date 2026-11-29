import * as React from "react"
import { Check, Copy, MailPlus, UserPlus } from "lucide-react"

import { Alert, AlertDescription } from "@workspace/ui/components/alert"
import { Badge } from "@workspace/ui/components/badge"
import { Button } from "@workspace/ui/components/button"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@workspace/ui/components/dialog"
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@workspace/ui/components/empty"
import {
  Field,
  FieldDescription,
  FieldLabel,
} from "@workspace/ui/components/field"
import { Input } from "@workspace/ui/components/input"
import { Skeleton } from "@workspace/ui/components/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/table"

import {
  api,
  type AdminUser,
  type Invite,
  type InviteCreated,
  type InviteStatus,
} from "@/lib/api"
import { useI18n } from "@/i18n"

const INVITE_BADGE_VARIANT: Record<
  InviteStatus,
  "default" | "secondary" | "destructive" | "outline"
> = {
  pending: "secondary",
  used: "default",
  expired: "outline",
  revoked: "destructive",
}

interface Accounts {
  users: AdminUser[]
  invites: Invite[]
}

/** Both lists, or null when either request fails. */
async function fetchAccounts(): Promise<Accounts | null> {
  try {
    const [userList, inviteList] = await Promise.all([
      api<{ items: AdminUser[] }>("/users"),
      api<{ items: Invite[] }>("/invites"),
    ])
    return { users: userList.items, invites: inviteList.items }
  } catch {
    return null
  }
}

/** The real page of the panel: user list + invite management against the
 *  Django API. Everything else on the dashboard is wireframe dummy data. */
export function AdminAccountsPage() {
  const { t, locale } = useI18n()
  const [users, setUsers] = React.useState<AdminUser[] | null>(null)
  const [invites, setInvites] = React.useState<Invite[] | null>(null)
  const [loadError, setLoadError] = React.useState(false)

  const dateFormat = React.useMemo(
    () => new Intl.DateTimeFormat(locale, { dateStyle: "medium" }),
    [locale]
  )

  const show = React.useCallback((accounts: Accounts | null) => {
    if (accounts) {
      setUsers(accounts.users)
      setInvites(accounts.invites)
    }
    setLoadError(accounts === null)
  }, [])

  // After an invite is created.
  const refresh = React.useCallback(
    async () => show(await fetchAccounts()),
    [show]
  )

  // First load. The state is set in the promise's callback, never in the
  // effect's own body, and not at all once the page has gone.
  React.useEffect(() => {
    let cancelled = false
    void fetchAccounts().then((accounts) => {
      if (!cancelled) show(accounts)
    })
    return () => {
      cancelled = true
    }
  }, [show])

  return (
    <div id="admin-accounts-page" className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1
          id="accounts-page-title"
          className="m-0 font-heading text-[length:var(--typography-display-small-size)] leading-[var(--typography-display-small-line-height)] font-bold"
        >
          {t("admin.accounts.title")}
        </h1>
        <InviteDialog onCreated={refresh} />
      </div>

      {loadError && (
        <Alert id="accounts-load-error" variant="destructive">
          <AlertDescription>{t("admin.accounts.loadError")}</AlertDescription>
        </Alert>
      )}

      <Card id="accounts-users-card">
        <CardHeader id="accounts-users-card-header">
          <CardTitle
            id="accounts-users-card-title"
            className="font-heading text-[length:var(--typography-heading-medium-size)] font-semibold"
          >
            {t("admin.accounts.usersTitle")}
          </CardTitle>
        </CardHeader>
        <CardContent id="accounts-users-card-content">
          <Table id="accounts-users-table">
            <TableHeader id="accounts-users-table-header">
              <TableRow id="accounts-users-table-header-row">
                <TableHead id="accounts-users-head-email">
                  {t("admin.accounts.email")}
                </TableHead>
                <TableHead id="accounts-users-head-name">
                  {t("admin.accounts.name")}
                </TableHead>
                <TableHead id="accounts-users-head-role">
                  {t("admin.accounts.role")}
                </TableHead>
                <TableHead id="accounts-users-head-twofactor">
                  {t("admin.accounts.twoFactor")}
                </TableHead>
                <TableHead id="accounts-users-head-joined">
                  {t("admin.accounts.joined")}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody id="accounts-users-table-body">
              {users === null ? (
                <SkeletonRows columns={5} idPrefix="accounts-users-skeleton" />
              ) : (
                users.map((user) => (
                  <TableRow id={`accounts-users-row-${user.id}`} key={user.id}>
                    <TableCell className="font-medium">{user.email}</TableCell>
                    <TableCell>{user.name || "—"}</TableCell>
                    <TableCell>
                      <Badge
                        id={`accounts-users-role-badge-${user.id}`}
                        variant={user.is_superuser ? "default" : "secondary"}
                      >
                        {user.is_superuser
                          ? t("admin.nav.roleSuperuser")
                          : t("admin.nav.roleMember")}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {user.totp_enabled ? (
                        <Badge
                          id={`accounts-users-totp-badge-${user.id}`}
                          variant="secondary"
                          dot
                        >
                          {t("admin.accounts.twoFactorEnabled")}
                        </Badge>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {dateFormat.format(new Date(user.date_joined))}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card id="accounts-invites-card">
        <CardHeader id="accounts-invites-card-header">
          <CardTitle
            id="accounts-invites-card-title"
            className="font-heading text-[length:var(--typography-heading-medium-size)] font-semibold"
          >
            {t("admin.accounts.invitesTitle")}
          </CardTitle>
        </CardHeader>
        <CardContent id="accounts-invites-card-content">
          <Table id="accounts-invites-table">
            <TableHeader id="accounts-invites-table-header">
              <TableRow id="accounts-invites-table-header-row">
                <TableHead id="accounts-invites-head-email">
                  {t("admin.accounts.email")}
                </TableHead>
                <TableHead id="accounts-invites-head-status">
                  {t("admin.accounts.status")}
                </TableHead>
                <TableHead id="accounts-invites-head-created">
                  {t("admin.accounts.created")}
                </TableHead>
                <TableHead id="accounts-invites-head-expires">
                  {t("admin.accounts.expires")}
                </TableHead>
                <TableHead id="accounts-invites-head-usedby">
                  {t("admin.accounts.usedBy")}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody id="accounts-invites-table-body">
              {invites === null ? (
                <SkeletonRows
                  columns={5}
                  idPrefix="accounts-invites-skeleton"
                />
              ) : invites.length === 0 ? (
                <TableRow id="accounts-invites-empty-row">
                  <TableCell colSpan={5}>
                    <Empty id="accounts-invites-empty">
                      <EmptyHeader>
                        <EmptyMedia variant="icon">
                          <MailPlus />
                        </EmptyMedia>
                        <EmptyTitle>{t("admin.accounts.noInvites")}</EmptyTitle>
                      </EmptyHeader>
                    </Empty>
                  </TableCell>
                </TableRow>
              ) : (
                invites.map((invite) => (
                  <TableRow
                    id={`accounts-invites-row-${invite.id}`}
                    key={invite.id}
                  >
                    <TableCell className="font-medium">
                      {invite.email || "—"}
                    </TableCell>
                    <TableCell>
                      <Badge
                        id={`accounts-invites-status-badge-${invite.id}`}
                        variant={INVITE_BADGE_VARIANT[invite.status]}
                      >
                        {t(`admin.accounts.statusValue.${invite.status}`)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {dateFormat.format(new Date(invite.created_at))}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {dateFormat.format(new Date(invite.expires_at))}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {invite.used_by_email ?? "—"}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}

function SkeletonRows({
  columns,
  idPrefix,
}: {
  columns: number
  idPrefix: string
}) {
  return (
    <>
      {[0, 1, 2].map((row) => (
        <TableRow id={`${idPrefix}-row-${row}`} key={row}>
          {Array.from({ length: columns }, (_, col) => (
            <TableCell key={col}>
              <Skeleton
                id={`${idPrefix}-row-${row}-col-${col}`}
                className="h-4 w-full max-w-32"
              />
            </TableCell>
          ))}
        </TableRow>
      ))}
    </>
  )
}

function InviteDialog({ onCreated }: { onCreated: () => Promise<void> }) {
  const { t } = useI18n()
  const [open, setOpen] = React.useState(false)
  const [email, setEmail] = React.useState("")
  const [created, setCreated] = React.useState<InviteCreated | null>(null)
  const [copied, setCopied] = React.useState(false)
  const [submitting, setSubmitting] = React.useState(false)
  const [error, setError] = React.useState(false)
  const urlInputRef = React.useRef<HTMLInputElement>(null)

  function reset() {
    setEmail("")
    setCreated(null)
    setCopied(false)
    setError(false)
  }

  async function create(event: React.FormEvent) {
    event.preventDefault()
    if (submitting) return
    setSubmitting(true)
    setError(false)
    try {
      const invite = await api<InviteCreated>("/invites", {
        method: "POST",
        body: { email },
      })
      setCreated(invite)
      await onCreated()
    } catch {
      setError(true)
    } finally {
      setSubmitting(false)
    }
  }

  async function copy() {
    if (!created) return
    try {
      await navigator.clipboard.writeText(created.url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Clipboard API unavailable (permissions) — select for manual copy.
      urlInputRef.current?.select()
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) reset()
      }}
    >
      <DialogTrigger
        render={
          <Button id="accounts-invite-trigger-button">
            <UserPlus />
            {t("admin.accounts.inviteUser")}
          </Button>
        }
      />
      <DialogContent id="accounts-invite-dialog-content">
        <DialogHeader id="accounts-invite-dialog-header">
          <DialogTitle
            id="accounts-invite-dialog-title"
            className="font-heading font-semibold"
          >
            {t("admin.accounts.inviteTitle")}
          </DialogTitle>
          <DialogDescription id="accounts-invite-dialog-description">
            {created
              ? t("admin.accounts.inviteCreatedHint")
              : t("admin.accounts.inviteHint")}
          </DialogDescription>
        </DialogHeader>

        {created ? (
          <div
            id="accounts-invite-created-panel"
            className="flex flex-col gap-3"
          >
            <Field id="accounts-invite-url-field">
              <FieldLabel htmlFor="invite-url">
                {t("admin.accounts.inviteLink")}
              </FieldLabel>
              <div className="flex gap-2">
                <Input
                  id="invite-url"
                  ref={urlInputRef}
                  readOnly
                  value={created.url}
                  onFocus={(event) => event.target.select()}
                  className="font-[family-name:var(--type-family-code)] text-[length:var(--type-size-sm)]"
                />
                <Button
                  id="accounts-invite-copy-button"
                  variant="outline"
                  size="icon"
                  onClick={() => void copy()}
                  aria-label={t("admin.accounts.copyLink")}
                >
                  {copied ? <Check /> : <Copy />}
                </Button>
              </div>
              <FieldDescription id="accounts-invite-copy-description">
                {copied
                  ? t("admin.accounts.copied")
                  : t("admin.accounts.singleUseNote")}
              </FieldDescription>
            </Field>
            <DialogFooter id="accounts-invite-created-footer">
              <Button
                id="accounts-invite-done-button"
                variant="outline"
                onClick={() => setOpen(false)}
              >
                {t("admin.accounts.done")}
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <form
            id="accounts-invite-form"
            onSubmit={create}
            className="flex flex-col gap-4"
          >
            <Field
              id="accounts-invite-email-field"
              data-invalid={error ? true : undefined}
            >
              <FieldLabel htmlFor="invite-email">
                {t("admin.accounts.inviteEmail")}
              </FieldLabel>
              <Input
                id="invite-email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder={t("admin.accounts.inviteEmailPlaceholder")}
              />
              <FieldDescription id="accounts-invite-email-description">
                {error
                  ? t("admin.accounts.inviteError")
                  : t("admin.accounts.inviteEmailHint")}
              </FieldDescription>
            </Field>
            <DialogFooter id="accounts-invite-form-footer">
              <Button
                id="accounts-invite-submit-button"
                type="submit"
                disabled={submitting}
              >
                {t("admin.accounts.createInvite")}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
