"""Write this deployment's branding to a JSON file.

Run it on the live server, commit the file to the instance's own repository,
and ``branding_import`` brings the same identity up on a fresh deploy.
"""

import json

from django.core.management.base import BaseCommand

from server.branding_io import export_branding


class Command(BaseCommand):
    help = "Export the branding (name, colours, palettes, logo, favicon) as JSON."

    def add_arguments(self, parser):
        parser.add_argument(
            "path",
            nargs="?",
            default="-",
            help="File to write. Omit, or pass -, to print to standard output.",
        )

    def handle(self, *args, **options):
        text = json.dumps(export_branding(), indent=2, sort_keys=True) + "\n"
        if options["path"] == "-":
            self.stdout.write(text, ending="")
            return
        with open(options["path"], "w", encoding="utf-8") as handle:
            handle.write(text)
        self.stdout.write(self.style.SUCCESS(f"Wrote {options['path']}."))
