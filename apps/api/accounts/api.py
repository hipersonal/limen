"""Limen admin API — session auth with two-phase TOTP login, invites,
invite-redeeming registration. See schemas.py for the request/response
contract; security.py for the pre-auth session mechanics."""

from django.conf import settings
from django.contrib.auth import authenticate, logout
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.db import transaction
from django.http import HttpResponse
from django.utils import timezone
from django.views.decorators.csrf import ensure_csrf_cookie
from ninja import NinjaAPI
from ninja.security import APIKeyCookie

from . import security
from .auth import session_auth, superuser_auth
from .models import Invite, User
from .schemas import (
    ErrorOut,
    InviteCreateIn,
    InviteCreateOut,
    InviteListOut,
    LoginIn,
    LoginOut,
    RegisterIn,
    RegisterValidateOut,
    SessionOut,
    TotpSetupOut,
    TotpVerifyIn,
    UserListOut,
)

# django-ninja ≥1.6: CSRF is enforced automatically for cookie-based auth
# (the session auth in auth.py). The PUBLIC mutating endpoints (login, totp/*, register)
# use CsrfCookieAuth below — no user required, but ninja's cookie-auth path
# still runs Django's CSRF validation. Login CSRF is a real attack; a plain
# @csrf_protect decorator can't be used because its response post-processing
# breaks on ninja's (status, dict) tuple returns.
api = NinjaAPI(title="Limen Admin API")


class CsrfCookieAuth(APIKeyCookie):
    """Passes every request through (no user requirement) while making ninja
    treat the operation as cookie-authenticated, which activates its CSRF
    check. Clients must have called GET /auth/csrf first."""

    param_name = "csrftoken"

    def authenticate(self, request, key):
        return True


csrf_cookie_auth = CsrfCookieAuth()


# ---- auth ------------------------------------------------------------------


@api.get("/auth/csrf", url_name="csrf")
@ensure_csrf_cookie
def get_csrf(request):
    return HttpResponse(status=204)


@api.post("/auth/login", auth=csrf_cookie_auth, response={200: LoginOut, 401: ErrorOut})
def auth_login(request, payload: LoginIn):
    identifier = payload.identifier.strip()
    # Accept email or username; email is unique so at most one match.
    username = identifier
    if "@" in identifier:
        match = User.objects.filter(email__iexact=identifier).first()
        username = match.username if match else identifier

    user = authenticate(request, username=username, password=payload.password)
    if user is None or not user.is_active:
        return 401, {"detail": "invalid_credentials"}

    security.start_pre_auth(request, user)
    if user.totp_confirmed:
        return 200, {"status": "mfa_required"}
    return 200, {"status": "mfa_setup_required"}


@api.post(
    "/auth/totp/verify",
    auth=csrf_cookie_auth,
    response={200: SessionOut, 401: ErrorOut},
)
def totp_verify(request, payload: TotpVerifyIn):
    user = security.get_pre_auth_user(request)
    if user is None:
        return 401, {"detail": "pre_auth_expired"}
    if not user.totp_confirmed or not security.verify_totp(
        user.totp_secret, payload.code
    ):
        if security.register_failed_attempt(request):
            return 401, {"detail": "pre_auth_expired"}
        return 401, {"detail": "invalid_code"}
    security.complete_login(request, user)
    return 200, {"user": user}


@api.post(
    "/auth/totp/setup/begin",
    auth=csrf_cookie_auth,
    response={200: TotpSetupOut, 401: ErrorOut},
)
def totp_setup_begin(request):
    user = security.get_pre_auth_user(request)
    if user is None:
        return 401, {"detail": "pre_auth_expired"}
    if user.totp_confirmed:
        # Re-enrolling with only a password would let a password thief swap
        # out the second factor. Enrollment is first-login only.
        return 401, {"detail": "already_enrolled"}
    import pyotp

    # Reuse the pending secret if this pre-auth session already has one, so a
    # remount (page refresh, duplicate tab) can't silently swap the QR out
    # from under a code the user already scanned. A genuinely fresh secret
    # only appears after a new login, since clear_pre_auth wipes this key.
    secret = request.session.get(security.PENDING_TOTP_KEY)
    if not secret:
        secret = pyotp.random_base32()
        request.session[security.PENDING_TOTP_KEY] = secret
    uri = security.provisioning_uri(secret, user.email or user.username)
    return 200, {"secret": secret, "otpauth_uri": uri, "qr_svg": security.qr_svg(uri)}


