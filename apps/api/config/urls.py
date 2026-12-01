"""URL configuration — Django's own admin lives at /django-admin/ so the
SPA owns /admin; the JSON API is mounted at /api/."""

from django.contrib import admin
from django.urls import path

from accounts.api import api
from layouts.api import router as layouts_router
from listings.api import market_router
from listings.api import router as listings_router
from server.api import router as server_router
from server.locality_api import locality_router, tiles_router

# Wired here rather than inside accounts/ so app packages stay independent;
# config/ is the composition root.
api.add_router("/layouts", layouts_router)
api.add_router("/listings", listings_router)
api.add_router("/market", market_router)
api.add_router("/server", server_router)
api.add_router("/locality", locality_router)
api.add_router("/tiles", tiles_router)

urlpatterns = [
    path("django-admin/", admin.site.urls),
    path("api/", api.urls),
]
