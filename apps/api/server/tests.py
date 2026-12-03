"""Tests for the server identity endpoint and the branding behind it.

This is the first request a mobile client makes against an address someone
typed, so the handshake fields and the public/no-auth shape are the contract
that everything else depends on.
"""

import json
import tempfile
from pathlib import Path

from django.conf import settings
from django.core.checks import run_checks
from django.core.exceptions import ImproperlyConfigured
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import Client, SimpleTestCase, TestCase, override_settings

from accounts.models import User
from accounts.testing import force_sign_in

from .api import API_VERSION, SOFTWARE
from .branding import (
    MAX_ASSET_BYTES,
    MAX_PALETTE_FAMILIES,
    MAX_PALETTE_TONES,
    PNG_SIGNATURE,
)
from .cities import load_cities
from .models import BrandAsset, Branding

SPAIN = {
    "slug": "bcn",
    "name": "Barcelona",
    "country_code": "ES",
    "center_lng": 2.1734,
    "center_lat": 41.3851,
    "zoom": 12,
}
CHILE = {
    "slug": "scl",
    "name": "Santiago",
    "country_code": "CL",
    "center_lng": -70.6693,
    "center_lat": -33.4489,
    "zoom": 11,
    "bounds_km": 35,
}


class CatalogFileMixin:
    """Writes a catalog to a throwaway file, since the loader is keyed by path."""

    def catalog(self, content):
        with tempfile.NamedTemporaryFile(
            "w", suffix=".json", delete=False, encoding="utf-8"
        ) as handle:
            self.addCleanup(Path(handle.name).unlink, missing_ok=True)
            handle.write(content if isinstance(content, str) else json.dumps(content))
        return handle.name


class ServerInfoTests(TestCase):
    def setUp(self):
        self.client = Client(SERVER_NAME="localhost")

    def get(self):
        return self.client.get("/api/server")

    def test_is_public_and_needs_no_cookie(self):
        """A client typing an address has no session and no CSRF token yet."""
        response = self.get()
        self.assertEqual(response.status_code, 200)
        self.assertNotIn("Set-Cookie", response.headers)
        self.assertNotEqual(
            response.headers.get("Cache-Control"), "private, no-store"
        )

    def test_advertises_the_handshake(self):
        """Without these, a client cannot tell a Limen server from any other
        URL that happens to return 200 with JSON."""
        body = self.get().json()
        self.assertEqual(body["software"], SOFTWARE)
        self.assertEqual(body["api_version"], API_VERSION)

    def test_carries_everything_a_client_configures_itself_from(self):
        body = self.get().json()
        for field in (
            "name",
            "description",
            "default_locale",
            "locales",
            "cities",
            "default_city",
            "tile_url",
            "signup",
        ):
            self.assertIn(field, body)

        city = body["cities"][0]
        for field in ("slug", "name", "country_code", "center_lng", "center_lat"):
            self.assertIn(field, city)

    def test_default_city_is_one_of_the_listed_cities(self):
        """A default nothing covers would point the map at nowhere."""
        body = self.get().json()
        self.assertIn(body["default_city"], [c["slug"] for c in body["cities"]])

    @override_settings(
        LIMEN_SERVER_NAME="Feria de Barracas",
        LIMEN_TILE_URL="https://tiles.example.org/planet",
    )
    def test_identity_is_env_driven(self):
        """Redeploying elsewhere is configuration, never a code change — the
        mobile client ships centrally and reads all of this from here."""
        body = self.get().json()
        self.assertEqual(body["name"], "Feria de Barracas")
        self.assertEqual(body["tile_url"], "https://tiles.example.org/planet")

    def test_ships_a_neutral_catalog(self):
        """Out of the box nobody's real place is advertised."""
        body = self.get().json()
        self.assertEqual([c["slug"] for c in body["cities"]], ["example"])
        self.assertEqual(body["default_city"], "example")

    def test_branding_is_present_and_empty_on_a_fresh_server(self):
        branding = self.get().json()["branding"]
        self.assertIsNone(branding["logo_url"])
        self.assertIsNone(branding["favicon_url"])
        self.assertEqual(
            branding["colors"], {"primary": None, "secondary": None, "neutral": None}
        )
        # No palette generated yet, which is how a client knows to keep the
        # design system's own.
        self.assertEqual(branding["palette"], {})


