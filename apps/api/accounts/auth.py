"""Session authentication for members and TOTP-verified operators."""

import hashlib
from datetime import timedelta

from django.db.models import Q
from django.utils import timezone
from ninja.security import HttpBearer, SessionAuth, SessionAuthSuperUser

from . import security
from .models import MobileAccessToken


class MobileBearerAuth(HttpBearer):
    def authenticate(self, request, token):
        digest = hashlib.sha256(token.encode("utf-8")).hexdigest()
        credential = (
            MobileAccessToken.objects.select_related("user")
            .filter(
                token_digest=digest,
                revoked_at__isnull=True,
                expires_at__gt=timezone.now(),
                user__is_active=True,
                user__is_staff=False,
                user__is_superuser=False,
            )
            .first()
        )
        if credential is None:
            return None
        request.mobile_access_token = credential
        now = timezone.now()
        MobileAccessToken.objects.filter(pk=credential.pk).filter(
            Q(last_used_at__isnull=True)
            | Q(last_used_at__lt=now - timedelta(minutes=5))
        ).update(last_used_at=now)
        return credential.user


class MfaSessionAuth(SessionAuth):
    def authenticate(self, request, key):
        if not security.is_session_verified(request):
            return None
        return super().authenticate(request, key)


class MfaSuperuserAuth(SessionAuthSuperUser):
    def authenticate(self, request, key):
        if not security.is_mfa_verified(request):
            return None
        return super().authenticate(request, key)


mobile_bearer_auth = MobileBearerAuth()
session_auth = [MfaSessionAuth(), mobile_bearer_auth]
superuser_auth = MfaSuperuserAuth()
