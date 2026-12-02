"""The settings module refuses to boot in an unsafe configuration.

That guard is the safety net for anyone who deploys without reading the docs,
and it fires at import time, so each case needs a fresh interpreter.
"""

import os
import subprocess
import sys

from django.conf import settings
from django.http import HttpResponse
from django.middleware.security import SecurityMiddleware
from django.test import RequestFactory, SimpleTestCase, override_settings


def import_settings(**env):
    """Import config.settings in a clean process; returns the finished run."""
    clean = {k: v for k, v in os.environ.items() if not k.startswith("DJANGO_")}
    return subprocess.run(
        [
            sys.executable,
            "-c",
            "import config.settings; print(config.settings.SECURE_HSTS_SECONDS)",
        ],
        cwd=settings.BASE_DIR,
        env={**clean, **env},
        capture_output=True,
        text=True,
    )


class UnsafeConfigurationTests(SimpleTestCase):
    def test_local_development_needs_no_configuration(self):
        run = import_settings()
        self.assertEqual(run.returncode, 0, run.stderr)
        self.assertEqual(run.stdout.strip(), "0")

    def test_production_refuses_the_public_development_key(self):
        run = import_settings(DJANGO_DEBUG="0")
        self.assertNotEqual(run.returncode, 0)
        self.assertIn("DJANGO_SECRET_KEY must be set", run.stderr)

    def test_production_boots_with_its_own_key(self):
        run = import_settings(DJANGO_DEBUG="0", DJANGO_SECRET_KEY="a-real-key")
        self.assertEqual(run.returncode, 0, run.stderr)
        self.assertEqual(run.stdout.strip(), "31536000")

    def test_production_hsts_max_age_can_be_overridden(self):
        run = import_settings(
            DJANGO_DEBUG="0",
            DJANGO_SECRET_KEY="a-real-key",
            DJANGO_SECURE_HSTS_SECONDS="0",
        )
        self.assertEqual(run.returncode, 0, run.stderr)
        self.assertEqual(run.stdout.strip(), "0")

    def test_negative_hsts_max_age_fails_at_startup(self):
        run = import_settings(
            DJANGO_DEBUG="0",
            DJANGO_SECRET_KEY="a-real-key",
            DJANGO_SECURE_HSTS_SECONDS="-1",
        )
        self.assertNotEqual(run.returncode, 0)
        self.assertIn("cannot be negative", run.stderr)

    def test_debug_refuses_a_public_hostname(self):
        for hosts in (
            "limen.example.org",
            "localhost,limen.example.org",
            "*",
            "8.8.8.8",
        ):
            with self.subTest(hosts=hosts):
                run = import_settings(DJANGO_ALLOWED_HOSTS=hosts)
                self.assertNotEqual(run.returncode, 0)
                self.assertIn("names a public host", run.stderr)

    def test_debug_allows_private_and_loopback_addresses(self):
        """Developing the mobile app against a laptop's LAN or tailnet IP is
        the normal workflow, and it needs debug on."""
        for hosts in (
            "localhost",
            "127.0.0.1,[::1]",
            "192.168.1.20",
            "100.64.0.7",
            "app.localhost",
        ):
            with self.subTest(hosts=hosts):
                run = import_settings(DJANGO_ALLOWED_HOSTS=hosts)
                self.assertEqual(run.returncode, 0, run.stderr)


class HstsMiddlewareTests(SimpleTestCase):
    def test_hsts_is_returned_for_https_terminated_at_the_trusted_proxy(self):
        request = RequestFactory().get(
            "/api/server", HTTP_X_FORWARDED_PROTO="https"
        )

        with override_settings(SECURE_HSTS_SECONDS=31536000):
            middleware = SecurityMiddleware(lambda _request: HttpResponse("ok"))
            response = middleware(request)

        self.assertEqual(
            response["Strict-Transport-Security"], "max-age=31536000"
        )

    def test_hsts_is_not_returned_for_plain_http(self):
        request = RequestFactory().get("/api/server")

        with override_settings(SECURE_HSTS_SECONDS=31536000):
            middleware = SecurityMiddleware(lambda _request: HttpResponse("ok"))
            response = middleware(request)

        self.assertNotIn("Strict-Transport-Security", response)

    def test_hsts_can_be_disabled_by_instance_policy(self):
        request = RequestFactory().get(
            "/api/server", HTTP_X_FORWARDED_PROTO="https"
        )

        with override_settings(SECURE_HSTS_SECONDS=0):
            middleware = SecurityMiddleware(lambda _request: HttpResponse("ok"))
            response = middleware(request)

        self.assertNotIn("Strict-Transport-Security", response)
