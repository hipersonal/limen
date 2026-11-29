"""Operator-configurable page composition.

A page type's draft and published block lists; the block catalog and its
validation live in layouts/blocks.py.
"""

from django.conf import settings
from django.db import models


class PageLayout(models.Model):
    """One row per page type; draft and published blocks held side by side so
    publishing is a copy, not row-status juggling.

    ``page_type`` is an open slug ("home", later "vendor"/"article"/
    "mobile-home"…) validated in the API layer against ``blocks.CATALOG`` —
    deliberately NOT model choices, so a new page type is a catalog entry,
    never a migration.
    """

    page_type = models.CharField(max_length=32, unique=True)
    draft_blocks = models.JSONField(default=list, blank=True)
    published_blocks = models.JSONField(default=list, blank=True)
    published_at = models.DateTimeField(null=True, blank=True)
    updated_at = models.DateTimeField(auto_now=True)
    updated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="layouts_updated",
    )

    class Meta:
        ordering = ["page_type"]

    def __str__(self) -> str:
        return self.page_type
