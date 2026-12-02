"""Limen admin API — session auth with two-phase TOTP login, invites,
invite-redeeming registration. See schemas.py for the request/response
contract; security.py for the pre-auth session mechanics."""

from django.conf import settings
from django.contrib.auth import authenticate, logout
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.db import transaction
from django.db.models import Count, Q
from django.http import HttpResponse
from django.utils import timezone
from django.views.decorators.csrf import ensure_csrf_cookie
from ninja import NinjaAPI
from ninja.security import APIKeyCookie

from listings.models import Listing
from server.cities import catalog

from . import security, throttling
from .auth import session_auth, superuser_auth
from .models import Invite, MapSearchOrigin, User
from .schemas import (
    DashboardOut,
    ErrorOut,
    InviteCreateIn,
    InviteCreateOut,
    InviteListOut,
    LoginIn,
    LoginOut,
    MapOriginOut,
    MapOriginPoint,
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


def _active_throttle(scopes, response):
    seconds = [
        value
        for scope, key in scopes
        if (value := throttling.retry_after(scope, key)) is not None
    ]
    if not seconds:
        return None
    response["Retry-After"] = str(max(seconds))
    return 429, {"detail": "rate_limited"}


def _record_auth_failure(scopes, response):
    seconds = throttling.record_failure_for_all(scopes)
    if seconds is None:
        return None
    response["Retry-After"] = str(seconds)
    return 429, {"detail": "rate_limited"}


def _registration_error(request, response, detail):
    limited = _record_auth_failure(
        [("registration_address", throttling.client_address(request))], response
    )
    return limited or (400, {"detail": detail})


# ---- auth ------------------------------------------------------------------


@api.get("/auth/csrf", url_name="csrf")
@ensure_csrf_cookie
def get_csrf(request):
    return HttpResponse(status=204)


@api.post(
    "/auth/login",
    auth=csrf_cookie_auth,
    response={200: LoginOut, 401: ErrorOut, 429: ErrorOut},
    exclude_none=True,
)
def auth_login(request, payload: LoginIn, response: HttpResponse):
    identifier = payload.identifier.strip()
    address = throttling.client_address(request)
    address_scope = [("login_address", address)]
    if limited := _active_throttle(address_scope, response):
        return limited

    # Accept email or username; email is unique so at most one match.
    username = identifier
    candidate = None
    if "@" in identifier:
        candidate = User.objects.filter(email__iexact=identifier).first()
        username = candidate.username if candidate else identifier

    if candidate is None:
        candidate = User.objects.filter(username__iexact=username).first()
    if candidate is None:
        account_keys = [f"identifier:{identifier.casefold()}"]
    else:
        # Lock both accepted identifiers plus the stable account ID, so a
        # caller cannot switch email/username to evade a per-account window.
        account_keys = sorted(
            {
                f"user:{candidate.pk}",
                f"email:{candidate.email.casefold()}",
                f"username:{candidate.username.casefold()}",
            }
        )
    scopes = [
        *(("login_account", key) for key in account_keys),
        ("login_address", address),
    ]
    if limited := _active_throttle(scopes, response):
        return limited

    user = authenticate(request, username=username, password=payload.password)
    if user is None or not user.is_active:
        if limited := _record_auth_failure(scopes, response):
            return limited
        return 401, {"detail": "invalid_credentials"}

    for key in account_keys:
        throttling.clear("login_account", key)

    if not security.requires_mfa(user):
        security.complete_password_login(request, user)
        return 200, {"status": "authenticated", "user": user}

    security.start_pre_auth(request, user)
    if user.totp_confirmed:
        return 200, {"status": "mfa_required"}
    return 200, {"status": "mfa_setup_required"}


@api.post(
    "/auth/totp/verify",
    auth=csrf_cookie_auth,
    response={200: SessionOut, 401: ErrorOut, 429: ErrorOut},
)
def totp_verify(request, payload: TotpVerifyIn, response: HttpResponse):
    user = security.get_pre_auth_user(request)
    if user is None:
        return 401, {"detail": "pre_auth_expired"}
    scopes = [
        ("totp_account", f"user:{user.pk}"),
        ("totp_address", throttling.client_address(request)),
    ]
    if limited := _active_throttle(scopes, response):
        return limited
    if not user.totp_confirmed or not security.verify_totp(
        user.totp_secret, payload.code
    ):
        limited = _record_auth_failure(scopes, response)
        if security.register_failed_attempt(request):
            if limited:
                return limited
            return 401, {"detail": "pre_auth_expired"}
        if limited:
            return limited
        return 401, {"detail": "invalid_code"}
    throttling.clear("totp_account", f"user:{user.pk}")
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
    response={200: SessionOut, 400: ErrorOut, 401: ErrorOut, 429: ErrorOut},
)
def totp_setup_confirm(request, payload: TotpVerifyIn, response: HttpResponse):
    user = security.get_pre_auth_user(request)
    if user is None:
        return 401, {"detail": "pre_auth_expired"}
    if user.totp_confirmed:
        return 401, {"detail": "already_enrolled"}
    scopes = [
        ("totp_account", f"user:{user.pk}"),
        ("totp_address", throttling.client_address(request)),
    ]
    if limited := _active_throttle(scopes, response):
        return limited
    secret = request.session.get(security.PENDING_TOTP_KEY, "")
    if not security.verify_totp(secret, payload.code):
        limited = _record_auth_failure(scopes, response)
        if security.register_failed_attempt(request):
            if limited:
                return limited
            return 401, {"detail": "pre_auth_expired"}
        if limited:
            return limited
        return 400, {"detail": "invalid_code"}
    throttling.clear("totp_account", f"user:{user.pk}")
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


