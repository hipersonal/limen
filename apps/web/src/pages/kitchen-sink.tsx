import * as React from "react"

import { Badge } from "@workspace/ui/components/badge"
import { Separator } from "@workspace/ui/components/separator"

import { SiteFooter } from "@/components/site-footer"
import { SiteHeader } from "@/components/site-header"
import {
  INVENTORY_GROUPS,
  UI_INVENTORY,
  type InventoryEntry,
} from "@/data/ui-inventory"

/**
 * Kitchen-sink UI inventory.
 *
 * Deliberately holds no per-component markup: every specimen below comes from
 * UI_INVENTORY (src/data/ui-inventory.tsx). To add a component to this page,
 * add an entry to that array — nothing here needs to change.
 */
export function KitchenSinkPage() {
  const grouped = React.useMemo(() => {
    const byGroup = new Map<string, InventoryEntry[]>()
    for (const entry of UI_INVENTORY) {
      const bucket = byGroup.get(entry.group) ?? []
      bucket.push(entry)
      byGroup.set(entry.group, bucket)
    }
    return INVENTORY_GROUPS.map((group) => ({
      ...group,
      entries: byGroup.get(group.id) ?? [],
    })).filter((group) => group.entries.length > 0)
  }, [])

  return (
    <div
      id="kitchen-sink-page"
      className="flex min-h-svh flex-col bg-background font-sans text-[length:var(--typography-body-medium-size)] leading-[var(--typography-body-medium-line-height)] text-foreground antialiased"
    >
      {/* the inventory page titles itself, so the brand is not this page's h1. */}
      <SiteHeader pageOwnsHeading />

      <main
        id="kitchen-sink-main"
        className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-10 p-4 sm:p-6"
      >
        <header id="kitchen-sink-header" className="flex flex-col gap-2">
          <h1 className="m-0 font-heading text-[length:var(--typography-display-small-size)] leading-[var(--typography-display-small-line-height)] font-bold">
            UI inventory
          </h1>
          <p className="m-0 max-w-prose text-muted-foreground">
            Every component in the Limen design system, rendered from a single
            manifest. {UI_INVENTORY.length} specimens across {grouped.length}{" "}
            groups.
          </p>
        </header>

        <nav
          id="kitchen-sink-toc"
          aria-label="Inventory sections"
          className="flex flex-wrap gap-2"
        >
          {grouped.map((group) => (
            <a
              key={group.id}
              href={`#ks-group-${group.id}`}
              className="no-underline"
            >
              <Badge variant="outline">
                {group.label} ({group.entries.length})
              </Badge>
            </a>
          ))}
        </nav>

        {grouped.map((group) => (
          <section
            key={group.id}
            id={`ks-group-${group.id}`}
            aria-label={group.label}
            className="flex scroll-mt-24 flex-col gap-5"
          >
            <div className="flex items-center gap-3">
              <h2 className="m-0 font-heading text-[length:var(--typography-heading-large-size)] leading-[var(--typography-heading-large-line-height)] font-bold">
                {group.label}
              </h2>
              <Separator className="flex-1" />
            </div>

            <div className="flex flex-col gap-5">
              {group.entries.map((entry) => (
                <article
                  key={entry.id}
                  id={`ks-item-${entry.id}`}
                  className="flex scroll-mt-24 flex-col gap-3 rounded-[var(--component-card-radius)] bg-card p-5 ring-1 ring-[var(--component-card-outline)]"
                >
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <h3 className="m-0 font-heading text-[length:var(--typography-heading-small-size)] leading-[var(--typography-heading-small-line-height)] font-semibold">
                      {entry.name}
                    </h3>
                    {entry.note ? (
                      <p className="m-0 text-[length:var(--typography-label-small-size)] text-muted-foreground">
                        {entry.note}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap items-start gap-4">
                    {entry.render()}
                  </div>
                </article>
              ))}
            </div>
          </section>
        ))}
      </main>

      <SiteFooter />
    </div>
  )
}
