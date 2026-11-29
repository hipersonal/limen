import { cn } from "@workspace/ui/lib/utils"

import type { VendorConfig } from "@/data/vendors"
import { useI18n } from "@/i18n"

import { VendorContactCard } from "./vendor-contact-card"
import { VendorProfileCard } from "./vendor-profile-card"
import { VendorReputationCard } from "./vendor-reputation-card"

/**
 * Profile → reputation → contact, in that order: who they are, why to trust
 * them, then how to reach them. The DOM order is also the mobile order, so
 * the page reads the same stacked as it does side by side.
 *
 * Not sticky on purpose. The three cards together are taller than most
 * viewports, so a sticky column would pin the contact card below the fold
 * with no way to scroll it into view.
 */
export function VendorSidebar({
  vendor,
  className,
}: {
  vendor: VendorConfig
  className?: string
}) {
  const { t } = useI18n()

  return (
    <aside
      id="vendor-sidebar"
      aria-label={t("vendor.sidebarLabel")}
      className={cn("flex flex-col gap-5 lg:w-80 lg:shrink-0", className)}
    >
      <VendorProfileCard vendor={vendor} />
      <VendorReputationCard vendor={vendor} />
      <VendorContactCard vendor={vendor} />
    </aside>
  )
}