@api.get("/auth/me/map-origin/{city}", auth=session_auth, response=MapOriginOut)
def get_map_origin(request, city: str, response: HttpResponse):
    response["Cache-Control"] = "private, no-store"
    point = MapSearchOrigin.objects.filter(user=request.auth, city=city).first()
    return {"point": point}


@api.put(
    "/auth/me/map-origin/{city}",
    auth=session_auth,
    response={204: None, 400: ErrorOut},
)
def save_map_origin(request, city: str, payload: MapOriginPoint):
    if not any(entry.slug == city for entry in catalog()[0]):
        return 400, {"detail": "unknown_city"}
    MapSearchOrigin.objects.update_or_create(
        user=request.auth, city=city, defaults=payload.model_dump()
    )
    return 204, None


# ---- users / invites (superuser only) ---------------------------------------


@api.get("/dashboard", auth=superuser_auth, response=DashboardOut)
def dashboard(request):
    listings = Listing.objects.filter(is_published=True)
    counts = listings.aggregate(
        listings=Count("pk"), services=Count("pk", filter=Q(kind=Listing.Kind.SERVICES))
    )
    return {
        **counts,
        "users": User.objects.count(),
        "invitations": Invite.objects.filter(
            used_at__isnull=True, revoked_at__isnull=True, expires_at__gt=timezone.now()
        ).count(),
        "recent_listings": list(listings.values("id", "title", "created_at")[:20]),
    }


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


@api.get("/register/validate", response={200: RegisterValidateOut, 429: ErrorOut})
def register_validate(request, response: HttpResponse, token: str = ""):
    scopes = [("registration_address", throttling.client_address(request))]
    if limited := _active_throttle(scopes, response):
        return limited
    invite, reason = _find_valid_invite(token)
    if invite is None:
        if limited := _record_auth_failure(scopes, response):
            return limited
        return 200, {"valid": False, "reason": reason}
    return 200, {"valid": True, "email": invite.email or None}


@api.post(
    "/register",
    auth=csrf_cookie_auth,
    response={200: LoginOut, 400: ErrorOut, 429: ErrorOut},
)
def register(request, payload: RegisterIn, response: HttpResponse):
    scopes = [("registration_address", throttling.client_address(request))]
    if limited := _active_throttle(scopes, response):
        return limited
    invite, reason = _find_valid_invite(payload.token)
    if invite is None:
        return _registration_error(request, response, reason or "invalid_token")

    email = payload.email.strip().lower()
    if invite.email and invite.email.lower() != email:
        return _registration_error(request, response, "email_mismatch")
    if not email:
        return _registration_error(request, response, "email_required")
    if User.objects.filter(email__iexact=email).exists():
        return _registration_error(request, response, "email_taken")

    try:
        validate_password(payload.password)
    except ValidationError as exc:
        return _registration_error(request, response, "; ".join(exc.messages))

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

    security.complete_password_login(request, user)
    return 200, {"status": "authenticated", "user": user}
