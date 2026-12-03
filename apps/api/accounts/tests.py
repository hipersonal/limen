"""Tests for the accounts API: two-phase login, TOTP enrollment, invites and
invite-gated registration.

This is the code that decides who may operate a server, so the tests lean on
the refusals. Every way a request can be turned away should be turned away,
and a half-finished login must never read as a signed-in session.
"""

import json
import sqlite3
import uuid
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from io import StringIO
from threading import Barrier
from unittest import skipUnless
from unittest.mock import Mock, patch

import pyotp
from django.contrib.sessions.backends.base import UpdateError
from django.core.management import call_command
from django.core.management.base import CommandError
from django.db import OperationalError, close_old_connections, connection
from django.test import (
    Client,
    RequestFactory,
    SimpleTestCase,
    TestCase,
    TransactionTestCase,
    override_settings,
)
from django.utils import timezone

from listings.models import Listing

from . import security, throttling
from .models import AuthThrottleBucket, Invite, MapSearchOrigin, MobileAccessToken, User
from .testing import force_sign_in

PASSWORD = "correct horse battery staple"


def _response_payload(response):
    content_type = response.headers.get("Content-Type", "")
    if not content_type.startswith("application/json"):
        return {
            "error": "non_json_response",
            "content_type": content_type,
            "body": response.content[:500].decode("utf-8", errors="replace"),
        }
    return response.json()


def make_user(email="op@example.com", *, enrolled=True, superuser=False, **extra):
    """A user with a known password; `enrolled` means TOTP is set up."""
    user = User.objects.create_user(
        username=extra.pop("username", email),
        email=email,
        password=PASSWORD,
        is_staff=extra.pop("is_staff", superuser),
        is_superuser=superuser,
        **extra,
    )
    if enrolled:
        user.totp_secret = pyotp.random_base32()
        user.totp_confirmed = True
        user.save(update_fields=["totp_secret", "totp_confirmed"])
    return user


def wrong_code(secret: str) -> str:
    """A six-digit code the server must refuse: not the current one, nor the
    neighbouring windows it tolerates for clock drift."""
    totp = pyotp.TOTP(secret)
    now = timezone.now()
    accepted = {totp.at(now + timedelta(seconds=30 * step)) for step in range(-2, 3)}
    return next(code for code in ("000000", "000001") if code not in accepted)


# PBKDF2 is slow on purpose and nothing here depends on which hasher is used.
@override_settings(
    PASSWORD_HASHERS=["django.contrib.auth.hashers.MD5PasswordHasher"],
)
class AccountsTestCase(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.admin = make_user("admin@example.com", superuser=True)

    def setUp(self):
        self.client = Client()

    # ---- requests ----------------------------------------------------------

    def post(self, path, body=None, **extra):
        return self.client.post(
            path, data=json.dumps(body or {}), content_type="application/json", **extra
        )

    def password_step(self, user, password=PASSWORD):
        return self.post(
            "/api/auth/login", {"identifier": user.email, "password": password}
        )

    def code_step(self, user):
        code = pyotp.TOTP(user.totp_secret).now()
        return self.post("/api/auth/totp/verify", {"code": code})

    def sign_in(self, user):
        """Both factors, through the API, the way a browser does it."""
        self.assertEqual(self.password_step(user).json(), {"status": "mfa_required"})
        self.assertEqual(self.code_step(user).status_code, 200)

    def age_pre_auth(self, by=security.PRE_AUTH_MAX_AGE + timedelta(seconds=1)):
        session = self.client.session
        session[security.PRE_AUTH_AT_KEY] = (timezone.now() - by).isoformat()
        session.save()

    # ---- assertions --------------------------------------------------------

    def assertSignedOut(self):
        self.assertEqual(self.client.get("/api/auth/me").status_code, 401)

    def assertSignedInAs(self, email):
        response = self.client.get("/api/auth/me")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["user"]["email"], email)

    # ---- fixtures ----------------------------------------------------------

    def make_invite(self, *, email="", **fields):
        raw, token_hash = security.new_invite_token()
        invite = Invite.objects.create(
            **{
                "email": email,
                "token_hash": token_hash,
                "created_by": self.admin,
                "expires_at": timezone.now() + timedelta(days=1),
                **fields,
            }
        )
        return raw, invite


class MapSearchOriginTests(AccountsTestCase):
    def setUp(self):
        super().setUp()
        self.member = make_user("map-member@example.com", enrolled=False)
        self.assertEqual(
            self.password_step(self.member).json()["status"], "authenticated"
        )

    def test_a_member_can_save_and_read_their_search_center(self):
        response = self.client.put(
            "/api/auth/me/map-origin/example",
            data=json.dumps({"lng": 12.5, "lat": -40.25}),
            content_type="application/json",
        )
        self.assertEqual(response.status_code, 204)
        self.assertEqual(MapSearchOrigin.objects.count(), 1)

        response = self.client.get("/api/auth/me/map-origin/example")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"point": {"lng": 12.5, "lat": -40.25}})
        self.assertEqual(response["Cache-Control"], "private, no-store")

    def test_a_member_cannot_read_another_members_search_center(self):
        MapSearchOrigin.objects.create(
            user=self.admin, city="example", lng=12.5, lat=-40.25
        )

        response = self.client.get("/api/auth/me/map-origin/example")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"point": None})

    def test_unknown_cities_and_out_of_range_points_are_rejected(self):
        unknown_city = self.client.put(
            "/api/auth/me/map-origin/atlantis",
            data=json.dumps({"lng": 12.5, "lat": -40.25}),
            content_type="application/json",
        )
        out_of_range = self.client.put(
            "/api/auth/me/map-origin/example",
            data=json.dumps({"lng": 181, "lat": -40.25}),
            content_type="application/json",
        )
        self.assertEqual(unknown_city.status_code, 400)
        self.assertEqual(unknown_city.json(), {"detail": "unknown_city"})
        self.assertEqual(out_of_range.status_code, 422)
        self.assertEqual(MapSearchOrigin.objects.count(), 0)


# ---- first factor ------------------------------------------------------------


class LoginTests(AccountsTestCase):
    def test_member_can_sign_in_with_password_regardless_of_enrollment(self):
        for enrolled in (False, True):
            with self.subTest(enrolled=enrolled):
                user = make_user(f"member-{enrolled}@example.com", enrolled=enrolled)
                response = self.password_step(user)
                self.assertEqual(response.json()["status"], "authenticated")
                self.assertEqual(response.json()["user"]["id"], user.pk)
                self.assertSignedInAs(user.email)
                self.assertEqual(
                    self.post("/api/auth/totp/setup/begin").status_code, 401
                )
                self.assertEqual(self.client.get("/api/dashboard").status_code, 401)

    def test_member_session_cannot_become_operator_after_role_change(self):
        user = make_user(enrolled=False)
        self.password_step(user)
        User.objects.filter(pk=user.pk).update(is_staff=True, is_superuser=True)
        self.assertSignedOut()
        self.assertEqual(self.client.get("/api/dashboard").status_code, 401)
        self.assertEqual(
            self.password_step(user).json(), {"status": "mfa_setup_required"}
        )

    def test_enrolled_user_is_asked_for_a_code(self):
        user = make_user(is_staff=True)
        response = self.password_step(user)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"status": "mfa_required"})

    def test_unenrolled_user_is_sent_to_enrollment(self):
        user = make_user(enrolled=False, is_staff=True)
        self.assertEqual(
            self.password_step(user).json(), {"status": "mfa_setup_required"}
        )

    def test_password_alone_is_not_a_session(self):
        """Passing the first factor opens a window, nothing more."""
        user = make_user(is_staff=True)
        self.password_step(user)
        self.assertSignedOut()
        self.assertEqual(self.client.get("/api/users").status_code, 401)

    def test_accepts_the_email_in_any_case_or_the_username(self):
        make_user("op@example.com", username="olga", is_staff=True)
        for identifier in ("op@example.com", "  OP@Example.COM ", "olga"):
            with self.subTest(identifier=identifier):
                response = self.post(
                    "/api/auth/login", {"identifier": identifier, "password": PASSWORD}
                )
                self.assertEqual(response.json(), {"status": "mfa_required"})

    def test_wrong_password_and_unknown_user_look_the_same(self):
        """The response must not tell a caller which accounts exist."""
        user = make_user(is_staff=True)
        wrong = self.password_step(user, password="not the password")
        unknown = self.post(
            "/api/auth/login", {"identifier": "nobody@example.com", "password": "x"}
        )
        self.assertEqual(wrong.status_code, 401)
        self.assertEqual(unknown.status_code, 401)
        self.assertEqual(wrong.json(), {"detail": "invalid_credentials"})
        self.assertEqual(wrong.json(), unknown.json())

    def test_deactivated_user_cannot_log_in(self):
        user = make_user(is_staff=True)
        User.objects.filter(pk=user.pk).update(is_active=False)
        response = self.password_step(user)
        self.assertEqual(response.status_code, 401)
        self.assertEqual(response.json(), {"detail": "invalid_credentials"})

    def test_a_refused_password_opens_no_window(self):
        """A valid code is worthless to someone who never passed the password."""
        user = make_user(is_staff=True)
        self.password_step(user, password="not the password")
        response = self.code_step(user)
        self.assertEqual(response.status_code, 401)
        self.assertEqual(response.json(), {"detail": "pre_auth_expired"})
        self.assertSignedOut()


