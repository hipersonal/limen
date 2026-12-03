"""Database-backed rate limits for unauthenticated account operations.

The hashes avoid storing attempted usernames and addresses as limiter keys.
Client addresses from forwarding headers are accepted only when the immediate
peer is in an explicitly configured trusted proxy network.
"""

import ipaddress
import sqlite3
import time
from datetime import timedelta

from django.conf import settings
from django.db import OperationalError, connection, transaction
from django.utils import timezone
from django.utils.crypto import salted_hmac

from .models import AuthThrottleBucket


def retry_sqlite_table_lock(operation):
    """Retry a brief SQLite shared-cache lock, which ignores busy_timeout."""
    for attempt in range(5):
        try:
            return operation()
        except OperationalError as exc:
            cause = exc.__cause__
            error_code = getattr(cause, "sqlite_errorcode", None)
            is_sqlite_table_lock = (
                connection.vendor == "sqlite"
                and error_code is not None
                and error_code & 0xFF == sqlite3.SQLITE_LOCKED
            )
            if not is_sqlite_table_lock or attempt == 4:
                raise
            time.sleep(0.05 * (2**attempt))
    raise AssertionError("SQLite retry loop exhausted unexpectedly")


def client_address(request) -> str:
    """Return the peer address, honoring XFF only behind configured proxies."""
    peer_raw = request.META.get("REMOTE_ADDR", "")
    try:
        peer = ipaddress.ip_address(peer_raw)
    except ValueError:
        return "unknown"

    try:
        trusted_networks = [
            ipaddress.ip_network(value, strict=False)
            for value in settings.LIMEN_TRUSTED_PROXY_CIDRS
        ]
    except ValueError:
        # Invalid trust configuration must fail closed; never trust XFF.
        trusted_networks = []

    def trusted(address):
        return any(
            address.version == network.version and address in network
            for network in trusted_networks
        )

    if not trusted(peer):
        return peer.compressed

    chain = []
    for raw in request.META.get("HTTP_X_FORWARDED_FOR", "").split(","):
        try:
            chain.append(ipaddress.ip_address(raw.strip()))
        except ValueError:
            # Never use a partial, possibly client-controlled chain.
            return peer.compressed
    chain.append(peer)
    for address in reversed(chain):
        if not trusted(address):
            return address.compressed
    return peer.compressed


def digest(scope: str, value: str) -> str:
    # Django's SECRET_KEY keeps raw user identifiers and addresses out of this
    # table. SECRET_KEY rotation intentionally resets active throttles.
    return salted_hmac(
        "limen.auth-throttle", f"{scope}:{value}", secret=settings.SECRET_KEY
    ).hexdigest()


def _limits(scope: str) -> tuple[int, int]:
    config = {
        "login_account": (
            settings.LIMEN_LOGIN_FAILURES_PER_ACCOUNT,
            settings.LIMEN_LOGIN_RATE_WINDOW_SECONDS,
        ),
        "login_address": (
            settings.LIMEN_LOGIN_FAILURES_PER_ADDRESS,
            settings.LIMEN_LOGIN_RATE_WINDOW_SECONDS,
        ),
        "registration_address": (
            settings.LIMEN_REGISTRATION_FAILURES_PER_ADDRESS,
            settings.LIMEN_REGISTRATION_RATE_WINDOW_SECONDS,
        ),
        "totp_account": (
            settings.LIMEN_TOTP_FAILURES_PER_ACCOUNT,
            settings.LIMEN_TOTP_RATE_WINDOW_SECONDS,
        ),
        "totp_address": (
            settings.LIMEN_TOTP_FAILURES_PER_ADDRESS,
            settings.LIMEN_TOTP_RATE_WINDOW_SECONDS,
        ),
    }
    maximum, window = config[scope]
    return max(1, maximum), max(1, window)


def retry_after(scope: str, value: str, *, now=None) -> int | None:
    """Return whole seconds remaining in a lockout, if this key is blocked."""
    now = now or timezone.now()

    def find_bucket():
        return (
            AuthThrottleBucket.objects.filter(
                scope=scope, key_hash=digest(scope, value)
            )
            .only("blocked_until")
            .first()
        )

    bucket = retry_sqlite_table_lock(find_bucket)
    if bucket is None or bucket.blocked_until is None or bucket.blocked_until <= now:
        return None
    return max(1, int((bucket.blocked_until - now).total_seconds()))


def record_failure(scope: str, value: str, *, now=None) -> int | None:
    """Add a failure and return lockout seconds once the configured cap hits."""
    now = now or timezone.now()
    maximum, window_seconds = _limits(scope)
    key_hash = digest(scope, value)
    with transaction.atomic():
        AuthThrottleBucket.objects.get_or_create(
            scope=scope,
            key_hash=key_hash,
            defaults={"window_started_at": now},
        )
        bucket = AuthThrottleBucket.objects.select_for_update().get(
            scope=scope, key_hash=key_hash
        )
        if now - bucket.window_started_at >= timedelta(seconds=window_seconds):
            bucket.failures = 0
            bucket.window_started_at = now
            bucket.blocked_until = None
        bucket.failures += 1
        if bucket.failures >= maximum:
            bucket.blocked_until = now + timedelta(
                seconds=max(1, settings.LIMEN_AUTH_BLOCK_SECONDS)
            )
        bucket.save(
            update_fields=[
                "failures",
                "window_started_at",
                "blocked_until",
                "updated_at",
            ]
        )
        if bucket.blocked_until and bucket.blocked_until > now:
            return max(1, int((bucket.blocked_until - now).total_seconds()))
    return None


def record_failure_for_all(scopes: list[tuple[str, str]], *, now=None) -> int | None:
    """Record all relevant keys; return the largest active lockout duration."""
    durations = [
        retry_sqlite_table_lock(
            lambda scope=scope, value=value: record_failure(scope, value, now=now)
        )
        for scope, value in scopes
    ]
    active = [duration for duration in durations if duration is not None]
    return max(active) if active else None


def clear(scope: str, value: str) -> None:
    def delete_bucket():
        AuthThrottleBucket.objects.filter(
            scope=scope, key_hash=digest(scope, value)
        ).delete()

    retry_sqlite_table_lock(delete_bucket)


def clean_expired(*, before=None) -> int:
    """Delete old limiter state; intended for a periodic management command."""
    before = before or timezone.now() - timedelta(days=30)
    deleted, _ = AuthThrottleBucket.objects.filter(updated_at__lt=before).delete()
    return deleted
