import { useState } from "react"
import {
  BellRing,
  Bookmark,
  ClipboardList,
  Flag,
  History,
  LogIn,
  LogOut,
  Plus,
  Settings2,
  Smartphone,
  User,
  UserPlus,
} from "lucide-react"
import { Link, useLocation, useNavigate } from "react-router-dom"

import { Button } from "@workspace/ui/components/button"
import { IdentitySummary } from "@workspace/ui/components/identity-summary"
import { deriveInitials } from "@workspace/ui/lib/initials"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu"

import { useI18n } from "@/i18n"
import { useAdminAuth } from "@/lib/admin-auth"

export function AccountMenu() {
  const { t } = useI18n()
  const { state, logout } = useAdminAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [failed, setFailed] = useState(false)
  const user = state.status === "authenticated" ? state.user : null
  const name = user ? user.name.trim() || user.username : ""
  const initials = deriveInitials(name)
  const label = name ? `${name} (${initials})` : t("nav.account")

  async function signOut() {
    setFailed(false)
    try {
      await logout()
      navigate("/", { replace: true })
    } catch {
      setFailed(true)
    }
  }

  return (
    <div className="relative">
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              id="header-account-button"
              variant="ghost"
              size="icon"
              aria-label={label}
              title={label}
            />
          }
        >
          {name ? (
            <span
              aria-hidden="true"
              className="grid size-7 place-items-center rounded-full bg-primary/10 text-xs font-semibold text-primary"
            >
              {initials}
            </span>
          ) : (
            <User aria-hidden="true" />
          )}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" id="header-account-menu">
          {user ? (
            <>
              <IdentitySummary
                name={name}
                initials={initials}
                className="max-w-64 px-2 py-2"
              />
              <DropdownMenuSeparator />
              <DropdownMenuItem render={<Link to="/my-listings" />}>
                <ClipboardList aria-hidden="true" />
                {t("market.myListings")}
              </DropdownMenuItem>
              <DropdownMenuItem render={<Link to="/my-transactions" />}>
                <History aria-hidden="true" />
                {t("market.myTransactions.title")}
              </DropdownMenuItem>
              <DropdownMenuItem render={<Link to="/my-reports" />}>
                <Flag aria-hidden="true" />
                {t("market.myReports.title")}
              </DropdownMenuItem>
              <DropdownMenuItem render={<Link to="/my-invites" />}>
                <UserPlus aria-hidden="true" />
                {t("market.myInvites.title")}
              </DropdownMenuItem>
              <DropdownMenuItem render={<Link to="/my-devices" />}>
                <Smartphone aria-hidden="true" />
                {t("market.mobileSessions.title")}
              </DropdownMenuItem>
              <DropdownMenuItem render={<Link to="/favorites" />}>
                <Bookmark aria-hidden="true" />
                {t("nav.favorites")}
              </DropdownMenuItem>
              <DropdownMenuItem render={<Link to="/account" />}>
                <Settings2 aria-hidden="true" />
                {t("memberAccount.title")}
              </DropdownMenuItem>
              <DropdownMenuItem render={<Link to="/opportunities" />}>
                <BellRing aria-hidden="true" />
                {t("nav.opportunities")}
              </DropdownMenuItem>
            </>
          ) : (
            <DropdownMenuItem
              render={<Link to="/login" state={{ from: location }} />}
            >
              <LogIn aria-hidden="true" />
              {t("market.signIn")}
            </DropdownMenuItem>
          )}
          <DropdownMenuItem render={<Link to="/publish" />}>
            <Plus aria-hidden="true" />
            {t("nav.publish")}
          </DropdownMenuItem>
          {state.status === "authenticated" && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                onClick={() => void signOut()}
              >
                <LogOut aria-hidden="true" />
                {t("nav.drawer.logout")}
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      {failed && (
        <p
          role="alert"
          className="absolute end-0 top-full w-52 rounded-md border bg-popover p-2 text-sm"
        >
          {t("market.logoutError")}
        </p>
      )}
    </div>
  )
}