@override_settings(
    LIMEN_LOGIN_FAILURES_PER_ACCOUNT=2,
    LIMEN_LOGIN_FAILURES_PER_ADDRESS=20,
    LIMEN_LOGIN_RATE_WINDOW_SECONDS=900,
    LIMEN_REGISTRATION_FAILURES_PER_ADDRESS=2,
    LIMEN_REGISTRATION_RATE_WINDOW_SECONDS=900,
    LIMEN_TOTP_FAILURES_PER_ACCOUNT=2,
    LIMEN_TOTP_FAILURES_PER_ADDRESS=20,
    LIMEN_TOTP_RATE_WINDOW_SECONDS=900,
    LIMEN_AUTH_BLOCK_SECONDS=120,
)
class AuthRateLimitTests(AccountsTestCase):
    def test_password_failures_are_shared_across_browser_sessions(self):
        user = make_user(is_staff=True)
        first = self.password_step(user, password="wrong")
        self.assertEqual(first.status_code, 401)

        other_session = Client()
        blocked = other_session.post(
            "/api/auth/login",
            {"identifier": user.email, "password": "wrong"},
            content_type="application/json",
        )
        self.assertEqual(blocked.status_code, 429, blocked.content)
        self.assertEqual(blocked.json(), {"detail": "rate_limited"})
        self.assertEqual(blocked["Retry-After"], "120")

        valid_password_is_blocked_too = other_session.post(
            "/api/auth/login",
            {"identifier": user.username, "password": PASSWORD},
            content_type="application/json",
        )
        self.assertEqual(valid_password_is_blocked_too.status_code, 429)

    @override_settings(LIMEN_LOGIN_FAILURES_PER_ADDRESS=1)
    def test_address_limit_covers_different_account_identifiers(self):
        first = make_user("first@example.test")
        other = make_user("other@example.test")
        blocked = self.password_step(first, password="wrong")
        self.assertEqual(blocked.status_code, 429)
        next_account = self.post(
            "/api/auth/login",
            {"identifier": other.email, "password": "wrong"},
        )
        self.assertEqual(next_account.status_code, 429)

    @override_settings(LIMEN_LOGIN_FAILURES_PER_ACCOUNT=1)
    def test_account_limit_covers_both_identifiers_and_unknown_names(self):
        user = make_user("alias@example.test", username="alias-user")
        by_email = self.post(
            "/api/auth/login",
            {"identifier": user.email, "password": "wrong"},
        )
        by_username = self.post(
            "/api/auth/login",
            {"identifier": user.username, "password": "wrong"},
        )
        unknown = self.post(
            "/api/auth/login",
            {"identifier": "unknown-user", "password": "wrong"},
        )
        self.assertEqual(
            [by_email.status_code, by_username.status_code, unknown.status_code],
            [429, 429, 429],
        )
        self.assertEqual(by_email.json(), by_username.json())
        self.assertEqual(by_email.json(), unknown.json())

    def test_totp_failures_are_shared_across_pre_auth_sessions(self):
        user = make_user(is_staff=True)
        self.assertEqual(self.password_step(user).json(), {"status": "mfa_required"})
        invalid = wrong_code(user.totp_secret)
        first = self.post("/api/auth/totp/verify", {"code": invalid})
        self.assertEqual(first.status_code, 401)

        other_session = Client()
        password = other_session.post(
            "/api/auth/login",
            {"identifier": user.email, "password": PASSWORD},
            content_type="application/json",
        )
        self.assertEqual(password.json(), {"status": "mfa_required"})
        blocked = other_session.post(
            "/api/auth/totp/verify",
            {"code": invalid},
            content_type="application/json",
        )
        self.assertEqual(blocked.status_code, 429, blocked.content)

    def test_registration_failures_are_limited_by_address(self):
        body = {
            "token": "invalid",
            "name": "New Member",
            "email": "new@example.test",
            "password": "x",
        }
        first = self.post("/api/register", body)
        self.assertEqual(first.status_code, 400)
        second = self.post("/api/register", body)
        self.assertEqual(second.status_code, 429)
        self.assertEqual(second["Retry-After"], "120")

    def test_forwarded_addresses_are_used_only_from_trusted_proxy_networks(self):
        request = RequestFactory().get(
            "/",
            HTTP_X_FORWARDED_FOR="198.51.100.8, 192.0.2.10",
        )
        request.META["REMOTE_ADDR"] = "203.0.113.4"
        with override_settings(
            LIMEN_TRUSTED_PROXY_CIDRS=["203.0.113.0/24", "192.0.2.0/24"]
        ):
            self.assertEqual(throttling.client_address(request), "198.51.100.8")
            request.META["HTTP_X_FORWARDED_FOR"] = "198.51.100.8, invalid"
            self.assertEqual(throttling.client_address(request), "203.0.113.4")
        with override_settings(LIMEN_TRUSTED_PROXY_CIDRS=[]):
            self.assertEqual(throttling.client_address(request), "203.0.113.4")

    def test_two_hop_proxy_chain_trusts_the_local_apache_and_edge(self):
        request = RequestFactory().get(
            "/",
            HTTP_X_FORWARDED_FOR="198.51.100.8, 192.168.0.100",
        )
        request.META["REMOTE_ADDR"] = "127.0.0.1"
        with override_settings(
            LIMEN_TRUSTED_PROXY_CIDRS=["127.0.0.1/32", "192.168.0.100/32"]
        ):
            self.assertEqual(throttling.client_address(request), "198.51.100.8")
        with override_settings(LIMEN_TRUSTED_PROXY_CIDRS=["192.168.0.100/32"]):
            self.assertEqual(throttling.client_address(request), "127.0.0.1")

    def test_throttle_keys_are_hashed_and_prunable(self):
        now = timezone.now()
        throttling.record_failure("login_account", "user:123", now=now)
        bucket = AuthThrottleBucket.objects.get(scope="login_account")
        self.assertNotIn("user:123", bucket.key_hash)
        self.assertIsNone(throttling.retry_after("login_account", "user:123", now=now))
        self.assertEqual(throttling.clean_expired(before=now + timedelta(days=31)), 1)

    def test_cleanup_command_keeps_recent_buckets_and_reports_deletions(self):
        now = timezone.now()
        old_bucket = AuthThrottleBucket.objects.create(
            scope="login_account",
            key_hash="a" * 64,
            window_started_at=now - timedelta(days=31),
        )
        recent_bucket = AuthThrottleBucket.objects.create(
            scope="login_address",
            key_hash="b" * 64,
            window_started_at=now - timedelta(days=29),
        )
        AuthThrottleBucket.objects.filter(pk=old_bucket.pk).update(
            updated_at=now - timedelta(days=31)
        )
        AuthThrottleBucket.objects.filter(pk=recent_bucket.pk).update(
            updated_at=now - timedelta(days=29)
        )

        output = StringIO()
        call_command("cleanup_auth_throttles", stdout=output)

        self.assertFalse(AuthThrottleBucket.objects.filter(pk=old_bucket.pk).exists())
        self.assertTrue(AuthThrottleBucket.objects.filter(pk=recent_bucket.pk).exists())
        self.assertIn("Deleted 1 old throttle buckets.", output.getvalue())


