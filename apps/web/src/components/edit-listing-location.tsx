import { useEffect, useState, type FormEvent } from "react"
import { MapPin } from "lucide-react"

import { Button } from "@workspace/ui/components/button"
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@workspace/ui/components/dialog"

import { ListingLocationField } from "@/components/listing-location-field"
import { useCities } from "@/data/cities"
import { useI18n } from "@/i18n"
import {
  getOwnedListing,
  updateListingLocation,
  type ListingCoordinates,
  type PublishedListing,
} from "@/lib/api"

export function EditListingLocation({
  listing,
}: {
  listing: PublishedListing
}) {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const [savedListing, setSavedListing] = useState<PublishedListing | null>(
    null
  )
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!open) return
    let current = true
    getOwnedListing(String(listing.id)).then(
      (item) => {
        if (current) setSavedListing(item)
      },
      () => {
        if (current) setFailed(true)
      }
    )
    return () => {
      current = false
    }
  }, [listing.id, open])

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        setSavedListing(null)
        setFailed(false)
        setOpen(nextOpen)
      }}
    >
      <DialogTrigger
        render={<Button variant="outline" />}
        title={t("webListing.locationEdit")}
        aria-label={t("webListing.locationEdit")}
      >
        <MapPin aria-hidden="true" />
        {t("webListing.locationShort")}
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-xl sm:max-w-xl">
        <DialogTitle className="pe-10">{t("webListing.locationEdit")}</DialogTitle>
        {savedListing ? (
          <LocationForm listing={savedListing} onSaved={setSavedListing} />
        ) : (
          <p role="status">{t(failed ? "market.error" : "webListing.loading")}</p>
        )}
      </DialogContent>
    </Dialog>
  )
}

function LocationForm({
  listing,
  onSaved,
}: {
  listing: PublishedListing
  onSaved: (listing: PublishedListing) => void
}) {
  const { t } = useI18n()
  const { cities, defaultCity, tileUrl } = useCities()
  const [storedCity, setStoredCity] = useState(listing.city)
  const [point, setPoint] = useState<ListingCoordinates | null>(
    listing.lng === null || listing.lat === null
      ? null
      : { lng: listing.lng, lat: listing.lat }
  )
  const [status, setStatus] = useState<"saving" | "saved" | "error" | null>(
    null
  )
  const city =
    cities.find(({ id }) => id === storedCity) ??
    cities.find(({ id }) => id === defaultCity)
  const selectedPoint = city?.id === storedCity ? point : null

  async function save(event: FormEvent) {
    event.preventDefault()
    if (!city || status === "saving") return
    setStatus("saving")
    try {
      onSaved(await updateListingLocation(listing.id, city.id, selectedPoint))
      setStatus("saved")
    } catch {
      setStatus("error")
    }
  }

  return (
    <form onSubmit={save} className="space-y-3">
      {cities.length > 1 && (
        <label className="flex flex-wrap items-center gap-2">
          {t("city.label")}
          <select
            className="rounded-md border bg-background p-2"
            value={city?.id}
            disabled={status === "saving"}
            onChange={(event) => {
              setStoredCity(event.target.value)
              setPoint(null)
              setStatus(null)
            }}
          >
            {cities.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
      )}
      <ListingLocationField
        city={city}
        tileUrl={tileUrl}
        point={selectedPoint}
        onChange={(value) => {
          if (status === "saving") return
          if (city) setStoredCity(city.id)
          setPoint(value)
          setStatus(null)
        }}
      />
      <Button type="submit" disabled={!city || status === "saving"}>
        {t("webListing.locationSave")}
      </Button>
      {status === "saved" && (
        <p role="status">{t("webListing.locationSaved")}</p>
      )}
      {status === "error" && <p role="alert">{t("market.error")}</p>}
    </form>
  )
}
