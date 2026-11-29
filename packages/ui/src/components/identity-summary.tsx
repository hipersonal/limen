import * as React from "react"

import { Avatar, AvatarFallback } from "@workspace/ui/components/avatar"
import { deriveInitials } from "@workspace/ui/lib/initials"
import { cn } from "@workspace/ui/lib/utils"

interface IdentitySummaryProps {
  id?: string
  /** Already-formatted display name (e.g. a greeting like "Hola, Roberto"
   *  for the consumer drawer, or a plain name for the admin sidebar). */
  name: string
  secondaryLine?: React.ReactNode
  /** Falls back to deriving from `name` — only correct when `name` IS the
   *  raw name (not a greeting/sentence); pass explicitly otherwise. */
  initials?: string
  avatarSize?: "sm" | "default" | "lg"
  className?: string
  /** Applied to the name+secondary-line stack — e.g. AdminSidebar's
   *  `group-data-[collapsible=icon]:hidden` for the icon-collapsed rail. */
  textClassName?: string
}

/**
 * Avatar + name + secondary-line fragment shared by AdminSidebar's footer
 * user card and the homepage nav drawer's header — same markup/styling,
 * different data sources (real session vs demo placeholder), so this
 * component takes only pre-resolved strings and no auth/i18n coupling.
 */
export function IdentitySummary({
  id,
  name,
  secondaryLine,
  initials,
  avatarSize = "default",
  className,
  textClassName,
}: IdentitySummaryProps) {
  const resolvedInitials = initials || deriveInitials(name) || "?"

  return (
    <div id={id} className={cn("flex items-center gap-2", className)}>
      <Avatar size={avatarSize}>
        <AvatarFallback className="bg-primary/10 text-primary font-semibold">
          {resolvedInitials}
        </AvatarFallback>
      </Avatar>
      <div className={cn("flex min-w-0 flex-1 flex-col", textClassName)}>
        <span className="truncate text-sm font-semibold">{name}</span>
        {secondaryLine ? (
          <span className="truncate text-[length:var(--type-size-xs)] text-muted-foreground">
            {secondaryLine}
          </span>
        ) : null}
      </div>
    </div>
  )
}