@override_settings(
    LIMEN_LOGIN_FAILURES_PER_ACCOUNT=2,
    LIMEN_LOGIN_RATE_WINDOW_SECONDS=900,
    LIMEN_AUTH_BLOCK_SECONDS=120,
)
@skipUnless(
    connection.vendor == "postgresql", "row-lock concurrency is PostgreSQL-specific"
)
class AuthThrottleConcurrencyTests(TransactionTestCase):
    def test_parallel_failures_serialize_on_the_shared_bucket(self):
        now = timezone.now()
        throttling.record_failure("login_account", "parallel-user", now=now)
        barrier = Barrier(4)

        def fail_once():
            close_old_connections()
            try:
                barrier.wait(timeout=5)
                return throttling.record_failure(
                    "login_account", "parallel-user", now=now
                )
            finally:
                close_old_connections()

        with ThreadPoolExecutor(max_workers=4) as pool:
            list(pool.map(lambda _: fail_once(), range(4)))

        bucket = AuthThrottleBucket.objects.get(scope="login_account")
        self.assertEqual(bucket.failures, 5)
        self.assertIsNotNone(bucket.blocked_until)


# ---- second factor -----------------------------------------------------------


class TotpVerifyTests(AccountsTestCase):
    def test_requires_the_first_factor(self):
        user = make_user(is_staff=True)
        response = self.code_step(user)
        self.assertEqual(response.status_code, 401)
        self.assertEqual(response.json(), {"detail": "pre_auth_expired"})
        self.assertSignedOut()

    def test_a_valid_code_completes_the_login(self):
        user = make_user(is_staff=True, first_name="Olga Operator")
        self.password_step(user)
        response = self.code_step(user)
        self.assertEqual(response.status_code, 200)
        body = response.json()["user"]
        self.assertEqual(body["email"], user.email)
        self.assertEqual(body["name"], "Olga Operator")
        self.assertTrue(body["totp_enabled"])
        self.assertSignedInAs(user.email)

    def test_a_wrong_code_is_refused_and_signs_nobody_in(self):
        user = make_user(is_staff=True)
        self.password_step(user)
        response = self.post(
            "/api/auth/totp/verify", {"code": wrong_code(user.totp_secret)}
        )
        self.assertEqual(response.status_code, 401)
        self.assertEqual(response.json(), {"detail": "invalid_code"})
        self.assertSignedOut()

    def test_attempts_are_capped_and_the_window_closes(self):
        user = make_user(is_staff=True)
        self.password_step(user)
        bad = {"code": wrong_code(user.totp_secret)}
        for _ in range(security.MAX_TOTP_ATTEMPTS - 1):
            self.assertEqual(
                self.post("/api/auth/totp/verify", bad).json(),
                {"detail": "invalid_code"},
            )
        self.assertEqual(
            self.post("/api/auth/totp/verify", bad).json(),
            {"detail": "pre_auth_expired"},
        )
        # Guessing right on the next try must not resurrect the window.
        self.assertEqual(self.code_step(user).status_code, 401)
        self.assertSignedOut()

    def test_the_window_expires(self):
        user = make_user(is_staff=True)
        self.password_step(user)
        self.age_pre_auth()
        response = self.code_step(user)
        self.assertEqual(response.status_code, 401)
        self.assertEqual(response.json(), {"detail": "pre_auth_expired"})
        self.assertSignedOut()

    def test_a_secret_that_was_never_confirmed_is_not_trusted(self):
        """Enrollment that stopped halfway leaves a secret but no factor."""
        user = make_user(enrolled=False, is_staff=True)
        User.objects.filter(pk=user.pk).update(totp_secret=pyotp.random_base32())
        user.refresh_from_db()
        self.password_step(user)
        response = self.code_step(user)
        self.assertEqual(response.status_code, 401)
        self.assertEqual(response.json(), {"detail": "invalid_code"})
        self.assertSignedOut()

    def test_a_user_deactivated_mid_login_cannot_finish(self):
        user = make_user(is_staff=True)
        self.password_step(user)
        User.objects.filter(pk=user.pk).update(is_active=False)
        self.assertEqual(self.code_step(user).status_code, 401)
        self.assertSignedOut()

    def test_the_session_key_changes_at_each_step(self):
        """Session fixation: an id planted before login must not survive it."""
        user = make_user(is_staff=True)
        self.client.get("/api/auth/csrf")
        planted = self.client.session.session_key
        self.password_step(user)
        after_password = self.client.session.session_key
        self.code_step(user)
        after_code = self.client.session.session_key
        self.assertEqual(len({planted, after_password, after_code}), 3)


# ---- enrollment --------------------------------------------------------------


class TotpEnrollmentTests(AccountsTestCase):
    def begin(self):
        return self.post("/api/auth/totp/setup/begin")

    def confirm(self, code):
        return self.post("/api/auth/totp/setup/confirm", {"code": code})

    def start(self):
        """A first login: password accepted, factor not yet set up."""
        user = make_user(enrolled=False, is_staff=True)
        self.password_step(user)
        return user

    def test_begin_requires_the_first_factor(self):
        response = self.begin()
        self.assertEqual(response.status_code, 401)
        self.assertEqual(response.json(), {"detail": "pre_auth_expired"})

    def test_begin_returns_a_secret_a_uri_and_a_qr_code(self):
        user = self.start()
        response = self.begin()
        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertTrue(body["otpauth_uri"].startswith("otpauth://totp/"))
        self.assertIn(body["secret"], body["otpauth_uri"])
        self.assertIn(security.TOTP_ISSUER.replace(" ", "%20"), body["otpauth_uri"])
        self.assertIn(user.email.replace("@", "%40"), body["otpauth_uri"])
        self.assertIn("<svg", body["qr_svg"])

    def test_begin_does_not_enroll_anyone(self):
        user = self.start()
        self.begin()
        user.refresh_from_db()
        self.assertEqual(user.totp_secret, "")
        self.assertFalse(user.totp_confirmed)

    def test_begin_is_stable_across_a_refresh(self):
        """A remount must not swap the QR code under one already scanned."""
        self.start()
        self.assertEqual(self.begin().json()["secret"], self.begin().json()["secret"])

    def test_begin_does_not_carry_a_secret_over_to_the_next_login(self):
        """A new password step in the same browser session starts clean."""
        self.start()
        first = self.begin().json()["secret"]
        self.password_step(
            make_user("other@example.com", enrolled=False, is_staff=True)
        )
        self.assertNotEqual(self.begin().json()["secret"], first)

    def test_begin_is_refused_to_an_enrolled_user(self):
        """Otherwise a stolen password could replace the second factor."""
        user = make_user(is_staff=True)
        original = user.totp_secret
        self.password_step(user)
        response = self.begin()
        self.assertEqual(response.status_code, 401)
        self.assertEqual(response.json(), {"detail": "already_enrolled"})
        user.refresh_from_db()
        self.assertEqual(user.totp_secret, original)

    def test_confirm_with_the_right_code_enrolls_and_signs_in(self):
        user = self.start()
        secret = self.begin().json()["secret"]
        response = self.confirm(pyotp.TOTP(secret).now())
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.json()["user"]["totp_enabled"])
        user.refresh_from_db()
        self.assertTrue(user.totp_confirmed)
        self.assertEqual(user.totp_secret, secret)
        self.assertSignedInAs(user.email)

    def test_confirm_with_a_wrong_code_enrolls_nobody(self):
        user = self.start()
        secret = self.begin().json()["secret"]
        response = self.confirm(wrong_code(secret))
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.json(), {"detail": "invalid_code"})
        user.refresh_from_db()
        self.assertFalse(user.totp_confirmed)
        self.assertEqual(user.totp_secret, "")
        self.assertSignedOut()

    def test_confirm_needs_a_secret_from_begin(self):
        """No pending secret means nothing a code could be checked against."""
        self.start()
        response = self.confirm("123456")
        self.assertEqual(response.status_code, 400)
        self.assertSignedOut()

    def test_confirm_is_refused_to_an_enrolled_user(self):
        user = make_user(is_staff=True)
        self.password_step(user)
        response = self.confirm(pyotp.TOTP(user.totp_secret).now())
        self.assertEqual(response.status_code, 401)
        self.assertEqual(response.json(), {"detail": "already_enrolled"})
        self.assertSignedOut()

    def test_confirm_attempts_are_capped(self):
        user = self.start()
        secret = self.begin().json()["secret"]
        bad = wrong_code(secret)
        for _ in range(security.MAX_TOTP_ATTEMPTS - 1):
            self.assertEqual(self.confirm(bad).status_code, 400)
        self.assertEqual(self.confirm(bad).json(), {"detail": "pre_auth_expired"})
        self.assertEqual(self.confirm(pyotp.TOTP(secret).now()).status_code, 401)
        user.refresh_from_db()
        self.assertFalse(user.totp_confirmed)

    def test_an_enrolled_user_logs_in_with_the_new_factor(self):
        user = self.start()
        secret = self.begin().json()["secret"]
        self.confirm(pyotp.TOTP(secret).now())
        self.post("/api/auth/logout")
        self.assertSignedOut()

        self.assertEqual(self.password_step(user).json(), {"status": "mfa_required"})
        user.refresh_from_db()
        self.assertEqual(self.code_step(user).status_code, 200)
        self.assertSignedInAs(user.email)


