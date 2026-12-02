"""Prune undelivered notices whose need can no longer receive replies."""

from django.core.management.base import BaseCommand
from django.db.models import Q
from django.utils import timezone

from listings.models import MarketNeed, OpportunityNotice


class Command(BaseCommand):
    help = "Report or delete undelivered notices for closed or expired needs."

    def add_arguments(self, parser):
        parser.add_argument(
            "--execute",
            action="store_true",
            help="Delete the matching undelivered notices (default is report-only).",
        )

    def handle(self, *args, **options):
        now = timezone.now()
        stale = OpportunityNotice.objects.filter(
            delivered_at__isnull=True,
            need__isnull=False,
        ).filter(
            Q(need__status=MarketNeed.Status.CLOSED) | Q(need__expires_at__lte=now)
        )
        count = stale.count()

        if options["execute"]:
            deleted, _ = stale.delete()
            self.stdout.write(
                self.style.SUCCESS(
                    f"Deleted {deleted} undelivered notices for closed or expired needs."
                )
            )
            return

        self.stdout.write(
            f"Found {count} undelivered notices for closed or expired needs."
        )
        self.stdout.write("Dry run: no notices deleted; pass --execute to purge them.")
