"""Swaps Django's admin site for the one in admin_site.py.

Kept apart from admin_site.py because this module is imported while the app
registry is still loading, when nothing that touches models may be imported.
The site is therefore named by its dotted path and loaded on first use.
"""

from django.contrib.admin.apps import AdminConfig


class LimenAdminConfig(AdminConfig):
    default_site = "config.admin_site.LimenAdminSite"
