import type { ReactNode } from "react"
import { AlertCircle, LoaderCircle } from "lucide-react"

import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"

import { SiteFooter } from "@/components/site-footer"
import { SiteHeader } from "@/components/site-header"

export function MemberPageFrame({
  children,
  className,
  viewport = false,
  header,
  id,
  "data-listing": dataListing,
}: {
  children: ReactNode
  className?: string
  viewport?: boolean
  header?: ReactNode
  id?: string
  "data-listing"?: string
}) {
  return (
    <div
      id={id}
      data-listing={dataListing}
      className={cn(
        "flex flex-col bg-background font-sans text-[length:var(--typography-body-medium-size)] leading-[var(--typography-body-medium-line-height)] tracking-[var(--typography-body-medium-tracking)] text-foreground antialiased",
        viewport ? "h-dvh overflow-hidden" : "min-h-svh",
        className
      )}
    >
      {header ?? <SiteHeader pageOwnsHeading />}
      {children}
      <SiteFooter />
    </div>
  )
}

export function MemberPageContent({
  className,
  width = "standard",
  ...props
}: React.ComponentProps<"main"> & {
  width?: "standard" | "wide" | "full"
}) {
  const widthClass =
    width === "wide"
      ? "max-w-screen-2xl"
      : width === "full"
        ? "mx-0 max-w-none"
        : "max-w-6xl"

  return (
    <main
      className={cn(
        "mx-auto flex w-full flex-1 flex-col gap-6 px-4 py-5 sm:px-6 md:py-6",
        widthClass,
        className
      )}
      {...props}
    />
  )
}

export function MemberPageTitle({
  className,
  ...props
}: React.ComponentProps<"h1">) {
  return (
    <h1
      className={cn(
        "m-0 font-heading text-[length:var(--typography-heading-large-size)] leading-[var(--typography-heading-large-line-height)] font-bold tracking-[var(--typography-heading-large-tracking)]",
        className
      )}
      {...props}
    />
  )
}

export function MemberPageDescription({
  className,
  ...props
}: React.ComponentProps<"p">) {
  return (
    <p
      className={cn(
        "m-0 text-[length:var(--typography-body-medium-size)] leading-[var(--typography-body-medium-line-height)] text-muted-foreground",
        className
      )}
      {...props}
    />
  )
}

export function MemberPageNotice({
  kind,
  children,
  action,
  className,
}: {
  kind: "loading" | "empty" | "error"
  children: ReactNode
  action?: ReactNode
  className?: string
}) {
  const Icon = kind === "loading" ? LoaderCircle : kind === "error" ? AlertCircle : null

  return (
    <div
      role={kind === "error" ? "alert" : "status"}
      aria-live={kind === "error" ? "assertive" : "polite"}
      className={cn(
        "flex flex-wrap items-center justify-between gap-3 rounded-[var(--component-card-radius)] border bg-card px-4 py-3 text-[length:var(--typography-body-medium-size)] leading-[var(--typography-body-medium-line-height)]",
        kind === "error" ? "border-destructive/40 text-destructive" : "border-border text-muted-foreground",
        className
      )}
    >
      <span className="flex min-w-0 items-center gap-2">
        {Icon && (
          <Icon
            aria-hidden="true"
            className={cn("size-4 shrink-0", kind === "loading" && "animate-spin")}
          />
        )}
        <span>{children}</span>
      </span>
      {action}
    </div>
  )
}

export function MemberPageRetry({
  children,
  onClick,
  disabled,
}: {
  children: ReactNode
  onClick: () => void
  disabled?: boolean
}) {
  return (
    <Button size="sm" variant="outline" onClick={onClick} disabled={disabled}>
      {children}
    </Button>
  )
}
