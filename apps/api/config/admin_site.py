"""Django's admin, behind the same sign-in as the rest of the operator surface.

Stock Django admin has a login form of its own that takes a password alone,
and the session it opens is a full one. Here that would undo the second
factor: Django admin can reset anyone's TOTP enrollment. So this site has no
form. It admits only a session that ``accounts.security.complete_login``
marked, and sends everyone else to the web app's sign-in.

Installed as the default site by ``config.apps.LimenAdminConfig``, so
``admin.site`` and ``@admin.register`` everywhere mean this one.
"""

from django.conf import settings
from django.contrib import admin
from django.http import HttpResponseRedirect
from django.urls import reverse
from django.utils.decorators import method_decorator
from django.views.decorators.cache import never_cache

from accounts import security


class LimenAdminSite(admin.AdminSite):
    def has_permission(self, request):
        return super().has_permission(request) and security.is_mfa_verified(request)

    @method_decorator(never_cache)
    def login(self, request, extra_context=None):
        """Never authenticates anyone, whatever is posted to it."""
        if request.method == "GET" and self.has_permission(request):
            return HttpResponseRedirect(reverse("admin:index", current_app=self.name))
        return HttpResponseRedirect(f"{settings.FRONTEND_ORIGIN}/admin/login")
