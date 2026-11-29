"""Session auth for the API: a Django session that has passed TOTP.

ninja's own ``django_auth`` accepts any authenticated Django session, and a
session can be authenticated without a second factor: anything that calls
Django's ``login()`` directly produces one. These classes also require the
marker that only ``security.complete_login`` sets.

Use them for every endpoint that needs a user, never ``django_auth``. CSRF is
still enforced by ninja, as for any cookie-based auth.
"""

from ninja.security import SessionAuth, SessionAuthSuperUser

from . import security


class MfaSessionAuth(SessionAuth):
    def authenticate(self, request, key):
        if not security.is_mfa_verified(request):
            return None
        return super().authenticate(request, key)


class MfaSuperuserAuth(SessionAuthSuperUser):
    def authenticate(self, request, key):
        if not security.is_mfa_verified(request):
            return None
        return super().authenticate(request, key)


session_auth = MfaSessionAuth()
superuser_auth = MfaSuperuserAuth()
