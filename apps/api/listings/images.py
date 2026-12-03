"""Turning an uploaded photo into the bytes we store.

The type comes from decoding the file, never from its name or the claimed
content type. Re-encoding does three jobs at once: it proves the file is a
real image, it caps the size, and it drops everything that rode along in the
original, GPS position included. For a marketplace that promises "the area,
never your exact address", a phone photo's location tag is exactly the leak
to close.

Only raster formats are accepted. SVG is refused on purpose: unlike a logo an
operator uploads, this is content any signed-in user can publish.
"""

import hashlib
import io
from dataclasses import dataclass

from PIL import Image, ImageOps, UnidentifiedImageError

MAX_IMAGES = 6
# What one upload may weigh before we decode it. Phone photos run 2-6 MB.
MAX_UPLOAD_BYTES = 10 * 1024 * 1024
# Refuse absurd dimensions before decoding (a small PNG can expand to gigabytes).
MAX_PIXELS = 50_000_000
# The longest side we keep: sharp on a retina card, small in the database.
MAX_SIDE = 1600
JPEG_QUALITY = 85

ACCEPTED_FORMATS = {"JPEG", "PNG", "WEBP"}


class ImageError(ValueError):
    """Carries the API's error code (``detail``) as its message."""


@dataclass(frozen=True)
class ProcessedImage:
    data: bytes
    content_type: str
    width: int
    height: int
    sha256: str


def process(raw: bytes) -> ProcessedImage:
    if not raw:
        raise ImageError("empty_file")
    if len(raw) > MAX_UPLOAD_BYTES:
        raise ImageError("image_too_large")
    try:
        with Image.open(io.BytesIO(raw)) as probe:
            if probe.format not in ACCEPTED_FORMATS:
                raise ImageError("unsupported_type")
            width, height = probe.size
            if width * height > MAX_PIXELS:
                raise ImageError("image_too_large")
            # Pillow's thumbnail path uses nearest-neighbor for mode P, so
            # convert palette images to RGBA before resizing them. Reduce alpha
            # images before creating the separate RGB flattening copies below.
            # JPEG can use decoder draft scaling because thumbnail runs before
            # load and EXIF transpose.
            image = probe
            if image.mode == "P":
                image = image.convert("RGBA")
            image.thumbnail((MAX_SIDE, MAX_SIDE), Image.Resampling.LANCZOS)
            image = ImageOps.exif_transpose(image)
            image.load()
    except ImageError:
        raise
    except (UnidentifiedImageError, Image.DecompressionBombError, OSError, ValueError):
        raise ImageError("unsupported_type") from None

    # A flattened copy: JPEG has no alpha, and transparent pixels read black.
    if image.mode in ("RGBA", "LA", "P"):
        rgba = image.convert("RGBA")
        flat = Image.new("RGB", rgba.size, (255, 255, 255))
        flat.paste(rgba, mask=rgba.getchannel("A"))
        image = flat
    elif image.mode != "RGB":
        image = image.convert("RGB")

    out = io.BytesIO()
    image.save(out, format="JPEG", quality=JPEG_QUALITY, optimize=True)
    data = out.getvalue()
    return ProcessedImage(
        data=data,
        content_type="image/jpeg",
        width=image.width,
        height=image.height,
        sha256=hashlib.sha256(data).hexdigest(),
    )


def process_upload(uploaded) -> ProcessedImage:
    """Read an upload with a hard byte bound before decoding it.

    Django's ``UploadedFile.size`` is computed while parsing the request, so
    reject known oversized files without copying them into application memory.
    Keep the bounded read as a second guard for file-like callers whose size is
    missing or inaccurate.
    """
    size = getattr(uploaded, "size", None)
    if isinstance(size, int) and size > MAX_UPLOAD_BYTES:
        raise ImageError("image_too_large")
    return process(uploaded.read(MAX_UPLOAD_BYTES + 1))
