"""Operator-set identity of this deployment, edited in /admin/design/branding.

Every field is optional on purpose. Blank means "use the deployment default"
(LIMEN_SERVER_NAME and friends in settings, set per install through the
environment), so a fresh server is complete before anyone opens the panel,
and clearing a field is how an operator goes back to the default.
"""

from django.conf import settings
from django.db import models


class Branding(models.Model):
    """A single row (pk=1): the server has one identity."""

    name = models.CharField(max_length=80, blank=True)
    description = models.CharField(max_length=280, blank=True)
    # Key colours of the primary, secondary and neutral tonal palettes, as
    # #rrggbb. Blank keeps the design system's own palette.
    primary_color = models.CharField(max_length=7, blank=True)
    secondary_color = models.CharField(max_length=7, blank=True)
    neutral_color = models.CharField(max_length=7, blank=True)
    # The tonal palettes the key colours were regenerated into, as
    # {family: {tone: "#rrggbb"}}. Generated in the panel by the design
    # system's own algorithm (packages/ui/src/lib/palette.ts) rather than
    # here, so there is one implementation of it and a deployment's palette
    # is a record of what it is actually serving rather than something
    # recomputed — and changing the algorithm restyles a live deployment only
    # when an operator presses Regenerate again.
    #
    # Empty means no palette has been generated, and every client falls back
    # to the design system's own. The key colours above stay the operator's
    # stored intent: this field is derived from them.
    palette = models.JSONField(default=dict, blank=True)
    updated_at = models.DateTimeField(auto_now=True)
    updated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="branding_updated",
    )

    class Meta:
        verbose_name_plural = "branding"

    def __str__(self) -> str:
        return self.name or "Branding"

    @classmethod
    def load(cls) -> "Branding":
        """The row, or an unsaved blank one. Never writes: the public
        GET /api/server reads this on every request."""
        return cls.objects.filter(pk=1).first() or cls(pk=1)


class BrandAsset(models.Model):
    """An uploaded logo or favicon.

    Kept in the database rather than on disk: there are two small files, and
    storing them here means a database backup is a complete backup and the
    reverse proxy needs no media rule. Listing photos, when uploads land,
    are a different problem and belong in file storage.
    """

    kind = models.CharField(max_length=16, primary_key=True)
    data = models.BinaryField()
    content_type = models.CharField(max_length=32)
    # Content hash: versions the public URL so clients can cache it forever.
    sha256 = models.CharField(max_length=64)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self) -> str:
        return self.kind

    @property
    def version(self) -> str:
        return self.sha256[:12]


class City(models.Model):
    """A place this server covers, as set in /admin/locality.

    Once any row exists these rows are the catalog GET /api/server serves, and
    LIMEN_CITIES_FILE is only the fallback: removing every row goes back to
    the file, the same "blank means default" rule as Branding.
    """

    slug = models.SlugField(max_length=40, unique=True)
    name = models.CharField(max_length=120)
    country_code = models.CharField(max_length=2)
    center_lng = models.FloatField()
    center_lat = models.FloatField()
    zoom = models.FloatField()
    # Half-width of the box clients may pan within, and the area a tile
    # download covers.
    bounds_km = models.FloatField()
    is_default = models.BooleanField(default=False)
    position = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ["position", "pk"]
        verbose_name_plural = "cities"

    def __str__(self) -> str:
        return self.slug


class TileDownload(models.Model):
    """One run of the tile download in /admin/locality.

    The download runs on a thread of whichever process took the request, so
    every other process learns its progress from this row. ``updated_at`` is
    its heartbeat: a run that stopped beating (the process was restarted) is
    reported as interrupted rather than running forever.
    """

    RUNNING = "running"
    DONE = "done"
    FAILED = "failed"
    STATUSES = [(RUNNING, "running"), (DONE, "done"), (FAILED, "failed")]

    status = models.CharField(max_length=16, choices=STATUSES, default=RUNNING)
    tiles_total = models.PositiveIntegerField(default=0)
    tiles_done = models.PositiveIntegerField(default=0)
    bytes_done = models.PositiveBigIntegerField(default=0)
    # An error code the panel translates, never a raw exception message.
    error = models.CharField(max_length=32, blank=True)
    started_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    finished_at = models.DateTimeField(null=True, blank=True)
    started_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="tile_downloads",
    )

    class Meta:
        ordering = ["-started_at", "-pk"]

    def __str__(self) -> str:
        return f"Tile download {self.pk} ({self.status})"
