"""Remove authentication throttle keys after their retention period."""

from django.core.management.base import BaseCommand

from accounts.throttling import clean_expired


class Command(BaseCommand):
    help = "Delete authentication throttle buckets idle for more than 30 days."

    def handle(self, *args, **options):
        deleted = clean_expired()
        self.stdout.write(
            self.style.SUCCESS(f"Deleted {deleted} old throttle buckets.")
        )
