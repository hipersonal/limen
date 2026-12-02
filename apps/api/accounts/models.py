import uuid

from django.conf import settings
from django.contrib.auth.models import AbstractUser
from django.db import models
from django.utils import timezone


class User(AbstractUser):
    """Custom user from day one — swapping AUTH_USER_MODEL later is painful.

    TOTP state lives directly on the user: `totp_secret` is only trusted once
    `totp_confirmed` is set (enrollment confirms a code before persisting).
    """

    email = models.EmailField(unique=True)
    totp_secret = models.CharField(max_length=64, blank=True, default="")
    totp_confirmed = models.BooleanField(default=False)


class MapSearchOrigin(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    city = models.SlugField(max_length=40)
    lng = models.FloatField()
    lat = models.FloatField()

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["user", "city"], name="unique_map_origin_user_city"
            ),
        ]

    def __str__(self):
        return f"Search center for user {self.user_id} in {self.city}"


class AuthThrottleBucket(models.Model):
    """Persistent failure window shared across sessions and API workers."""

    scope = models.CharField(max_length=32)
    key_hash = models.CharField(max_length=64)
    failures = models.PositiveIntegerField(default=0)
    window_started_at = models.DateTimeField()
    blocked_until = models.DateTimeField(null=True, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["scope", "key_hash"], name="unique_auth_throttle_bucket"
            ),
        ]
        indexes = [models.Index(fields=["updated_at"])]

    def __str__(self):
        return f"Auth throttle bucket ({self.scope})"


class Invite(models.Model):
    """Single-use, expiring registration invite.

    Only the SHA-256 of the token is stored; the raw token appears exactly
    once, in the create response, embedded in the copyable registration URL.
    """

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    email = models.EmailField(blank=True)  # optional pre-binding
    token_hash = models.CharField(max_length=64, unique=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="invites_created",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField()
    used_at = models.DateTimeField(null=True, blank=True)
    used_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="invite_used",
    )
    revoked_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"Invite {self.id} ({self.email or 'any email'})"

    @property
    def status(self) -> str:
        if self.revoked_at:
            return "revoked"
        if self.used_at:
            return "used"
        if self.expires_at < timezone.now():
            return "expired"
        return "pending"


class MobileAccessToken(models.Model):
    """Revocable, opaque member credential. Only its SHA-256 digest is stored."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="mobile_tokens"
    )
    token_digest = models.CharField(max_length=64, unique=True)
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField()
    revoked_at = models.DateTimeField(null=True, blank=True)
    last_used_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        indexes = [models.Index(fields=["user", "expires_at"])]

    def __str__(self) -> str:
        return f"Mobile token for user {self.user_id}"
