"""What people post: a listing and its photos.

Photos live in the database, like the brand assets in ``server``: a database
backup is then a complete backup, and the reverse proxy needs no media rule.
``images.process`` bounds every photo (at most 1600 px a side, JPEG), so a
listing costs a few hundred kilobytes at most. A deployment that outgrows that
moves the bytes to object storage behind the same URLs.
"""

from django.conf import settings
from django.db import models


class ListingCategory(models.Model):
    """Per-instance public taxonomy; inactive slugs remain for old listings."""

    slug = models.SlugField(max_length=40, unique=True)
    name_es = models.CharField(max_length=80)
    name_en = models.CharField(max_length=80)
    icon = models.CharField(max_length=16, default="📦")
    position = models.PositiveSmallIntegerField(default=0)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["position", "pk"]
        verbose_name_plural = "listing categories"

    def __str__(self) -> str:
        return self.slug


class Listing(models.Model):
    class Mode(models.TextChoices):
        PESOS = "pesos", "Cash"
        TRUEQUE = "trueque", "Barter"
        BOTH = "both", "Both"

    class Availability(models.TextChoices):
        NOW = "now", "Now"
        TODAY = "today", "Today"
        WEEK = "week", "This week"

    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="listings",
    )
    title = models.CharField(max_length=60)
    # A slug from ListingCategory. Kept as a string so deactivating a category
    # never destroys or invalidates existing listing history.
    category = models.SlugField(max_length=40)
    tags = models.JSONField(default=list, blank=True)
    mode = models.CharField(max_length=8, choices=Mode.choices)
    # Null when the listing is barter only.
    price = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    description = models.CharField(max_length=400, blank=True)
    availability = models.CharField(max_length=8, choices=Availability.choices)
    pickup = models.CharField(max_length=120, blank=True)
    # A slug from the server's city catalog, or blank.
    city = models.CharField(max_length=40, blank=True)
    # An approximate point (the area, never the address). Both or neither.
    lng = models.FloatField(null=True, blank=True)
    lat = models.FloatField(null=True, blank=True)
    # Lets an operator hide a listing without deleting the owner's data.
    is_published = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        indexes = [
            models.Index(
                fields=["city", "category", "is_published", "-created_at"],
                name="listing_feed_created_idx",
            ),
            models.Index(fields=["city", "lat", "lng"], name="listing_city_geo_idx"),
        ]

    def __str__(self) -> str:
        return self.title


class ListingImage(models.Model):
    listing = models.ForeignKey(
        Listing, on_delete=models.CASCADE, related_name="images"
    )
    # 0 is the cover.
    position = models.PositiveSmallIntegerField()
    data = models.BinaryField()
    content_type = models.CharField(max_length=32)
    width = models.PositiveIntegerField()
    height = models.PositiveIntegerField()
    # Content hash: versions the public URL so clients can cache it forever.
    sha256 = models.CharField(max_length=64)

    class Meta:
        ordering = ["position"]
        constraints = [
            models.UniqueConstraint(
                fields=["listing", "position"], name="listing_image_position"
            )
        ]

    def __str__(self) -> str:
        return f"Photo {self.position} of listing {self.listing_id}"

    @property
    def version(self) -> str:
        return self.sha256[:12]


class Favorite(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    listing = models.ForeignKey(Listing, on_delete=models.CASCADE)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        constraints = [
            models.UniqueConstraint(
                fields=["user", "listing"], name="unique_listing_favorite"
            )
        ]

    def __str__(self):
        return f"Favorite {self.pk}"


class ListingMessage(models.Model):
    listing = models.ForeignKey(Listing, on_delete=models.SET_NULL, null=True)
    listing_title = models.CharField(max_length=60)
    sender = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="sent_listing_messages",
    )
    recipient = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="received_listing_messages",
    )
    body = models.CharField(max_length=1000)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]

    def __str__(self):
        return f"Message {self.pk}"