class MobileTokenTests(AccountsTestCase):
    def setUp(self):
        super().setUp()
        self.member = make_user("mobile@example.com", enrolled=False)

    def issue_token(self, user=None):
        user = user or self.member
        return self.post(
            "/api/auth/token", {"identifier": user.email, "password": PASSWORD}
        )

    def test_token_login_returns_non_cacheable_bearer_and_stores_only_digest(self):
        response = self.issue_token()
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response["Cache-Control"], "no-store")
        self.assertEqual(response["Pragma"], "no-cache")
        body = response.json()
        self.assertEqual(body["token_type"], "Bearer")
        self.assertNotIn(
            body["access_token"],
            MobileAccessToken.objects.values_list("token_digest", flat=True),
        )
        self.assertEqual(MobileAccessToken.objects.count(), 1)
        self.assertFalse(response.cookies)

    def test_bearer_can_use_member_api_and_revocation_takes_effect(self):
        token = self.issue_token().json()["access_token"]
        headers = {"HTTP_AUTHORIZATION": f"Bearer {token}"}
        self.assertEqual(self.client.get("/api/auth/me", **headers).status_code, 200)
        self.assertEqual(
            self.client.get("/api/auth/me/map-origin/example", **headers).status_code,
            200,
        )
        updated = self.client.put(
            "/api/auth/me/map-origin/example",
            data=json.dumps({"lng": 12.5, "lat": -40.25}),
            content_type="application/json",
            **headers,
        )
        self.assertEqual(updated.status_code, 204)
        self.assertEqual(MapSearchOrigin.objects.get(user=self.member).lng, 12.5)
        self.assertEqual(
            self.client.post("/api/auth/token/logout", **headers).status_code, 204
        )
        self.assertEqual(self.client.get("/api/auth/me", **headers).status_code, 401)

    def test_members_can_list_and_revoke_their_active_device_tokens(self):
        current = self.issue_token().json()["access_token"]
        other = self.issue_token().json()["access_token"]
        current_headers = {"HTTP_AUTHORIZATION": f"Bearer {current}"}
        current_credential = (
            MobileAccessToken.objects.filter(user=self.member).order_by("pk").first()
        )
        other_credential = (
            MobileAccessToken.objects.filter(user=self.member)
            .exclude(pk=current_credential.pk)
            .get()
        )

        response = self.client.get("/api/auth/me/tokens", **current_headers)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response["Cache-Control"], "private, no-store")
        items = response.json()["items"]
        self.assertEqual(len(items), 2)
        self.assertFalse(items[0]["is_current"])
        self.assertTrue(items[1]["is_current"])
        self.assertNotIn(current, response.content.decode())
        self.assertNotIn(other, response.content.decode())

        revoked = self.client.delete(
            f"/api/auth/me/tokens/{other_credential.pk}", **current_headers
        )
        self.assertEqual(revoked.status_code, 204)
        self.assertEqual(
            self.client.get(
                "/api/auth/me", HTTP_AUTHORIZATION=f"Bearer {other}"
            ).status_code,
            401,
        )
        self.assertEqual(
            len(
                self.client.get("/api/auth/me/tokens", **current_headers).json()[
                    "items"
                ]
            ),
            1,
        )

    def test_a_member_cannot_revoke_another_members_token(self):
        current = self.issue_token().json()["access_token"]
        other = make_user("other-mobile@example.com", enrolled=False)
        other_token = self.issue_token(other).json()["access_token"]
        other_credential = MobileAccessToken.objects.get(user=other)
        response = self.client.delete(
            f"/api/auth/me/tokens/{other_credential.pk}",
            HTTP_AUTHORIZATION=f"Bearer {current}",
        )
        self.assertEqual(response.status_code, 404)
        self.assertEqual(
            self.client.get(
                "/api/auth/me", HTTP_AUTHORIZATION=f"Bearer {other_token}"
            ).status_code,
            200,
        )

    def test_web_session_can_revoke_a_lost_mobile_token(self):
        token = self.issue_token().json()["access_token"]
        credential = MobileAccessToken.objects.get(user=self.member)
        web_client = Client(enforce_csrf_checks=True)
        force_sign_in(web_client, self.member)
        csrf = web_client.get("/api/auth/csrf")
        self.assertEqual(
            web_client.delete(
                f"/api/auth/me/tokens/{credential.pk}",
                HTTP_X_CSRFTOKEN=csrf.cookies["csrftoken"].value,
            ).status_code,
            204,
        )
        self.assertEqual(
            Client()
            .get("/api/auth/me", HTTP_AUTHORIZATION=f"Bearer {token}")
            .status_code,
            401,
        )

    @override_settings(LIMEN_ACTIVE_MOBILE_TOKENS_PER_MEMBER=1)
    def test_configured_active_session_limit_can_be_recovered_by_revoking_a_token(self):
        first = self.issue_token()
        self.assertEqual(first.status_code, 200)
        blocked = self.issue_token()
        self.assertEqual(blocked.status_code, 429)
        self.assertEqual(blocked.json()["detail"], "mobile_token_limit_reached")
        token_id = MobileAccessToken.objects.get(user=self.member).pk
        self.assertEqual(
            self.client.delete(
                f"/api/auth/me/tokens/{token_id}",
                HTTP_AUTHORIZATION=f"Bearer {first.json()['access_token']}",
            ).status_code,
            204,
        )
        self.assertEqual(self.issue_token().status_code, 200)

    def test_invalid_expired_and_revoked_tokens_are_refused(self):
        self.assertEqual(
            self.client.get(
                "/api/auth/me", HTTP_AUTHORIZATION="Bearer unknown"
            ).status_code,
            401,
        )
        token = self.issue_token().json()["access_token"]
        credential = MobileAccessToken.objects.get(user=self.member)
        credential.expires_at = timezone.now() - timedelta(seconds=1)
        credential.save(update_fields=["expires_at"])
        self.assertEqual(
            self.client.get(
                "/api/auth/me", HTTP_AUTHORIZATION=f"Bearer {token}"
            ).status_code,
            401,
        )

    def test_operator_accounts_cannot_receive_mobile_tokens(self):
        response = self.issue_token(self.admin)
        self.assertEqual(response.status_code, 403)
        self.assertEqual(MobileAccessToken.objects.count(), 0)
        self.assertEqual(self.client.get("/api/users").status_code, 401)

    def test_mobile_login_uses_the_same_account_rate_limit(self):
        self.assertEqual(self.issue_token().status_code, 200)
        self.assertEqual(
            self.post(
                "/api/auth/login",
                {"identifier": self.member.email, "password": "wrong"},
            ).status_code,
            401,
        )

    def test_cleanup_command_prunes_old_expired_tokens_only(self):
        now = timezone.now()
        old_expired = MobileAccessToken.objects.create(
            user=self.member,
            token_digest="a" * 64,
            expires_at=now - timedelta(days=31),
        )
        recent_expired = MobileAccessToken.objects.create(
            user=self.member,
            token_digest="b" * 64,
            expires_at=now - timedelta(days=1),
        )
        old_revoked = MobileAccessToken.objects.create(
            user=self.member,
            token_digest="c" * 64,
            expires_at=now + timedelta(days=30),
            revoked_at=now - timedelta(days=31),
        )
        recent_revoked = MobileAccessToken.objects.create(
            user=self.member,
            token_digest="d" * 64,
            expires_at=now + timedelta(days=30),
            revoked_at=now - timedelta(days=1),
        )
        active = MobileAccessToken.objects.create(
            user=self.member,
            token_digest="e" * 64,
            expires_at=now + timedelta(days=30),
        )
        call_command("cleanup_mobile_tokens", stdout=StringIO())
        self.assertFalse(MobileAccessToken.objects.filter(pk=old_expired.pk).exists())
        self.assertFalse(MobileAccessToken.objects.filter(pk=old_revoked.pk).exists())
        self.assertTrue(MobileAccessToken.objects.filter(pk=recent_expired.pk).exists())
        self.assertTrue(MobileAccessToken.objects.filter(pk=recent_revoked.pk).exists())
        self.assertTrue(MobileAccessToken.objects.filter(pk=active.pk).exists())


