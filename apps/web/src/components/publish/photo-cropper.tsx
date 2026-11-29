import * as React from "react"
import Cropper, { type Area } from "react-easy-crop"
import { RotateCw } from "lucide-react"

import { Button } from "@workspace/ui/components/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@workspace/ui/components/dialog"
import { Label } from "@workspace/ui/components/label"
import { Slider } from "@workspace/ui/components/slider"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@workspace/ui/components/toggle-group"

import { CHOICE_PRESSED } from "@/components/publish/choice"
import { useI18n } from "@/i18n"
import { cropToBlob } from "@/lib/image-crop"

const SHAPES = [
  { id: "wide", ratio: 16 / 9, labelKey: "publish.crop.shapeWide" },
  { id: "standard", ratio: 4 / 3, labelKey: "publish.crop.shapeStandard" },
  { id: "square", ratio: 1, labelKey: "publish.crop.shapeSquare" },
] as const

type ShapeId = (typeof SHAPES)[number]["id"]

/**
 * The minimal editor a listing photo needs: frame it, zoom, turn it a quarter,
 * pick a shape. `react-easy-crop` handles the drag and pinch; the export is
 * `lib/image-crop.ts`.
 *
 * Controlled by `file`: a non-null file opens the dialog and `onDone` /
 * `onSkip` hand control back. Give it a `key` that changes with each file so
 * the editor starts from a clean frame every time.
 */
export function PhotoCropper({
  file,
  onDone,
  onSkip,
}: {
  file: File | null
  onDone: (photo: Blob) => void
  onSkip: () => void
}) {
  const { t } = useI18n()
  const [src, setSrc] = React.useState<string | null>(null)
  const [crop, setCrop] = React.useState({ x: 0, y: 0 })
  const [zoom, setZoom] = React.useState(1)
  const [rotation, setRotation] = React.useState(0)
  const [shape, setShape] = React.useState<ShapeId>("standard")
  const [area, setArea] = React.useState<Area | null>(null)
  const [working, setWorking] = React.useState(false)
  const [failed, setFailed] = React.useState(false)

  // The file as a data URL: unlike an object URL it needs no cleanup, which
  // keeps it safe under StrictMode's mount-unmount-mount. The caller remounts
  // this component (`key`) for each new file, so no state needs resetting.
  React.useEffect(() => {
    if (!file) return
    let cancelled = false
    const reader = new FileReader()
    reader.onload = () => {
      if (!cancelled) setSrc(String(reader.result))
    }
    reader.onerror = () => {
      if (!cancelled) setFailed(true)
    }
    reader.readAsDataURL(file)
    return () => {
      cancelled = true
      reader.abort()
    }
  }, [file])

  const ratio = SHAPES.find((entry) => entry.id === shape)?.ratio ?? 4 / 3

  async function apply() {
    if (!src || !area) return
    setWorking(true)
    try {
      onDone(await cropToBlob(src, area, rotation))
    } catch {
      setFailed(true)
      setWorking(false)
    }
  }

  return (
    <Dialog open={file !== null} onOpenChange={(open) => !open && onSkip()}>
      <DialogContent id="publish-cropper" className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{t("publish.crop.title")}</DialogTitle>
          <DialogDescription>{t("publish.crop.description")}</DialogDescription>
        </DialogHeader>

        <div
          role="group"
          aria-label={t("publish.crop.area")}
          className="relative h-72 overflow-hidden rounded-[var(--radius-lg)] bg-[var(--color-surface-container-high)] sm:h-80"
        >
          {src && (
            <Cropper
              image={src}
              crop={crop}
              zoom={zoom}
              rotation={rotation}
              aspect={ratio}
              onCropChange={setCrop}
              onZoomChange={setZoom}
              onRotationChange={setRotation}
              onCropComplete={(_, pixels) => setArea(pixels)}
            />
          )}
        </div>

        {failed && (
          <p role="alert" className="m-0 text-sm text-destructive">
            {t("publish.crop.unreadable")}
          </p>
        )}

        <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
          <div className="flex flex-col gap-2">
            <Label htmlFor="publish-crop-zoom">{t("publish.crop.zoom")}</Label>
            <Slider
              id="publish-crop-zoom"
              min={1}
              max={4}
              step={0.01}
              value={[zoom]}
              onValueChange={(value) =>
                setZoom(Array.isArray(value) ? value[0] : value)
              }
              aria-label={t("publish.crop.zoom")}
            />
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={() => setRotation((turn) => (turn + 90) % 360)}
          >
            <RotateCw aria-hidden="true" />
            {t("publish.crop.rotate")}
          </Button>
        </div>

        <div className="flex flex-col gap-2">
          <Label id="publish-crop-shape-label">{t("publish.crop.shape")}</Label>
          <ToggleGroup
            aria-labelledby="publish-crop-shape-label"
            variant="outline"
            value={[shape]}
            onValueChange={(next) => {
              // A group with nothing pressed would leave no aspect; keep one.
              if (next[0]) setShape(next[0] as ShapeId)
            }}
          >
            {SHAPES.map((entry) => (
              <ToggleGroupItem
                key={entry.id}
                value={entry.id}
                className={CHOICE_PRESSED}
              >
                {t(entry.labelKey)}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>

        <DialogFooter>
          <Button type="button" variant="ghost" onClick={onSkip}>
            {t("publish.crop.skip")}
          </Button>
          <Button
            type="button"
            onClick={apply}
            disabled={!area || working || failed}
          >
            {working ? t("publish.crop.working") : t("publish.crop.apply")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
