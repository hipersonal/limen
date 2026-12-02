"""Prune expired or revoked mobile credentials after an audit retention window."""

from datetime import timedelta

from django.core.management.base import BaseCommand
from django.db.models import Q
from django.utils import timezone

from accounts.models import MobileAccessToken


class Command(BaseCommand):
    help = "Delete expired or revoked mobile tokens older than 30 days."

    def handle(self, *args, **options):
        cutoff = timezone.now() - timedelta(days=30)
        deleted, _ = MobileAccessToken.objects.filter(
            Q(expires_at__lt=cutoff) | Q(revoked_at__lt=cutoff)
        ).delete()
        self.stdout.write(self.style.SUCCESS(f"Deleted {deleted} old mobile tokens."))