@override_settings(
    LIMEN_ACTIVE_MOBILE_TOKENS_PER_MEMBER=1,
    PASSWORD_HASHERS=["django.contrib.auth.hashers.MD5PasswordHasher"],
)
class MobileTokenQuotaConcurrencyTests(TransactionTestCase):
    def setUp(self):
        self.member = make_user("mobile-token-concurrency@example.test", enrolled=False)

    def test_concurrent_mobile_signins_cannot_exceed_the_active_token_limit(self):
        barrier = Barrier(2)

        def issue_token():
            close_old_connections()
            try:
                client = Client()
                barrier.wait(timeout=5)
                response = client.post(
                    "/api/auth/token",
                    data=json.dumps(
                        {
                            "identifier": self.member.email,
                            "password": PASSWORD,
                        }
                    ),
                    content_type="application/json",
                )
                return response.status_code, response.json()
            finally:
                close_old_connections()

        with ThreadPoolExecutor(max_workers=2) as pool:
            responses = list(pool.map(lambda _: issue_token(), range(2)))

        self.assertCountEqual([status for status, _ in responses], [200, 429])
        refusal = next(body for status, body in responses if status == 429)
        self.assertEqual(refusal["detail"], "mobile_token_limit_reached")
        self.assertEqual(MobileAccessToken.objects.filter(user=self.member).count(), 1)


# ---- session -----------------------------------------------------------------


class SessionTests(AccountsTestCase):
    def test_me_is_for_signed_in_users_only(self):
        self.assertSignedOut()
        self.sign_in(self.admin)
        self.assertSignedInAs(self.admin.email)

    def test_me_describes_the_user_and_nothing_secret(self):
        self.sign_in(self.admin)
        response = self.client.get("/api/auth/me")
        self.assertEqual(response["Cache-Control"], "private, no-store")
        user = response.json()["user"]
        self.assertEqual(
            set(user),
            {
                "id",
                "username",
                "email",
                "name",
                "is_superuser",
                "totp_enabled",
                "date_joined",
            },
        )
        self.assertTrue(user["is_superuser"])
        self.assertNotIn(self.admin.totp_secret, response.content.decode())

    def test_logout_ends_the_session(self):
        self.sign_in(self.admin)
        self.assertEqual(self.post("/api/auth/logout").status_code, 204)
        self.assertSignedOut()

    def test_logout_needs_a_session(self):
        self.assertEqual(self.post("/api/auth/logout").status_code, 401)


# ---- the second factor is not optional ---------------------------------------


class SecondFactorGateTests(AccountsTestCase):
    """A Django session is not a signed-in operator until it has passed TOTP.

    `force_login` stands in for every way of getting a session without the
    second factor: it calls Django's own `login()`, exactly as a stock admin
    login form does.
    """

    def test_a_session_without_the_second_factor_is_refused(self):
        self.client.force_login(self.admin)
        self.assertSignedOut()
        self.assertEqual(self.client.get("/api/users").status_code, 401)
        self.assertEqual(self.client.get("/api/invites").status_code, 401)
        self.assertEqual(self.post("/api/invites").status_code, 401)
        self.assertEqual(self.post("/api/auth/logout").status_code, 401)
        self.assertFalse(Invite.objects.exists())

    def test_the_second_factor_belongs_to_the_user_who_passed_it(self):
        member = make_user("member@example.com")
        self.client.force_login(self.admin)
        session = self.client.session
        session[security.MFA_USER_KEY] = member.pk
        session.save()
        self.assertSignedOut()
        self.assertEqual(self.client.get("/api/users").status_code, 401)

    def test_every_endpoint_that_needs_a_user_needs_the_second_factor(self):
        """One endpoint wired to ninja's own `django_auth` reopens the hole."""
        from config.urls import api

        schemes = set()
        for path in api.get_openapi_schema()["paths"].values():
            for operation in path.values():
                for requirement in operation.get("security", []):
                    schemes.update(requirement)
        self.assertEqual(
            schemes,
            {
                "CsrfCookieAuth",
                "MfaSessionAuth",
                "MfaSuperuserAuth",
                "MobileBearerAuth",
            },
        )


class DjangoAdminTests(AccountsTestCase):
    """Django admin can reset anyone's second factor, so it sits behind it."""

    def assertSentToItsLogin(self, response):
        self.assertEqual(response.status_code, 302)
        self.assertTrue(response["Location"].startswith("/django-admin/login/"))

    def post_password(self):
        return self.client.post(
            "/django-admin/login/",
            {
                "username": self.admin.username,
                "password": PASSWORD,
                "next": "/django-admin/",
            },
        )

    def test_a_password_alone_does_not_open_it(self):
        self.post_password()
        self.assertSignedOut()
        self.assertEqual(self.client.get("/api/users").status_code, 401)
        self.assertEqual(self.post("/api/invites").status_code, 401)
        self.assertSentToItsLogin(self.client.get("/django-admin/"))

    @override_settings(FRONTEND_ORIGIN="https://limen.example.org")
    def test_its_login_page_is_the_web_sign_in(self):
        for response in (self.client.get("/django-admin/login/"), self.post_password()):
            self.assertRedirects(
                response,
                "https://limen.example.org/admin/login",
                fetch_redirect_response=False,
            )

    def test_a_session_without_the_second_factor_does_not_open_it(self):
        self.client.force_login(self.admin)
        self.assertSentToItsLogin(self.client.get("/django-admin/"))
        self.assertSentToItsLogin(self.client.get("/django-admin/accounts/user/"))

    def test_both_factors_open_it(self):
        self.sign_in(self.admin)
        self.assertEqual(self.client.get("/django-admin/").status_code, 200)
        self.assertEqual(
            self.client.get("/django-admin/accounts/user/").status_code, 200
        )
        self.assertRedirects(
            self.client.get("/django-admin/login/"),
            "/django-admin/",
            fetch_redirect_response=False,
        )

    def test_it_stays_staff_only(self):
        member = make_user("member@example.com")
        self.assertEqual(self.password_step(member).json()["status"], "authenticated")
        self.assertSentToItsLogin(self.client.get("/django-admin/"))

    def test_the_reset_action_sends_a_user_back_to_enrollment(self):
        member = make_user("member@example.com")
        self.sign_in(self.admin)
        response = self.client.post(
            "/django-admin/accounts/user/",
            {"action": "reset_totp_enrollment", "_selected_action": [member.pk]},
        )
        self.assertEqual(response.status_code, 302)
        member.refresh_from_db()
        self.assertFalse(member.totp_confirmed)
        self.assertEqual(member.totp_secret, "")
        self.admin.refresh_from_db()
        self.assertTrue(self.admin.totp_confirmed)


class ResetTotpCommandTests(AccountsTestCase):
    """The way back in for an operator who lost their authenticator."""

    def reset(self, identifier):
        out = StringIO()
        call_command("reset_totp", identifier, stdout=out)
        return out.getvalue()

    def test_finds_the_user_by_email_or_username(self):
        user = make_user("op@example.com", username="olga", is_staff=True)
        for identifier in ("  OP@Example.com ", "olga"):
            with self.subTest(identifier=identifier):
                User.objects.filter(pk=user.pk).update(
                    totp_confirmed=True, totp_secret=pyotp.random_base32()
                )
                self.assertIn("op@example.com", self.reset(identifier))
                user.refresh_from_db()
                self.assertFalse(user.totp_confirmed)
                self.assertEqual(user.totp_secret, "")

    def test_the_user_enrolls_again_at_their_next_sign_in(self):
        user = make_user(is_staff=True)
        self.reset(user.email)
        self.assertEqual(
            self.password_step(user).json(), {"status": "mfa_setup_required"}
        )
        self.assertTrue(user.check_password(PASSWORD))

    def test_an_unknown_user_is_an_error_and_changes_nobody(self):
        with self.assertRaises(CommandError):
            self.reset("nobody@example.com")
        self.admin.refresh_from_db()
        self.assertTrue(self.admin.totp_confirmed)


# ---- users and invites (superuser only) --------------------------------------