class CityCatalogTests(CatalogFileMixin, TestCase):
    def setUp(self):
        self.client = Client(SERVER_NAME="localhost")

    def get(self):
        return self.client.get("/api/server").json()

    def test_serves_the_cities_a_deployment_configures(self):
        with self.settings(LIMEN_CITIES_FILE=self.catalog([SPAIN, CHILE])):
            body = self.get()
        self.assertEqual([c["slug"] for c in body["cities"]], ["bcn", "scl"])
        self.assertEqual(body["cities"][0]["name"], "Barcelona")
        self.assertEqual(body["cities"][0]["bounds_km"], 50.0)
        self.assertEqual(body["cities"][1]["bounds_km"], 35.0)

    def test_opens_on_the_first_city_by_default(self):
        with self.settings(LIMEN_CITIES_FILE=self.catalog([SPAIN, CHILE])):
            self.assertEqual(self.get()["default_city"], "bcn")

    def test_opens_on_the_configured_default_city(self):
        with self.settings(
            LIMEN_CITIES_FILE=self.catalog([SPAIN, CHILE]), LIMEN_DEFAULT_CITY="scl"
        ):
            self.assertEqual(self.get()["default_city"], "scl")

    def test_a_default_nothing_covers_falls_back_to_a_listed_city(self):
        with self.settings(
            LIMEN_CITIES_FILE=self.catalog([SPAIN]), LIMEN_DEFAULT_CITY="elsewhere"
        ):
            self.assertEqual(self.get()["default_city"], "bcn")


class CityCatalogValidationTests(CatalogFileMixin, SimpleTestCase):
    """A bad catalog must say what is wrong, where, at boot."""

    def assertRejected(self, content, *fragments):
        with (
            self.settings(LIMEN_CITIES_FILE=self.catalog(content)),
            self.assertRaises(ImproperlyConfigured) as caught,
        ):
            load_cities()
        for fragment in fragments:
            self.assertIn(fragment, str(caught.exception))

    def test_rejects_a_missing_file(self):
        with (
            self.settings(LIMEN_CITIES_FILE="/nonexistent/cities.json"),
            self.assertRaisesMessage(ImproperlyConfigured, "cannot be read"),
        ):
            load_cities()

    def test_rejects_invalid_json(self):
        self.assertRejected("[{", "not valid JSON")

    def test_rejects_an_empty_catalog(self):
        self.assertRejected([], "non-empty")

    def test_rejects_something_that_is_not_an_array(self):
        self.assertRejected(SPAIN, "non-empty JSON array")

    def test_rejects_a_city_missing_a_field(self):
        self.assertRejected(
            [{key: value for key, value in SPAIN.items() if key != "zoom"}],
            "city #1",
            "zoom",
        )

    def test_rejects_a_centre_off_the_globe(self):
        """The usual cause is latitude and longitude swapped."""
        swapped = {**SPAIN, "center_lng": 41.3851, "center_lat": 118.2437}
        self.assertRejected([swapped], "'bcn'", "off the globe")

    def test_rejects_repeated_slugs(self):
        self.assertRejected([SPAIN, {**CHILE, "slug": "bcn"}], "unique", "bcn")


class CityCatalogCheckTests(CatalogFileMixin, SimpleTestCase):
    def errors(self):
        return [
            message.id for message in run_checks() if message.id.startswith("server.")
        ]

    def test_the_shipped_configuration_passes(self):
        self.assertEqual(self.errors(), [])

    def test_a_broken_catalog_fails_the_check(self):
        with self.settings(LIMEN_CITIES_FILE=self.catalog([])):
            self.assertEqual(self.errors(), ["server.E001"])

    def test_a_default_city_outside_the_catalog_fails_the_check(self):
        with self.settings(
            LIMEN_CITIES_FILE=self.catalog([SPAIN]), LIMEN_DEFAULT_CITY="elsewhere"
        ):
            self.assertEqual(self.errors(), ["server.E002"])

    def test_a_default_city_inside_the_catalog_passes(self):
        with self.settings(
            LIMEN_CITIES_FILE=self.catalog([SPAIN, CHILE]), LIMEN_DEFAULT_CITY="scl"
        ):
            self.assertEqual(self.errors(), [])


# ---- branding ------------------------------------------------------------------

