/**
 * Cropping on the client, so a photo leaves the browser already framed, at a
 * sensible size, and stripped of its camera metadata (a canvas export carries
 * none). The server re-encodes every upload regardless: this is for the
 * person's benefit, not a security boundary.
 */

export interface CropArea {
  x: number
  y: number
  width: number
  height: number
}

/** The longest side of an exported photo; the server keeps the same cap. */
export const MAX_SIDE = 1600
const JPEG_QUALITY = 0.88

function load(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error("image_unreadable"))
    image.src = src
  })
}

/**
 * The part of `src` inside `area` (pixels of the image once rotated by
 * `rotation` degrees clockwise), as a JPEG. `area` is what react-easy-crop
 * reports as `croppedAreaPixels`.
 */
export async function cropToBlob(
  src: string,
  area: CropArea,
  rotation = 0
): Promise<Blob> {
  const image = await load(src)
  const radians = (rotation * Math.PI) / 180
  const sin = Math.abs(Math.sin(radians))
  const cos = Math.abs(Math.cos(radians))

  // Draw the rotated image on a canvas just big enough to hold it, then copy
  // the crop out of that.
  const boundW = image.width * cos + image.height * sin
  const boundH = image.width * sin + image.height * cos
  const stage = document.createElement("canvas")
  stage.width = boundW
  stage.height = boundH
  const stageCtx = stage.getContext("2d")
  if (!stageCtx) throw new Error("canvas_unavailable")
  stageCtx.translate(boundW / 2, boundH / 2)
  stageCtx.rotate(radians)
  stageCtx.drawImage(image, -image.width / 2, -image.height / 2)

  const scale = Math.min(1, MAX_SIDE / Math.max(area.width, area.height))
  const out = document.createElement("canvas")
  out.width = Math.max(1, Math.round(area.width * scale))
  out.height = Math.max(1, Math.round(area.height * scale))
  const outCtx = out.getContext("2d")
  if (!outCtx) throw new Error("canvas_unavailable")
  // JPEG has no alpha: a rotated corner would otherwise read black.
  outCtx.fillStyle = "#fff"
  outCtx.fillRect(0, 0, out.width, out.height)
  outCtx.drawImage(
    stage,
    area.x,
    area.y,
    area.width,
    area.height,
    0,
    0,
    out.width,
    out.height
  )

  return new Promise((resolve, reject) =>
    out.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("export_failed"))),
      "image/jpeg",
      JPEG_QUALITY
    )
  )
}
