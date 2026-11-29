"""Branding export and import: a deployment's identity as a file."""

import base64
import copy
import json
import tempfile
from io import StringIO
from pathlib import Path

from django.core.management import call_command
from django.core.management.base import CommandError
from django.test import TestCase

from .branding import PNG_SIGNATURE
from .branding_io import (
    FORMAT,
    BrandingFileError,
    export_branding,
    import_branding,
    parse_branding,
)
from .models import BrandAsset, Branding

PNG = PNG_SIGNATURE + b"\x00\x00\x00\rIHDR" + b"\x00" * 32
SVG = b'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><rect/></svg>'


def seed():
    Branding.objects.create(
        pk=1,
        name="Example",
        description="A neighbourhood marketplace",
        primary_color="#c0392b",
        palette={"primary": {"40": "#c0392b", "90": "#fadbd8"}},
    )
    BrandAsset.objects.create(
        kind="logo", data=PNG, content_type="image/png", sha256="0" * 64
    )


class ExportTests(TestCase):
    def test_an_unconfigured_server_exports_blank_branding(self):
        document = export_branding()
        self.assertEqual(document["format"], FORMAT)
        self.assertEqual(document["branding"]["name"], "")
        self.assertEqual(document["branding"]["palette"], {})
        self.assertEqual(document["assets"], {})

    def test_the_export_carries_fields_palette_and_assets(self):
        seed()
        document = export_branding()
        self.assertEqual(document["branding"]["primary_color"], "#c0392b")
        self.assertEqual(document["branding"]["palette"]["primary"]["40"], "#c0392b")
        self.assertEqual(base64.b64decode(document["assets"]["logo"]["data"]), PNG)

    def test_the_export_is_plain_json(self):
        seed()
        json.dumps(export_branding())


class ImportTests(TestCase):
    def test_a_round_trip_restores_the_identity_on_a_fresh_server(self):
        seed()
        document = export_branding()
        Branding.objects.all().delete()
        BrandAsset.objects.all().delete()

        import_branding(document)

        branding = Branding.load()
        self.assertEqual(branding.name, "Example")
        self.assertEqual(branding.palette["primary"]["90"], "#fadbd8")
        asset = BrandAsset.objects.get(kind="logo")
        self.assertEqual(bytes(asset.data), PNG)
        self.assertEqual(asset.content_type, "image/png")
        # The hash is computed here, not trusted from anywhere.
        self.assertEqual(len(asset.sha256), 64)
        self.assertNotEqual(asset.sha256, "0" * 64)

    def test_the_file_is_the_whole_truth(self):
        seed()
        BrandAsset.objects.create(
            kind="favicon", data=SVG, content_type="image/svg+xml", sha256="1" * 64
        )
        document = export_branding()
        del document["assets"]["favicon"]

        import_branding(document)

        self.assertEqual(
            list(BrandAsset.objects.values_list("kind", flat=True)), ["logo"]
        )

    def test_colours_are_stored_lowercase(self):
        seed()
        document = export_branding()
        document["branding"]["primary_color"] = "#C0392B"
        import_branding(document)
        self.assertEqual(Branding.load().primary_color, "#c0392b")

    def test_nothing_is_written_when_the_file_is_refused(self):
        seed()
        document = export_branding()
        document["branding"]["name"] = "Changed"
        document["assets"]["logo"]["data"] = base64.b64encode(b"not an image").decode()
        with self.assertRaises(BrandingFileError):
            import_branding(document)
        self.assertEqual(Branding.load().name, "Example")
        self.assertEqual(bytes(BrandAsset.objects.get(kind="logo").data), PNG)

    def test_a_file_that_is_not_branding_is_refused(self):
        for bad in (None, [], {}, {"format": "something-else", "version": 1}):
            with self.subTest(bad=bad), self.assertRaises(BrandingFileError):
                parse_branding(bad)

    def test_an_unknown_version_is_refused(self):
        document = export_branding()
        document["version"] = 99
        with self.assertRaises(BrandingFileError):
            parse_branding(document)

    def test_values_are_checked_like_the_panel_checks_them(self):
        base = export_branding()
        cases = {
            "colour": ("primary_color", "red"),
            "long name": ("name", "x" * 81),
            "palette": ("palette", {"primary": {"40": "nope"}}),
        }
        for label, (field, value) in cases.items():
            document = copy.deepcopy(base)
            document["branding"][field] = value
            with self.subTest(label), self.assertRaises(BrandingFileError):
                parse_branding(document)

    def test_unknown_fields_are_refused_rather_than_ignored(self):
        document = export_branding()
        document["branding"]["is_superuser"] = True
        with self.assertRaises(BrandingFileError):
            parse_branding(document)

    def test_assets_are_judged_by_their_bytes(self):
        document = export_branding()
        unsafe = b'<svg xmlns="http://www.w3.org/2000/svg"><script/></svg>'
        for label, data in (("script", unsafe), ("text", b"hello"), ("empty", b"")):
            document["assets"] = {
                "logo": {
                    "content_type": "image/png",  # the claim is ignored
                    "data": base64.b64encode(data).decode(),
                }
            }
            with self.subTest(label), self.assertRaises(BrandingFileError):
                parse_branding(document)

    def test_only_the_known_asset_kinds_are_accepted(self):
        document = export_branding()
        document["assets"] = {
            "../../etc/passwd": {"data": base64.b64encode(PNG).decode()}
        }
        with self.assertRaises(BrandingFileError):
            parse_branding(document)

    def test_malformed_base64_is_refused(self):
        document = export_branding()
        document["assets"] = {"logo": {"data": "***"}}
        with self.assertRaises(BrandingFileError):
            parse_branding(document)


class CommandTests(TestCase):
    def test_export_then_import_through_a_file(self):
        seed()
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "branding.json"
            call_command("branding_export", str(path), stdout=StringIO())
            Branding.objects.all().delete()
            BrandAsset.objects.all().delete()

            out = StringIO()
            call_command("branding_import", str(path), stdout=out)

        self.assertEqual(Branding.load().name, "Example")
        self.assertIn("Imported", out.getvalue())

    def test_check_validates_without_writing(self):
        seed()
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "branding.json"
            call_command("branding_export", str(path), stdout=StringIO())
            Branding.objects.all().delete()

            out = StringIO()
            call_command("branding_import", str(path), "--check", stdout=out)

        self.assertFalse(Branding.objects.exists())
        self.assertIn("Valid", out.getvalue())

    def test_export_prints_to_standard_output_by_default(self):
        out = StringIO()
        call_command("branding_export", stdout=out)
        self.assertEqual(json.loads(out.getvalue())["format"], FORMAT)

    def test_a_bad_file_is_a_command_error_not_a_traceback(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "bad.json"
            path.write_text("{not json")
            with self.assertRaises(CommandError):
                call_command("branding_import", str(path), stdout=StringIO())
            with self.assertRaises(CommandError):
                call_command(
                    "branding_import",
                    str(Path(folder) / "missing.json"),
                    stdout=StringIO(),
                )
