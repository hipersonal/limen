"""First-deploy seed: admin superuser (TOTP-enrolled) + published layouts.

``db.sqlite3`` is gitignored, so a fresh server has no superuser, no
layouts, nothing to log into — the seeded state on any one machine is
local only. This command recreates it. Every step is get_or_create /
idempotent, so re-running it is safe (and re-running is how you'd rotate
the admin password or re-publish the default layouts after a schema
change to blocks.py).
"""

import secrets

import pyotp
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.utils import timezone

from accounts import security
from layouts.blocks import validate_blocks
from layouts.models import PageLayout

# Mirrors apps/web/src/data/page-blocks.tsx:DEFAULT_HOME_LAYOUT — the same
# seed shown when a cold browser can't reach the API at all, so a freshly
# seeded server renders identically to that fallback.
HOME_BLOCKS = [
    {"id": "map", "visible": True, "options": {}},
    {"id": "categories", "visible": True, "options": {"showDirectory": True}},
    {"id": "feed", "visible": True, "options": {"cardSize": "rg", "columns": 4}},
]

# Mirrors the mobile-home catalog in apps/api/layouts/blocks.py — map
# backdrop, then the sheet stack.
MOBILE_HOME_BLOCKS = [
    {"id": "map", "visible": True, "options": {}},
    {"id": "citySwitcher", "visible": True, "options": {}},
    {"id": "categories", "visible": True, "options": {"treatment": "cards"}},
    {"id": "feed", "visible": True, "options": {"cardSize": "rg"}},
]


class Command(BaseCommand):
    help = (
        "Create the admin superuser (TOTP-enrolled) and publish the default "
        "'home' and 'mobile-home' layouts. Idempotent — safe to re-run."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--email", default="admin@limen.local", help="Superuser email/username."
        )
        parser.add_argument(
            "--password",
            default=None,
            help="Superuser password. Random if omitted and the user is new.",
        )

    def handle(self, *args, **options):
        self._seed_admin(options["email"], options["password"])
        self._seed_layout("home", HOME_BLOCKS)
        self._seed_layout("mobile-home", MOBILE_HOME_BLOCKS)

    def _seed_admin(self, email: str, password: str | None) -> None:
        User = get_user_model()
        user, created = User.objects.get_or_create(
            username=email,
            defaults={"email": email, "is_staff": True, "is_superuser": True},
        )

        if created or password:
            password = password or secrets.token_urlsafe(12)
            user.set_password(password)
            self.stdout.write(
                self.style.WARNING(f"{email} password: {password} (shown once)")
            )

        if not user.totp_confirmed:
            user.totp_secret = pyotp.random_base32()
            user.totp_confirmed = True
            uri = security.provisioning_uri(
                user.totp_secret, user.email or user.username
            )
            self.stdout.write(self.style.WARNING(f"{email} TOTP enrollment: {uri}"))

        user.save()
        verb = "Created" if created else "Confirmed"
        self.stdout.write(self.style.SUCCESS(f"{verb} superuser {email}"))

    def _seed_layout(self, page_type: str, blocks: list[dict]) -> None:
        layout, _ = PageLayout.objects.get_or_create(page_type=page_type)
        normalized = validate_blocks(page_type, blocks)
        layout.draft_blocks = normalized
        layout.published_blocks = normalized
        layout.published_at = timezone.now()
        layout.save(
            update_fields=[
                "draft_blocks",
                "published_blocks",
                "published_at",
                "updated_at",
            ]
        )
        self.stdout.write(self.style.SUCCESS(f"Published '{page_type}' layout"))
