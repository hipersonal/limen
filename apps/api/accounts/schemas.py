"""Pydantic schemas — this file is the API contract the SPA builds against.

Frontend counterpart: apps/web/src/lib/api.ts (fetch wrapper) and the
apps/web/src/pages/admin/* pages.
"""

from datetime import datetime
from uuid import UUID

from ninja import Schema
from pydantic import Field

# ---- auth ------------------------------------------------------------------


class LoginIn(Schema):
    identifier: str  # email or username
    password: str


class TotpVerifyIn(Schema):
    code: str


class TotpSetupOut(Schema):
    secret: str
    otpauth_uri: str
    qr_svg: str


class UserOut(Schema):
    id: int
    username: str
    email: str
    name: str
    is_superuser: bool
    totp_enabled: bool
    date_joined: datetime

    @staticmethod
    def resolve_name(obj):
        return obj.get_full_name() or obj.first_name or ""

    @staticmethod
    def resolve_totp_enabled(obj):
        return bool(obj.totp_confirmed)


class LoginOut(Schema):
    status: str  # "authenticated" | "mfa_required" | "mfa_setup_required"
    user: UserOut | None = None


class MobileTokenOut(Schema):
    access_token: str
    token_type: str = "Bearer"
    expires_at: datetime
    user: UserOut


class MobileTokenSummaryOut(Schema):
    id: int
    created_at: datetime
    expires_at: datetime
    last_used_at: datetime | None
    is_current: bool | None


class MobileTokenListOut(Schema):
    items: list[MobileTokenSummaryOut]


class SessionOut(Schema):
    user: UserOut


class ErrorOut(Schema):
    detail: str


class MapOriginPoint(Schema):
    lng: float = Field(ge=-180, le=180)
    lat: float = Field(ge=-85.051129, le=85.051129)


class MapOriginOut(Schema):
    point: MapOriginPoint | None


# ---- users / invites -------------------------------------------------------


class UserListOut(Schema):
    items: list[UserOut]


class InviteCreateIn(Schema):
    email: str = ""


class InviteCreateOut(Schema):
    id: UUID
    email: str
    token: str  # raw token — returned only here
    url: str
    expires_at: datetime


class InviteOut(Schema):
    id: UUID
    email: str
    status: str
    created_at: datetime
    expires_at: datetime
    used_by_email: str | None = None

    @staticmethod
    def resolve_used_by_email(obj):
        return obj.used_by.email if obj.used_by else None


class InviteListOut(Schema):
    items: list[InviteOut]


class MemberInviteListOut(Schema):
    items: list[InviteOut]
    used_in_window: int
    limit: int


# ---- registration ----------------------------------------------------------


class RegisterValidateOut(Schema):
    valid: bool
    email: str | None = None
    reason: str | None = None


class RegisterIn(Schema):
    token: str
    name: str
    email: str
    password: str


class DashboardListingOut(Schema):
    id: int
    title: str
    created_at: datetime


class DashboardOut(Schema):
    users: int
    listings: int
    services: int
    invitations: int
    recent_listings: list[DashboardListingOut]