class UserAndInviteAdminTests(AccountsTestCase):
    def setUp(self):
        super().setUp()
        self.member = make_user("member@example.com")

    def as_member(self):
        force_sign_in(self.client, self.member)

    def as_admin(self):
        force_sign_in(self.client, self.admin)

    def test_every_operation_is_superuser_only(self):
        operations = [
            lambda: self.client.get("/api/dashboard"),
            lambda: self.client.get("/api/users"),
            lambda: self.client.get("/api/invites"),
            lambda: self.post("/api/invites", {"email": "new@example.com"}),
        ]
        for label, sign_in in (("anonymous", lambda: None), ("member", self.as_member)):
            sign_in()
            for operation in operations:
                with self.subTest(who=label):
                    self.assertEqual(operation().status_code, 401)
        self.assertFalse(Invite.objects.exists())

    def test_dashboard_counts_live_records_and_lists_only_published_items(self):
        self.as_admin()
        now = timezone.now()
        for state in ({}, {"used_at": now}, {"revoked_at": now}, {"expires_at": now}):
            fields = {"expires_at": now + timedelta(days=1), **state}
            Invite.objects.create(
                created_by=self.admin, token_hash=uuid.uuid4().hex, **fields
            )
        service = Listing.objects.create(
            owner=self.member,
            title="Repair",
            category="home",
            kind=Listing.Kind.SERVICES,
        )
        goods = Listing.objects.create(
            owner=self.member, title="Book", category="goods"
        )
        Listing.objects.create(
            owner=self.member, title="Hidden", category="services", is_published=False
        )

        response = self.client.get("/api/dashboard")
        self.assertEqual(response.status_code, 200)
        result = response.json()
        self.assertEqual(
            {
                key: result[key]
                for key in ("users", "listings", "services", "invitations")
            },
            {
                "users": User.objects.count(),
                "listings": 2,
                "services": 1,
                "invitations": 1,
            },
        )
        self.assertEqual(
            [row["id"] for row in result["recent_listings"]], [goods.id, service.id]
        )

    def test_user_list_shows_people_never_credentials(self):
        self.as_admin()
        response = self.client.get("/api/users")
        self.assertEqual(response.status_code, 200)
        items = response.json()["items"]
        self.assertEqual(
            [item["email"] for item in items],
            ["admin@example.com", "member@example.com"],
        )
        raw = response.content.decode()
        for secret in (self.admin.totp_secret, self.member.totp_secret):
            self.assertNotIn(secret, raw)
        self.assertNotIn("password", raw)

    def test_a_new_invite_reveals_its_token_once_and_stores_only_the_hash(self):
        self.as_admin()
        response = self.post("/api/invites", {"email": "new@example.com"})
        self.assertEqual(response.status_code, 201)
        body = response.json()
        invite = Invite.objects.get(pk=body["id"])
        self.assertEqual(invite.token_hash, security.hash_invite_token(body["token"]))
        self.assertNotEqual(invite.token_hash, body["token"])
        self.assertEqual(invite.created_by, self.admin)
        self.assertEqual(invite.status, "pending")

        # The list never repeats the token, so a leaked list is not a leaked invite.
        listed = self.client.get("/api/invites").content.decode()
        self.assertNotIn(body["token"], listed)
        self.assertNotIn(invite.token_hash, listed)

    @override_settings(FRONTEND_ORIGIN="https://limen.example.org")
    def test_the_invite_link_points_at_the_web_app(self):
        self.as_admin()
        body = self.post("/api/invites").json()
        self.assertEqual(
            body["url"],
            f"https://limen.example.org/admin/register?token={body['token']}",
        )

    def test_an_invite_lasts_a_week(self):
        self.as_admin()
        self.post("/api/invites")
        lifetime = Invite.objects.get().expires_at - timezone.now()
        self.assertAlmostEqual(
            lifetime.total_seconds(), security.INVITE_TTL.total_seconds(), delta=60
        )

    def test_an_invite_may_be_bound_to_an_email_or_left_open(self):
        self.as_admin()
        bound = self.post("/api/invites", {"email": "  Ana@Example.com "}).json()
        self.assertEqual(bound["email"], "Ana@Example.com")
        self.assertEqual(self.post("/api/invites").json()["email"], "")

    def test_the_invite_list_reports_status_and_who_redeemed(self):
        self.make_invite(
            email="used@example.com", used_at=timezone.now(), used_by=self.member
        )
        self.make_invite(
            email="expired@example.com", expires_at=timezone.now() - timedelta(hours=1)
        )
        self.make_invite(email="revoked@example.com", revoked_at=timezone.now())
        self.make_invite(email="pending@example.com")

        self.as_admin()
        response = self.client.get("/api/invites")
        self.assertEqual(response.status_code, 200)
        items = response.json()["items"]
        self.assertEqual(
            {item["email"]: item["status"] for item in items},
            {
                "used@example.com": "used",
                "expired@example.com": "expired",
                "revoked@example.com": "revoked",
                "pending@example.com": "pending",
            },
        )
        by_email = {item["email"]: item for item in items}
        self.assertEqual(
            by_email["used@example.com"]["used_by_email"], "member@example.com"
        )
        self.assertIsNone(by_email["pending@example.com"]["used_by_email"])
        # Newest first.
        self.assertEqual(items[0]["email"], "pending@example.com")
        self.assertEqual(
            set(items[0]),
            {"id", "email", "status", "created_at", "expires_at", "used_by_email"},
        )


class MemberInviteTests(AccountsTestCase):
    def setUp(self):
        super().setUp()
        self.member = make_user("member-inviter@example.com", enrolled=False)

    def sign_in_member(self):
        force_sign_in(self.client, self.member)

    def create_invite(self, email=""):
        return self.post("/api/auth/me/invites", {"email": email})

    def test_members_can_issue_and_list_personal_invites(self):
        self.assertEqual(self.client.get("/api/auth/me/invites").status_code, 401)
        self.sign_in_member()
        response = self.create_invite("friend@example.test")
        self.assertEqual(response.status_code, 201, response.content)
        self.assertEqual(response["Cache-Control"], "private, no-store")
        body = response.json()
        invite = Invite.objects.get(pk=body["id"])
        self.assertEqual(invite.created_by, self.member)
        self.assertEqual(invite.email, "friend@example.test")
        self.assertEqual(invite.token_hash, security.hash_invite_token(body["token"]))
        self.assertNotIn(body["token"], invite.token_hash)

        listed = self.client.get("/api/auth/me/invites")
        self.assertEqual(listed.status_code, 200)
        self.assertEqual(listed["Cache-Control"], "private, no-store")
        self.assertEqual(listed.json()["used_in_window"], 1)
        self.assertEqual(listed.json()["limit"], 3)
        self.assertEqual(listed.json()["items"][0]["status"], "pending")
        self.assertNotIn(body["token"], listed.content.decode())

    def test_redeeming_a_member_invite_records_the_invitation_relationship(self):
        self.sign_in_member()
        created = self.create_invite("friend@example.test")
        self.assertEqual(created.status_code, 201)
        registration = self.post(
            "/api/register",
            {
                "token": created.json()["token"],
                "name": "Friend",
                "email": "friend@example.test",
                "password": PASSWORD,
            },
        )
        self.assertEqual(registration.status_code, 200, registration.content)
        invite = Invite.objects.get(pk=created.json()["id"])
        self.assertEqual(invite.created_by, self.member)
        self.assertEqual(invite.used_by.email, "friend@example.test")
        force_sign_in(self.client, self.member)
        own_invites = self.client.get("/api/auth/me/invites").json()
        self.assertEqual(own_invites["items"][0]["status"], "used")
        self.assertEqual(
            own_invites["items"][0]["used_by_email"], "friend@example.test"
        )

    @override_settings(LIMEN_MEMBER_INVITES_PER_30_DAYS=1)
    def test_quota_counts_used_and_revoked_invites_and_returns_retry_after(self):
        self.sign_in_member()
        created = self.create_invite()
        self.assertEqual(created.status_code, 201)
        limited = self.create_invite()
        self.assertEqual(limited.status_code, 429)
        self.assertGreater(int(limited["Retry-After"]), 0)
        self.assertEqual(limited.json()["detail"], "member_invite_limit_reached")

        invite = Invite.objects.get(created_by=self.member)
        revoke = self.client.delete(f"/api/auth/me/invites/{invite.pk}")
        self.assertEqual(revoke.status_code, 204)
        self.assertEqual(self.create_invite().status_code, 429)

    def test_members_can_only_revoke_their_own_pending_invite(self):
        self.sign_in_member()
        own = self.create_invite().json()
        other = make_user("other-inviter@example.com", enrolled=False)
        _, other_invite = self.make_invite(created_by=other)
        self.assertEqual(
            self.client.delete(f"/api/auth/me/invites/{other_invite.pk}").status_code,
            404,
        )
        self.assertEqual(
            self.client.delete(f"/api/auth/me/invites/{own['id']}").status_code,
            204,
        )
        raw = self.client.get("/api/register/validate", {"token": own["token"]}).json()
        self.assertEqual(raw["reason"], "revoked")

    def test_invalid_email_and_disabled_policy_are_rejected(self):
        self.sign_in_member()
        invalid = self.create_invite("not an email")
        self.assertEqual(invalid.status_code, 400)
        self.assertEqual(invalid.json()["detail"], "invalid_email")
        with override_settings(LIMEN_MEMBER_INVITES_PER_30_DAYS=0):
            disabled = self.create_invite()
        self.assertEqual(disabled.status_code, 403)
        self.assertEqual(disabled.json()["detail"], "member_invites_disabled")


