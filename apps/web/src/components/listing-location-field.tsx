import { lazy, Suspense } from "react"

import type { CityConfig } from "@/data/cities"
import { useI18n } from "@/i18n"
import type { ListingCoordinates } from "@/lib/api"

const ListingLocationMap = lazy(
  () => import("@/components/limen-map/listing-location-map")
)

export function ListingLocationField({
  city,
  tileUrl,
  point,
  onChange,
}: {
  city: CityConfig | undefined
  tileUrl: string | null
  point: ListingCoordinates | null
  onChange: (point: ListingCoordinates | null) => void
}) {
  const { t } = useI18n()

  if (!city)
    return (
      <p className="text-sm text-muted-foreground">
        {t("webListing.mapNoCity")}
      </p>
    )
  return (
    <section className="space-y-2" aria-label={t("webListing.locationTitle")}>
      <p className="text-sm font-medium">{t("webListing.locationTitle")}</p>
      <p className="text-sm text-muted-foreground">
        {t("webListing.locationHint")}
      </p>
      <Suspense fallback={<p role="status">{t("webListing.loading")}</p>}>
        <ListingLocationMap
          key={city.id}
          city={city}
          tileUrl={tileUrl}
          point={point}
          onChange={onChange}
        />
      </Suspense>
    </section>
  )
}
