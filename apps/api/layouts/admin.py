from django.contrib import admin

from .models import PageLayout


@admin.register(PageLayout)
class PageLayoutAdmin(admin.ModelAdmin):
    list_display = ("page_type", "published_at", "updated_at", "updated_by")
    readonly_fields = ("updated_at",)