@override_settings(LIMEN_MEMBER_INVITES_PER_30_DAYS=1)
class MemberInviteQuotaConcurrencyTests(TransactionTestCase):
    def setUp(self):
        self.member = make_user("invite-quota-concurrency@example.test", enrolled=False)
        signed_in = Client()
        force_sign_in(signed_in, self.member)
        self.session_cookie = signed_in.cookies["sessionid"].value

    def test_concurrent_invite_creation_cannot_exceed_the_member_quota(self):
        barrier = Barrier(2)

        def create_invite():
            close_old_connections()
            try:
                client = Client()
                client.cookies["sessionid"] = self.session_cookie
                barrier.wait(timeout=5)
                response = client.post(
                    "/api/auth/me/invites",
                    data=json.dumps({"email": ""}),
                    content_type="application/json",
                )
                return response.status_code, response.json(), response.headers
            finally:
                close_old_connections()

        with ThreadPoolExecutor(max_workers=2) as pool:
            responses = list(pool.map(lambda _: create_invite(), range(2)))

        self.assertCountEqual([status for status, _, _ in responses], [201, 429])
        limited = next(item for item in responses if item[0] == 429)
        self.assertEqual(limited[1]["detail"], "member_invite_limit_reached")
        self.assertGreater(int(limited[2]["Retry-After"]), 0)
        self.assertEqual(Invite.objects.filter(created_by=self.member).count(), 1)


@override_settings(LIMEN_REGISTRATION_FAILURES_PER_ADDRESS=100)
class InviteRedemptionConcurrencyTests(TransactionTestCase):
    def setUp(self):
        self.inviter = make_user("invite-concurrency@example.test", enrolled=False)
        self.raw_token, token_hash = security.new_invite_token()
        self.invite = Invite.objects.create(
            email="",
            token_hash=token_hash,
            created_by=self.inviter,
            expires_at=timezone.now() + security.INVITE_TTL,
        )

    @skipUnless(connection.vendor == "sqlite", "SQLite shared-cache lock behavior")
    def test_invite_lookup_retries_a_shared_cache_table_lock(self):
        from accounts import api as accounts_api

        locked = OperationalError("database table is locked")
        cause = sqlite3.OperationalError("database table is locked")
        cause.sqlite_errorcode = sqlite3.SQLITE_LOCKED_SHAREDCACHE
        locked.__cause__ = cause
        queryset = Mock()
        queryset.first.side_effect = [locked, self.invite]
        with (
            patch("accounts.api.Invite.objects.filter", return_value=queryset),
            patch("accounts.throttling.time.sleep"),
        ):
            invite, reason = accounts_api._find_valid_invite(self.raw_token)

        self.assertEqual(queryset.first.call_count, 2)
        self.assertEqual(invite, self.invite)
        self.assertIsNone(reason)

    @skipUnless(connection.vendor == "sqlite", "SQLite shared-cache lock behavior")
    def test_email_precheck_retries_a_shared_cache_table_lock(self):
        from accounts import api as accounts_api

        locked = OperationalError("database table is locked")
        cause = sqlite3.OperationalError("database table is locked")
        cause.sqlite_errorcode = sqlite3.SQLITE_LOCKED_SHAREDCACHE
        locked.__cause__ = cause
        queryset = Mock()
        queryset.exists.side_effect = [locked, True]
        with (
            patch("accounts.api.User.objects.filter", return_value=queryset),
            patch("accounts.throttling.time.sleep"),
        ):
            exists = accounts_api._member_email_exists("member@example.test")

        self.assertEqual(queryset.exists.call_count, 2)
        self.assertTrue(exists)

    @skipUnless(connection.vendor == "sqlite", "SQLite shared-cache lock behavior")
    def test_session_save_retries_a_lock_wrapped_by_django(self):
        from accounts.middleware import _save_session_with_sqlite_retry

        locked = OperationalError("database table is locked")
        cause = sqlite3.OperationalError("database table is locked")
        cause.sqlite_errorcode = sqlite3.SQLITE_LOCKED_SHAREDCACHE
        locked.__cause__ = cause
        update_error = UpdateError()
        update_error.__context__ = locked
        save = Mock(side_effect=[update_error, None])
        with patch("accounts.middleware.time.sleep"):
            _save_session_with_sqlite_retry(save)

        self.assertEqual(save.call_count, 2)

    def test_one_invite_token_cannot_register_two_accounts_concurrently(self):
        emails = ("invite-first@example.test", "invite-second@example.test")
        barrier = Barrier(len(emails))

        def redeem(email):
            close_old_connections()
            try:
                client = Client()
                barrier.wait(timeout=5)
                response = client.post(
                    "/api/register",
                    data=json.dumps(
                        {
                            "token": self.raw_token,
                            "name": "Invited member",
                            "email": email,
                            "password": PASSWORD,
                        }
                    ),
                    content_type="application/json",
                )
                return response.status_code, _response_payload(response)
            finally:
                close_old_connections()

        with ThreadPoolExecutor(max_workers=len(emails)) as pool:
            statuses = list(pool.map(redeem, emails))

        self.assertCountEqual(
            [status for status, _ in statuses],
            [200, 400],
            msg=f"Concurrent registration responses: {statuses!r}",
        )
        self.assertEqual(User.objects.filter(email__in=emails).count(), 1)
        self.invite.refresh_from_db()
        self.assertIsNotNone(self.invite.used_at)
        self.assertIn(self.invite.used_by.email, emails)

    def test_two_invites_cannot_create_the_same_email_concurrently(self):
        second_raw, second_hash = security.new_invite_token()
        second_invite = Invite.objects.create(
            email="",
            token_hash=second_hash,
            created_by=self.inviter,
            expires_at=timezone.now() + security.INVITE_TTL,
        )
        credentials = (
            (self.raw_token, "same-member@example.test"),
            (second_raw, "Same-Member@example.test"),
        )
        barrier = Barrier(len(credentials))
        redeem_barrier = Barrier(len(credentials))

        def redeem(token, email):
            close_old_connections()
            try:
                client = Client()
                barrier.wait(timeout=5)
                response = client.post(
                    "/api/register",
                    data=json.dumps(
                        {
                            "token": token,
                            "name": "Same member",
                            "email": email,
                            "password": PASSWORD,
                        }
                    ),
                    content_type="application/json",
                )
                return response.status_code, _response_payload(response)
            finally:
                close_old_connections()

        def concurrently_redeem(invite, user):
            redeem_barrier.wait(timeout=5)
            return original_redeem(invite, user)

        from accounts import api as accounts_api

        original_redeem = accounts_api._redeem_invite
        with (
            patch("accounts.api._redeem_invite", side_effect=concurrently_redeem),
            ThreadPoolExecutor(max_workers=len(credentials)) as pool,
        ):
            responses = list(pool.map(lambda item: redeem(*item), credentials))

        self.assertCountEqual(
            [status for status, _ in responses],
            [200, 400],
            msg=f"Concurrent duplicate-email responses: {responses!r}",
        )
        refusal = next(body for status, body in responses if status == 400)
        self.assertEqual(refusal["detail"], "email_taken")
        self.assertEqual(
            User.objects.filter(email__iexact="same-member@example.test").count(), 1
        )
        self.invite.refresh_from_db()
        second_invite.refresh_from_db()
        self.assertCountEqual(
            [self.invite.status, second_invite.status], ["used", "pending"]
        )


# ---- registration ------------------------------------------------------------


class RegisterValidateTests(AccountsTestCase):
    def validate(self, token):
        return self.client.get("/api/register/validate", {"token": token})

    def test_a_pending_invite_is_valid_and_needs_no_login(self):
        raw, _ = self.make_invite(email="ana@example.com")
        response = self.validate(raw)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response["Cache-Control"], "private, no-store")
        self.assertEqual(response.json()["valid"], True)
        self.assertEqual(response.json()["email"], "ana@example.com")

    def test_an_open_invite_names_no_email(self):
        raw, _ = self.make_invite()
        self.assertIsNone(self.validate(raw).json()["email"])

    def test_every_dead_invite_says_why(self):
        past = timezone.now() - timedelta(hours=1)
        cases = {
            "used": {"used_at": past, "used_by": self.admin},
            "expired": {"expires_at": past},
            "revoked": {"revoked_at": past},
        }
        for reason, fields in cases.items():
            with self.subTest(reason=reason):
                raw, _ = self.make_invite(**fields)
                body = self.validate(raw).json()
                self.assertFalse(body["valid"])
                self.assertEqual(body["reason"], reason)

    def test_missing_and_unknown_tokens_are_told_apart(self):
        self.assertEqual(self.validate("").json()["reason"], "missing_token")
        self.assertEqual(self.validate("guess").json()["reason"], "invalid_token")


