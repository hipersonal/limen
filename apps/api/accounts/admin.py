from django.contrib import admin
from django.contrib.auth.admin import UserAdmin

from . import security
from .models import Invite, User


@admin.register(User)
class LimenUserAdmin(UserAdmin):
    list_display = (
        "username",
        "email",
        "is_superuser",
        "totp_confirmed",
        "date_joined",
    )
    actions = ["reset_totp_enrollment"]

    @admin.action(
        description="Reset TOTP enrollment (clears secret, allows re-enrollment)"
    )
    def reset_totp_enrollment(self, request, queryset):
        # The API refuses to re-enroll a confirmed account (by design — a
        # password-only actor shouldn't be able to swap out someone's second
        # factor). This is the deliberate escape hatch for a genuinely locked
        # -out user: only reachable here, by a staff user who has passed
        # their own second factor (config/admin_site.py), not from the public
        # login flow. An operator with nobody to ask uses
        # `manage.py reset_totp` on the server instead.
        updated = security.reset_totp_enrollment(queryset)
        self.message_user(request, f"Cleared TOTP enrollment for {updated} user(s).")


@admin.register(Invite)
class InviteAdmin(admin.ModelAdmin):
    list_display = ("email", "status", "created_by", "created_at", "expires_at")
    readonly_fields = ("token_hash",)
