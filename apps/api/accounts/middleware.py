"""Retry transient SQLite locks while Django persists database sessions."""

import sqlite3
import time

from django.contrib.sessions.backends.base import UpdateError
from django.contrib.sessions.middleware import SessionMiddleware
from django.db import OperationalError, connection


def _caused_by_sqlite_table_lock(error: BaseException) -> bool:
    """Find a shared-cache lock even when Django wrapped it in UpdateError."""
    pending = [error]
    seen = set()
    while pending:
        current = pending.pop()
        if id(current) in seen:
            continue
        seen.add(id(current))
        if isinstance(current, OperationalError):
            cause = current.__cause__
            error_code = getattr(cause, "sqlite_errorcode", None)
            if error_code is not None and error_code & 0xFF == sqlite3.SQLITE_LOCKED:
                return True
        if current.__cause__ is not None:
            pending.append(current.__cause__)
        if current.__context__ is not None:
            pending.append(current.__context__)
    return False


def _save_session_with_sqlite_retry(save):
    """Retry transient session write locks without hiding real update errors."""
    for attempt in range(5):
        try:
            return save()
        except (OperationalError, UpdateError) as exc:
            if (
                connection.vendor != "sqlite"
                or not _caused_by_sqlite_table_lock(exc)
                or attempt == 4
            ):
                raise
            time.sleep(0.05 * (2**attempt))


class SQLiteSessionLockRetryMiddleware(SessionMiddleware):
    """Keep Django's session behavior and retry shared-cache write contention."""

    def process_response(self, request, response):
        session = getattr(request, "session", None)
        if session is None or connection.vendor != "sqlite":
            return super().process_response(request, response)

        original_save = session.save

        def save_with_retry(*args, **kwargs):
            return _save_session_with_sqlite_retry(
                lambda: original_save(*args, **kwargs)
            )

        session.save = save_with_retry
        try:
            return super().process_response(request, response)
        finally:
            session.save = original_save


class AuthenticatedApiNoStoreMiddleware:
    """Prevent private API responses and errors from being stored by caches.

    Ninja sets ``request.auth`` after a route's authentication succeeds. Applying
    the policy here covers new member and operator endpoints by default while
    leaving public API responses and their explicit caching rules untouched.
    """

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        response = self.get_response(request)
        if request.path.startswith("/api/") and (
            getattr(request, "auth", None) is not None or response.status_code >= 400
        ):
            response["Cache-Control"] = "private, no-store"
        return response