class RegisterTests(AccountsTestCase):
    def register(self, token, **fields):
        body = {
            "token": token,
            "name": "Ana Ruiz",
            "email": "ana@example.com",
            "password": PASSWORD,
            **fields,
        }
        return self.post("/api/register", body)

    def assertRefused(self, response, detail):
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.json()["detail"], detail)

    def test_registering_creates_an_ordinary_account_and_spends_the_invite(self):
        raw, invite = self.make_invite()
        response = self.register(raw, email="  Ana@Example.COM ")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["status"], "authenticated")
        self.assertEqual(response.json()["user"]["email"], "ana@example.com")

        user = User.objects.get(email="ana@example.com")
        self.assertEqual(user.username, "ana@example.com")
        self.assertEqual(user.first_name, "Ana Ruiz")
        self.assertTrue(user.check_password(PASSWORD))
        self.assertFalse(user.is_superuser)
        self.assertFalse(user.is_staff)
        self.assertFalse(user.totp_confirmed)

        invite.refresh_from_db()
        self.assertEqual(invite.status, "used")
        self.assertEqual(invite.used_by, user)

    def test_registration_signs_in_the_member_without_totp(self):
        raw, _ = self.make_invite()
        self.register(raw)
        self.assertSignedInAs("ana@example.com")
        self.assertEqual(self.post("/api/auth/totp/setup/begin").status_code, 401)
        self.assertEqual(self.client.get("/api/users").status_code, 401)
        self.assertEqual(self.post("/api/invites").status_code, 401)

    def test_an_invite_works_once(self):
        raw, _ = self.make_invite()
        self.assertEqual(self.register(raw).status_code, 200)
        self.assertRefused(self.register(raw, email="bob@example.com"), "used")
        self.assertFalse(User.objects.filter(email="bob@example.com").exists())

    def test_dead_and_unknown_invites_are_refused(self):
        past = timezone.now() - timedelta(hours=1)
        expired, _ = self.make_invite(expires_at=past)
        revoked, _ = self.make_invite(revoked_at=past)
        self.assertRefused(self.register(expired), "expired")
        self.assertRefused(self.register(revoked), "revoked")
        self.assertRefused(self.register("guess"), "invalid_token")
        self.assertRefused(self.register(""), "missing_token")
        self.assertFalse(User.objects.filter(email="ana@example.com").exists())

    def test_a_bound_invite_only_admits_its_own_email(self):
        raw, invite = self.make_invite(email="Ana@Example.com")
        self.assertRefused(
            self.register(raw, email="eve@example.com"), "email_mismatch"
        )
        invite.refresh_from_db()
        self.assertEqual(invite.status, "pending")
        # Same address in a different case is the same address.
        self.assertEqual(self.register(raw, email="ana@EXAMPLE.com").status_code, 200)

    def test_an_address_already_in_use_is_refused(self):
        make_user("ana@example.com")
        raw, invite = self.make_invite()
        self.assertRefused(self.register(raw, email="ANA@example.com"), "email_taken")
        invite.refresh_from_db()
        self.assertEqual(invite.status, "pending")

    def test_an_open_invite_still_needs_an_email(self):
        raw, _ = self.make_invite()
        self.assertRefused(self.register(raw, email="   "), "email_required")

    def test_a_weak_password_is_refused_and_the_invite_survives(self):
        raw, invite = self.make_invite()
        response = self.register(raw, password="abc")
        self.assertEqual(response.status_code, 400)
        self.assertIn("too short", response.json()["detail"])
        self.assertFalse(User.objects.filter(email="ana@example.com").exists())
        invite.refresh_from_db()
        self.assertEqual(invite.status, "pending")


# ---- CSRF ----------------------------------------------------------------------


class CsrfTests(AccountsTestCase):
    """The test client skips CSRF by default; these tests switch it on."""

    def setUp(self):
        self.client = Client(enforce_csrf_checks=True)

    def token(self):
        self.client.get("/api/auth/csrf")
        return self.client.cookies["csrftoken"].value

    def test_the_csrf_endpoint_hands_out_a_cookie(self):
        response = self.client.get("/api/auth/csrf")
        self.assertEqual(response.status_code, 204)
        self.assertEqual(response["Cache-Control"], "private, no-store")
        self.assertIn("csrftoken", response.cookies)

    def test_public_writes_are_refused_without_a_token(self):
        """Login CSRF is a real attack: it signs the victim in as the attacker."""
        for path in (
            "/api/auth/login",
            "/api/auth/totp/verify",
            "/api/auth/totp/setup/begin",
            "/api/auth/totp/setup/confirm",
            "/api/register",
        ):
            with self.subTest(path=path):
                self.assertEqual(self.post(path).status_code, 403)

    def test_login_works_with_the_token(self):
        user = make_user(is_staff=True)
        response = self.post(
            "/api/auth/login",
            {"identifier": user.email, "password": PASSWORD},
            HTTP_X_CSRFTOKEN=self.token(),
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"status": "mfa_required"})

    def test_a_wrong_token_is_refused(self):
        self.token()
        response = self.post(
            "/api/auth/login",
            {"identifier": "op@example.com", "password": PASSWORD},
            HTTP_X_CSRFTOKEN="not-the-token",
        )
        self.assertEqual(response.status_code, 403)

    def test_signed_in_writes_are_refused_without_a_token(self):
        force_sign_in(self.client, self.admin)
        self.assertEqual(self.post("/api/invites").status_code, 403)
        self.assertEqual(self.post("/api/auth/logout").status_code, 403)
        self.assertFalse(Invite.objects.exists())
        self.assertSignedInAs(self.admin.email)

        token = self.token()
        self.assertEqual(
            self.post("/api/invites", HTTP_X_CSRFTOKEN=token).status_code, 201
        )
        self.assertEqual(
            self.post("/api/auth/logout", HTTP_X_CSRFTOKEN=token).status_code, 204
        )


# ---- helpers and model -------------------------------------------------------


class SecurityHelperTests(SimpleTestCase):
    def test_invite_tokens_are_unique_and_only_their_hash_is_derivable(self):
        raw, token_hash = security.new_invite_token()
        other, _ = security.new_invite_token()
        self.assertNotEqual(raw, other)
        self.assertNotEqual(raw, token_hash)
        self.assertEqual(security.hash_invite_token(raw), token_hash)
        self.assertRegex(token_hash, r"^[0-9a-f]{64}$")

    def test_verify_totp_accepts_the_current_code_only(self):
        secret = pyotp.random_base32()
        self.assertTrue(security.verify_totp(secret, pyotp.TOTP(secret).now()))
        self.assertFalse(security.verify_totp(secret, wrong_code(secret)))
        long_ago = timezone.now() - timedelta(minutes=2)
        self.assertFalse(security.verify_totp(secret, pyotp.TOTP(secret).at(long_ago)))

    def test_verify_totp_refuses_empty_input(self):
        secret = pyotp.random_base32()
        self.assertFalse(security.verify_totp("", "123456"))
        self.assertFalse(security.verify_totp(secret, ""))


class InviteStatusTests(TestCase):
    """`status` decides whether a link still works, so precedence matters."""

    def invite(self, **fields):
        creator = User.objects.create_user(username="c", email="c@example.com")
        return Invite(
            token_hash="x" * 64,
            created_by=creator,
            expires_at=timezone.now() + timedelta(days=1),
            **fields,
        )

    def test_pending(self):
        self.assertEqual(self.invite().status, "pending")

    def test_expired(self):
        invite = self.invite()
        invite.expires_at = timezone.now() - timedelta(seconds=1)
        self.assertEqual(invite.status, "expired")

    def test_revoked_outranks_used_which_outranks_expired(self):
        now = timezone.now()
        invite = self.invite(used_at=now)
        invite.expires_at = now - timedelta(days=1)
        self.assertEqual(invite.status, "used")
        invite.revoked_at = now
        self.assertEqual(invite.status, "revoked")
