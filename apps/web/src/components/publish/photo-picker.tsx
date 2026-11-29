import * as React from "react"
import { ImagePlus, Star, X } from "lucide-react"

import { Badge } from "@workspace/ui/components/badge"
import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"

import { PhotoCropper } from "@/components/publish/photo-cropper"
import { useI18n } from "@/i18n"

export interface DraftPhoto {
  id: string
  blob: Blob
  /** An object URL for display; the owner revokes it when the photo goes. */
  url: string
}

/** Matches the server's cap (apps/api/listings/images.py MAX_IMAGES). */
export const MAX_PHOTOS = 6

/**
 * The photo strip of the publication page: the chosen photos (the first is the
 * cover), and a tile that opens the file picker. Each chosen file goes through
 * the cropper one at a time before it joins the strip.
 */
export function PhotoPicker({
  photos,
  onChange,
}: {
  photos: DraftPhoto[]
  onChange: (photos: DraftPhoto[]) => void
}) {
  const { t } = useI18n()
  const input = React.useRef<HTMLInputElement>(null)
  // Files waiting for their turn in the cropper; the first is being edited.
  const [queue, setQueue] = React.useState<{ id: string; file: File }[]>([])

  function choose(files: FileList | null) {
    if (!files) return
    const room = MAX_PHOTOS - photos.length
    const incoming = Array.from(files).map((file) => ({
      id: crypto.randomUUID(),
      file,
    }))
    setQueue((current) => [...current, ...incoming].slice(0, room))
    // Let the same file be chosen again after it was skipped.
    if (input.current) input.current.value = ""
  }

  function accept(blob: Blob) {
    onChange([
      ...photos,
      { id: crypto.randomUUID(), blob, url: URL.createObjectURL(blob) },
    ])
    setQueue((current) => current.slice(1))
  }

  function remove(id: string) {
    const gone = photos.find((photo) => photo.id === id)
    if (gone) URL.revokeObjectURL(gone.url)
    onChange(photos.filter((photo) => photo.id !== id))
  }

  function makeCover(id: string) {
    const picked = photos.find((photo) => photo.id === id)
    if (!picked) return
    onChange([picked, ...photos.filter((photo) => photo.id !== id)])
  }

  return (
    <div id="publish-photos" className="flex flex-col gap-3">
      <ul className="m-0 grid list-none grid-cols-2 gap-3 p-0 sm:grid-cols-3">
        {photos.map((photo, index) => (
          <li
            key={photo.id}
            className="group/photo relative aspect-[4/3] overflow-hidden rounded-[var(--radius-lg)] bg-[var(--color-surface-container)] ring-1 ring-[var(--component-card-outline)]"
          >
            <img
              src={photo.url}
              alt={t("publish.what.photoAlt", { n: index + 1 })}
              className="size-full object-cover"
            />
            {index === 0 && (
              <Badge className="absolute start-2 top-2">
                {t("publish.what.cover")}
              </Badge>
            )}
            <div className="absolute end-2 top-2 flex gap-1">
              {index > 0 && (
                <Button
                  type="button"
                  size="icon-sm"
                  variant="secondary"
                  title={t("publish.what.makeCover")}
                  aria-label={t("publish.what.makeCover")}
                  onClick={() => makeCover(photo.id)}
                >
                  <Star aria-hidden="true" />
                </Button>
              )}
              <Button
                type="button"
                size="icon-sm"
                variant="secondary"
                title={t("publish.what.removePhoto", { n: index + 1 })}
                aria-label={t("publish.what.removePhoto", { n: index + 1 })}
                onClick={() => remove(photo.id)}
              >
                <X aria-hidden="true" />
              </Button>
            </div>
          </li>
        ))}

        {photos.length < MAX_PHOTOS && (
          <li className="aspect-[4/3]">
            <button
              id="publish-add-photos"
              type="button"
              onClick={() => input.current?.click()}
              className={cn(
                "flex size-full flex-col items-center justify-center gap-2 rounded-[var(--radius-lg)] border border-dashed border-[var(--color-outline-variant)] bg-[var(--color-surface-container-low)] text-muted-foreground transition-colors",
                "hover:bg-[var(--color-surface-container)] hover:text-foreground",
                "focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] focus-visible:outline-none"
              )}
            >
              <ImagePlus className="size-6" aria-hidden="true" />
              <span className="text-[length:var(--typography-label-medium-size)] leading-[var(--typography-label-medium-line-height)] font-semibold">
                {photos.length === 0
                  ? t("publish.what.addPhotos")
                  : t("publish.what.add")}
              </span>
            </button>
          </li>
        )}
      </ul>

      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        hidden
        onChange={(event) => choose(event.target.files)}
      />

      <PhotoCropper
        key={queue[0]?.id ?? "idle"}
        file={queue[0]?.file ?? null}
        onDone={accept}
        onSkip={() => setQueue((current) => current.slice(1))}
      />
    </div>
  )
}
