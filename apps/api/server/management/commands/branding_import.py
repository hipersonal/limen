"""Replace this deployment's branding with the contents of a file written by
``branding_export``."""

import json

from django.core.management.base import BaseCommand, CommandError

from server.branding_io import BrandingFileError, import_branding, parse_branding


class Command(BaseCommand):
    help = "Import branding from a JSON file. The file replaces what is stored."

    def add_arguments(self, parser):
        parser.add_argument("path", help="A file written by branding_export.")
        parser.add_argument(
            "--check",
            action="store_true",
            help="Validate the file and report what it holds, without writing.",
        )

    def handle(self, *args, **options):
        try:
            with open(options["path"], encoding="utf-8") as handle:
                document = json.load(handle)
        except OSError as error:
            raise CommandError(
                f"Cannot read {options['path']}: {error.strerror}."
            ) from error
        except ValueError as error:
            raise CommandError(
                f"{options['path']} is not valid JSON: {error}"
            ) from error

        try:
            summary = (
                parse_branding(document)
                if options["check"]
                else import_branding(document)
            )
        except BrandingFileError as error:
            raise CommandError(str(error)) from error

        assets = ", ".join(sorted(summary.assets)) or "none"
        verb = "Valid" if options["check"] else "Imported"
        self.stdout.write(
            self.style.SUCCESS(
                f"{verb}: name {summary.fields.name!r}, "
                f"{len(summary.fields.palette)} palette families, assets: {assets}."
            )
        )