PNG = PNG_SIGNATURE + b"\x00\x00\x00\rIHDR" + b"\x00" * 32
SVG = b'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><rect width="8" height="8"/></svg>'


class BrandingTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.admin = User.objects.create_superuser(
            username="op", email="op@example.com", password="x"
        )
        cls.member = User.objects.create_user(
            username="member", email="member@example.com", password="x"
        )

    def setUp(self):
        self.client = Client()

    def put(self, **fields):
        return self.client.put(
            "/api/server/branding",
            data=json.dumps(fields),
            content_type="application/json",
        )

    def upload(self, kind, data, name="file"):
        return self.client.post(
            f"/api/server/branding/{kind}",
            {"file": SimpleUploadedFile(name, data)},
        )

    def server(self):
        return self.client.get("/api/server").json()

    # ---- authorization -----------------------------------------------------

    def test_editing_is_superuser_only_and_assets_are_public(self):
        BrandAsset.objects.create(
            kind="logo", data=PNG, content_type="image/png", sha256="0" * 64
        )
        writes = [
            lambda: self.client.get("/api/server/branding"),
            lambda: self.put(name="Feria"),
            lambda: self.upload("logo", PNG),
            lambda: self.client.delete("/api/server/branding/logo"),
        ]
        for who in (None, self.member):
            if who:
                force_sign_in(self.client, who)
            for write in writes:
                with self.subTest(who=who and who.username):
                    self.assertEqual(write().status_code, 401)
        self.assertFalse(Branding.objects.exists())
        self.assertTrue(BrandAsset.objects.filter(kind="logo").exists())

        self.client.logout()
        self.assertEqual(self.client.get("/api/server/branding/logo").status_code, 200)

    def test_editing_needs_the_second_factor(self):
        """A superuser session nobody passed TOTP for is refused too."""
        self.client.force_login(self.admin)
        self.assertEqual(self.client.get("/api/server/branding").status_code, 401)
        self.assertEqual(self.put(name="Feria").status_code, 401)
        self.assertEqual(self.upload("logo", PNG).status_code, 401)
        self.assertEqual(
            self.client.delete("/api/server/branding/logo").status_code, 401
        )
        self.assertFalse(Branding.objects.exists())
        self.assertFalse(BrandAsset.objects.exists())

    def test_writes_need_a_csrf_token(self):
        self.client = Client(enforce_csrf_checks=True)
        force_sign_in(self.client, self.admin)
        self.assertEqual(self.put(name="Feria").status_code, 403)
        self.assertEqual(self.upload("logo", PNG).status_code, 403)
        self.assertFalse(Branding.objects.exists())
        self.assertFalse(BrandAsset.objects.exists())

    # ---- identity ----------------------------------------------------------

    def test_the_panel_overrides_the_environment_and_blank_restores_it(self):
        force_sign_in(self.client, self.admin)
        response = self.put(
            name="  Feria de Barracas ", description="Barter and sales."
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["name"], "Feria de Barracas")

        body = self.server()
        self.assertEqual(body["name"], "Feria de Barracas")
        self.assertEqual(body["description"], "Barter and sales.")

        self.put(name="", description="")
        body = self.server()
        self.assertEqual(body["name"], settings.LIMEN_SERVER_NAME)
        self.assertEqual(body["description"], settings.LIMEN_SERVER_DESCRIPTION)

    def test_the_panel_shows_what_blank_falls_back_to(self):
        force_sign_in(self.client, self.admin)
        response = self.client.get("/api/server/branding")
        self.assertEqual(response["Cache-Control"], "private, no-store")
        body = response.json()
        self.assertEqual(body["name"], "")
        self.assertEqual(
            body["defaults"],
            {
                "name": settings.LIMEN_SERVER_NAME,
                "description": settings.LIMEN_SERVER_DESCRIPTION,
            },
        )

    def test_saving_records_who_saved(self):
        force_sign_in(self.client, self.admin)
        self.put(name="Feria")
        self.assertEqual(Branding.objects.get().updated_by, self.admin)

    def test_overlong_values_are_refused(self):
        force_sign_in(self.client, self.admin)
        self.assertEqual(self.put(name="x" * 81).status_code, 422)
        self.assertEqual(self.put(description="x" * 281).status_code, 422)
        self.assertFalse(Branding.objects.exists())

    # ---- colours -----------------------------------------------------------

    def test_colours_are_saved_lowercase_and_published(self):
        force_sign_in(self.client, self.admin)
        self.put(primary_color="#3745ED", secondary_color="#825500")
        self.assertEqual(
            self.server()["branding"]["colors"],
            {"primary": "#3745ed", "secondary": "#825500", "neutral": None},
        )

    def test_a_colour_must_be_six_digit_hex_or_blank(self):
        force_sign_in(self.client, self.admin)
        self.put(primary_color="#3745ed")
        for bad in ("3745ed", "#3745e", "#3745edff", "blue", "#GGGGGG"):
            with self.subTest(color=bad):
                self.assertEqual(self.put(primary_color=bad).status_code, 422)
        self.assertEqual(Branding.objects.get().primary_color, "#3745ed")

    # ---- generated palettes ------------------------------------------------
    # The ramps themselves are the design system's work
    # (packages/ui/src/lib/palette.ts, tested there). What is checked here is
    # that this server stores them intact, publishes them to every client,
    # and refuses anything that is not a small flat map of names to #rrggbb —
    # the values end up as CSS custom properties on the clients.

    def test_a_generated_palette_is_stored_and_published(self):
        force_sign_in(self.client, self.admin)
        palette = {
            "primary": {"0": "#000000", "40": "#c0392b", "100": "#ffffff"},
            "neutral-variant": {"50": "#78786e"},
        }
        response = self.put(primary_color="#c0392b", palette=palette)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["palette"], palette)
        self.assertEqual(self.server()["branding"]["palette"], palette)

    def test_a_palette_is_stored_lowercase(self):
        force_sign_in(self.client, self.admin)
        self.put(palette={"primary": {"40": "#C0392B"}})
        self.assertEqual(Branding.objects.get().palette, {"primary": {"40": "#c0392b"}})

    def test_clearing_the_palette_restores_the_design_system_default(self):
        force_sign_in(self.client, self.admin)
        self.put(primary_color="#c0392b", palette={"primary": {"40": "#c0392b"}})
        self.put(primary_color="", palette={})
        self.assertEqual(self.server()["branding"]["palette"], {})

    def test_a_palette_colour_must_be_six_digit_hex(self):
        force_sign_in(self.client, self.admin)
        for bad in ("c0392b", "#c0392", "#c0392bff", "red", "#GGGGGG", "", None, 42):
            with self.subTest(color=bad):
                response = self.put(palette={"primary": {"40": bad}})
                self.assertEqual(response.status_code, 422)
        self.assertEqual(Branding.objects.get_or_create(pk=1)[0].palette, {})

    def test_a_tone_must_be_a_lightness_between_0_and_100(self):
        force_sign_in(self.client, self.admin)
        for bad in ("101", "-1", "04", "4.5", "", "forty", "1e2"):
            with self.subTest(tone=bad):
                response = self.put(palette={"primary": {bad: "#c0392b"}})
                self.assertEqual(response.status_code, 422)

    def test_a_family_must_be_a_token_name(self):
        force_sign_in(self.client, self.admin)
        for bad in ("Primary", "-primary", "primary-", "pri mary", "primary--a", ""):
            with self.subTest(family=bad):
                response = self.put(palette={bad: {"40": "#c0392b"}})
                self.assertEqual(response.status_code, 422)

    def test_a_palette_cannot_be_unbounded(self):
        force_sign_in(self.client, self.admin)
        families = {
            f"family-{i}": {"40": "#c0392b"} for i in range(MAX_PALETTE_FAMILIES + 1)
        }
        self.assertEqual(self.put(palette=families).status_code, 422)
        tones = {str(i): "#c0392b" for i in range(MAX_PALETTE_TONES + 1)}
        self.assertEqual(self.put(palette={"primary": tones}).status_code, 422)

    def test_a_palette_must_be_a_map_of_maps(self):
        force_sign_in(self.client, self.admin)
        for bad in ([], "x", 7, {"primary": "#c0392b"}, {"primary": ["#c0392b"]}):
            with self.subTest(palette=bad):
                self.assertEqual(self.put(palette=bad).status_code, 422)

    def test_this_server_does_not_police_which_families_exist(self):
        # Which families and tones the design system has is its own business
        # (packages/ui/tokens/primitive/color.json); a copy of that list here
        # would be a second source of truth and would start refusing valid
        # palettes the first time a tone was added. Clients drop what they do
        # not recognise.
        force_sign_in(self.client, self.admin)
        response = self.put(palette={"surface-tint": {"40": "#c0392b"}})
        self.assertEqual(response.status_code, 200)

    # ---- assets ------------------------------------------------------------

    def test_a_png_upload_is_served_with_a_versioned_url(self):
        force_sign_in(self.client, self.admin)
        response = self.upload("logo", PNG, name="logo.gif")
        self.assertEqual(response.status_code, 200)
        logo = response.json()["logo"]
        self.assertEqual(logo["content_type"], "image/png")
        self.assertRegex(logo["url"], r"^/api/server/branding/logo\?v=[0-9a-f]{12}$")
        self.assertEqual(self.server()["branding"]["logo_url"], logo["url"])

        self.client.logout()
        served = self.client.get(logo["url"])
        self.assertEqual(served.status_code, 200)
        self.assertEqual(served.content, PNG)
        self.assertEqual(served["Content-Type"], "image/png")
        self.assertEqual(served["Cache-Control"], "public, max-age=31536000, immutable")

    def test_an_unversioned_request_revalidates(self):
        force_sign_in(self.client, self.admin)
        self.upload("favicon", PNG)
        served = self.client.get("/api/server/branding/favicon")
        self.assertEqual(served["Cache-Control"], "no-cache")

    def test_svg_is_accepted_and_sandboxed_when_served(self):
        force_sign_in(self.client, self.admin)
        url = self.upload("favicon", SVG).json()["favicon"]["url"]
        served = self.client.get(url)
        self.assertEqual(served["Content-Type"], "image/svg+xml")
        self.assertIn("sandbox", served["Content-Security-Policy"])
        self.assertIn("default-src 'none'", served["Content-Security-Policy"])
        self.assertEqual(served["X-Content-Type-Options"], "nosniff")

    def test_the_type_comes_from_the_bytes_not_the_name(self):
        force_sign_in(self.client, self.admin)
        refused = {
            "unsupported_type": [
                b"GIF89a" + b"\x00" * 16,
                b"\xff\xd8\xff\xe0" + b"\x00" * 16,  # JPEG
                b"<html><body>hi</body></html>",
                b"<svg unclosed",
            ],
            "unsafe_svg": [
                b'<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
                b'<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>',
                b'<svg xmlns="http://www.w3.org/2000/svg" xmlns:x="http://www.w3.org/1999/xlink">'
                b'<a x:href="javascript:alert(1)"><rect/></a></svg>',
                b'<svg xmlns="http://www.w3.org/2000/svg"><foreignObject/></svg>',
                b'<?xml version="1.0"?><!DOCTYPE svg [<!ENTITY a "aaaa">]>'
                b'<svg xmlns="http://www.w3.org/2000/svg"><text>&a;</text></svg>',
            ],
            "too_large": [PNG + b"\x00" * MAX_ASSET_BYTES],
            "empty_file": [b""],
        }
        for detail, payloads in refused.items():
            for data in payloads:
                with self.subTest(detail=detail, data=data[:40]):
                    response = self.upload("logo", data, name="logo.svg")
                    self.assertEqual(response.status_code, 400)
                    self.assertEqual(response.json()["detail"], detail)
        self.assertFalse(BrandAsset.objects.exists())

    def test_replacing_changes_the_url_and_removing_clears_it(self):
        force_sign_in(self.client, self.admin)
        first = self.upload("logo", PNG).json()["logo"]["url"]
        second = self.upload("logo", SVG).json()["logo"]["url"]
        self.assertNotEqual(first, second)
        self.assertEqual(BrandAsset.objects.count(), 1)

        response = self.client.delete("/api/server/branding/logo")
        self.assertEqual(response.status_code, 200)
        self.assertIsNone(response.json()["logo"])
        self.assertIsNone(self.server()["branding"]["logo_url"])
        self.assertEqual(self.client.get("/api/server/branding/logo").status_code, 404)

    def test_only_known_assets_exist(self):
        force_sign_in(self.client, self.admin)
        self.assertEqual(self.upload("banner", PNG).status_code, 404)
        self.assertEqual(
            self.client.delete("/api/server/branding/banner").status_code, 404
        )
        self.assertEqual(
            self.client.get("/api/server/branding/banner").status_code, 404
        )
