"""Session authentication for members and TOTP-verified operators."""

from ninja.security import SessionAuth, SessionAuthSuperUser

from . import security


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


session_auth = MfaSessionAuth()
superuser_auth = MfaSuperuserAuth()