@api.post(
    "/auth/totp/setup/confirm",
    auth=csrf_cookie_auth,
    response={200: SessionOut, 400: ErrorOut, 401: ErrorOut},
)
def totp_setup_confirm(request, payload: TotpVerifyIn):
    user = security.get_pre_auth_user(request)
    if user is None:
        return 401, {"detail": "pre_auth_expired"}
    if user.totp_confirmed:
        return 401, {"detail": "already_enrolled"}
    secret = request.session.get(security.PENDING_TOTP_KEY, "")
    if not security.verify_totp(secret, payload.code):
        if security.register_failed_attempt(request):
            return 401, {"detail": "pre_auth_expired"}
        return 400, {"detail": "invalid_code"}
    user.totp_secret = secret
    user.totp_confirmed = True
    user.save(update_fields=["totp_secret", "totp_confirmed"])
    security.complete_login(request, user)
    return 200, {"user": user}


@api.post("/auth/logout", auth=session_auth)
def auth_logout(request):
    logout(request)
    return HttpResponse(status=204)


@api.get("/auth/me", auth=session_auth, response={200: SessionOut})
def auth_me(request):
    return 200, {"user": request.auth}


# ---- users / invites (superuser only) ---------------------------------------


@api.get("/users", auth=superuser_auth, response={200: UserListOut})
def list_users(request):
    return 200, {"items": list(User.objects.order_by("date_joined"))}


@api.post("/invites", auth=superuser_auth, response={201: InviteCreateOut})
def create_invite(request, payload: InviteCreateIn):
    raw, token_hash = security.new_invite_token()
    invite = Invite.objects.create(
        email=payload.email.strip(),
        token_hash=token_hash,
        created_by=request.auth,
        expires_at=timezone.now() + security.INVITE_TTL,
    )
    url = f"{settings.FRONTEND_ORIGIN}/admin/register?token={raw}"
    return 201, {
        "id": invite.id,
        "email": invite.email,
        "token": raw,
        "url": url,
        "expires_at": invite.expires_at,
    }


@api.get("/invites", auth=superuser_auth, response={200: InviteListOut})
def list_invites(request):
    return 200, {"items": list(Invite.objects.select_related("used_by"))}


# ---- registration (public, invite-gated) ------------------------------------


def _find_valid_invite(token: str) -> tuple[Invite | None, str | None]:
    if not token:
        return None, "missing_token"
    invite = Invite.objects.filter(token_hash=security.hash_invite_token(token)).first()
    if invite is None:
        return None, "invalid_token"
    if invite.status != "pending":
        return None, invite.status  # used | expired | revoked
    return invite, None


@api.get("/register/validate", response={200: RegisterValidateOut})
def register_validate(request, token: str = ""):
    invite, reason = _find_valid_invite(token)
    if invite is None:
        return 200, {"valid": False, "reason": reason}
    return 200, {"valid": True, "email": invite.email or None}


@api.post("/register", auth=csrf_cookie_auth, response={200: LoginOut, 400: ErrorOut})
def register(request, payload: RegisterIn):
    invite, reason = _find_valid_invite(payload.token)
    if invite is None:
        return 400, {"detail": reason or "invalid_token"}

    email = payload.email.strip().lower()
    if invite.email and invite.email.lower() != email:
        return 400, {"detail": "email_mismatch"}
    if not email:
        return 400, {"detail": "email_required"}
    if User.objects.filter(email__iexact=email).exists():
        return 400, {"detail": "email_taken"}

    try:
        validate_password(payload.password)
    except ValidationError as exc:
        return 400, {"detail": "; ".join(exc.messages)}

    with transaction.atomic():
        user = User.objects.create_user(
            username=email,
            email=email,
            password=payload.password,
            first_name=payload.name.strip(),
        )
        invite.used_at = timezone.now()
        invite.used_by = user
        invite.save(update_fields=["used_at", "used_by"])

    # Same enrollment path as a first-login superuser: pre-auth session, then
    # the SPA drives totp/setup/begin + confirm.
    security.start_pre_auth(request, user)
    return 200, {"status": "mfa_setup_required"}
