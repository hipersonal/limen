"""Password sessions, operator TOTP enrollment, and invite-token hashing."""

import hashlib
import secrets
from datetime import timedelta

import pyotp
from django.contrib.auth import login
from django.utils import timezone

PRE_AUTH_USER_KEY = "pre_auth_user_id"
PRE_AUTH_AT_KEY = "pre_auth_at"
PRE_AUTH_ATTEMPTS_KEY = "pre_auth_attempts"
PENDING_TOTP_KEY = "pending_totp_secret"
# Set only by complete_login, to the user who passed the second factor. A
# Django session without it (anything made by a bare `login()`) is not a
# signed-in operator.
MFA_USER_KEY = "mfa_user_id"
PASSWORD_USER_KEY = "password_user_id"

PRE_AUTH_MAX_AGE = timedelta(minutes=5)
MAX_TOTP_ATTEMPTS = 5

TOTP_ISSUER = "Limen Admin"
INVITE_TTL = timedelta(days=7)


def requires_mfa(user) -> bool:
    return user.is_staff or user.is_superuser


def complete_password_login(request, user) -> None:
    """Open a member session without granting the operator MFA marker."""
    clear_pre_auth(request)
    login(request, user)
    request.session.pop(MFA_USER_KEY, None)
    request.session[PASSWORD_USER_KEY] = user.pk


def is_session_verified(request) -> bool:
    user = request.user
    if not user.is_authenticated:
        return False
    return is_mfa_verified(request) or (
        not requires_mfa(user) and request.session.get(PASSWORD_USER_KEY) == user.pk
    )


def start_pre_auth(request, user) -> None:
    request.session.cycle_key()
    # A pending enrollment secret belongs to the previous password step; the
    # next user must never inherit it.
    request.session.pop(PENDING_TOTP_KEY, None)
    request.session[PRE_AUTH_USER_KEY] = user.pk
    request.session[PRE_AUTH_AT_KEY] = timezone.now().isoformat()
    request.session[PRE_AUTH_ATTEMPTS_KEY] = 0


def clear_pre_auth(request) -> None:
    for key in (
        PRE_AUTH_USER_KEY,
        PRE_AUTH_AT_KEY,
        PRE_AUTH_ATTEMPTS_KEY,
        PENDING_TOTP_KEY,
    ):
        request.session.pop(key, None)


def get_pre_auth_user(request):
    """Return the pre-authenticated user, or None if the window expired."""
    from .models import User

    user_id = request.session.get(PRE_AUTH_USER_KEY)
    started = request.session.get(PRE_AUTH_AT_KEY)
    if not user_id or not started:
        return None
    started_at = timezone.datetime.fromisoformat(started)
    if timezone.now() - started_at > PRE_AUTH_MAX_AGE:
        clear_pre_auth(request)
        return None
    user = User.objects.filter(pk=user_id, is_active=True).first()
    return user if user is not None and requires_mfa(user) else None


def register_failed_attempt(request) -> bool:
    """Count a bad TOTP code; returns True when attempts are exhausted."""
    attempts = request.session.get(PRE_AUTH_ATTEMPTS_KEY, 0) + 1
    request.session[PRE_AUTH_ATTEMPTS_KEY] = attempts
    if attempts >= MAX_TOTP_ATTEMPTS:
        clear_pre_auth(request)
        return True
    return False


def complete_login(request, user) -> None:
    """Promote the pre-auth window to a real session.

    Only this path marks a session as having passed the second factor.
    """
    clear_pre_auth(request)
    login(request, user)
    # After login(): it flushes the session when someone else was signed in.
    request.session.pop(PASSWORD_USER_KEY, None)
    request.session[MFA_USER_KEY] = user.pk


def is_mfa_verified(request) -> bool:
    """True when this session's user is the one who passed the second factor."""
    user = request.user
    return user.is_authenticated and request.session.get(MFA_USER_KEY) == user.pk


def reset_totp_enrollment(users) -> int:
    """Clear the second factor for a queryset of users; returns how many.

    Each of them enrolls a new authenticator at their next sign-in.
    """
    return users.update(totp_confirmed=False, totp_secret="")


def verify_totp(secret: str, code: str) -> bool:
    """valid_window=1 tolerates ±30s of clock drift."""
    if not secret or not code:
        return False
    return pyotp.TOTP(secret).verify(code, valid_window=1)


def provisioning_uri(secret: str, email: str) -> str:
    return pyotp.TOTP(secret).provisioning_uri(name=email, issuer_name=TOTP_ISSUER)


def qr_svg(data: str) -> str:
    """QR code as an SVG string (no PIL dependency)."""
    import qrcode
    import qrcode.image.svg

    img = qrcode.make(data, image_factory=qrcode.image.svg.SvgPathImage)
    return img.to_string(encoding="unicode")


def new_invite_token() -> tuple[str, str]:
    """Return (raw_token, sha256_hash). Only the hash is stored."""
    raw = secrets.token_urlsafe(32)
    return raw, hash_invite_token(raw)


def hash_invite_token(raw: str) -> str:
    return hashlib.sha256(raw.encode()).hexdigest()
