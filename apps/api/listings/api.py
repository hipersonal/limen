"""Listing endpoints — Router mounted at /api/listings from config/urls.py.

Reading is public and cookie-free, like the other public GETs: a client opens
the feed before it has any credentials. Publishing needs a signed-in user
(``session_auth``, so the second factor was passed where one is required) and
sends the CSRF token like any other cookie-authenticated write.
"""

from django.db import transaction
from django.db.models import Prefetch
from django.http import HttpResponse
from django.urls import reverse
from ninja import File, Form, Query, Router, UploadedFile

from accounts.auth import session_auth
from accounts.schemas import ErrorOut

from . import images, rules
from .models import Listing, ListingImage
from .schemas import ListingIn, ListingOut

router = Router(tags=["listings"])

# A photo is served as an <img>, never a document: a sandboxing policy and
# nosniff make that the only thing a browser will do with it.
IMAGE_CSP = "default-src 'none'; sandbox"
PAGE_SIZE_MAX = 50


def _image_url(image: ListingImage) -> str:
    # No file extension in the path, for the reason given in server/api.py.
    path = reverse(
        "api-1.0.0:listing_image",
        kwargs={"listing_id": image.listing_id, "image_id": image.pk},
    )
    return f"{path}?v={image.version}"


def _payload(listing: Listing) -> dict:
    owner = listing.owner
    return {
        "id": listing.pk,
        "title": listing.title,
        "category": listing.category,
        "tags": listing.tags,
        "mode": listing.mode,
        "price": None if listing.price is None else str(listing.price),
        "description": listing.description,
        "availability": listing.availability,
        "pickup": listing.pickup,
        "city": listing.city,
        "lng": listing.lng,
        "lat": listing.lat,
        "author": owner.get_full_name() or owner.username,
        "images": [
            {
                "id": image.pk,
                "url": _image_url(image),
                "width": image.width,
                "height": image.height,
            }
            for image in listing.images.all()
        ],
        "created_at": listing.created_at,
    }


def _visible():
    """Published listings with their owner and photo metadata, without the
    photo bytes."""
    return (
        Listing.objects.filter(is_published=True)
        .select_related("owner")
        .prefetch_related(
            Prefetch("images", queryset=ListingImage.objects.defer("data"))
        )
    )


@router.get("", response=list[ListingOut])
def list_listings(
    request,
    city: str = Query(""),
    category: str = Query(""),
    limit: int = Query(24, ge=1, le=PAGE_SIZE_MAX),
    offset: int = Query(0, ge=0),
):
    """Public: newest first."""
    queryset = _visible()
    if city:
        queryset = queryset.filter(city=city)
    if category:
        queryset = queryset.filter(category=category)
    return [_payload(listing) for listing in queryset[offset : offset + limit]]


@router.post(
    "",
    auth=session_auth,
    response={201: ListingOut, 400: ErrorOut},
)
def create_listing(
    request,
    payload: Form[ListingIn],
    photos: File[list[UploadedFile]] = None,
):
    """Publish a listing with its photos, in one request so a failed upload
    never leaves a half-published listing behind. Photos arrive in display
    order; the first is the cover."""
    files = photos or []
    if len(files) > images.MAX_IMAGES:
        return 400, {"detail": "too_many_images"}
    try:
        fields = rules.clean(payload)
        processed = [images.process(file.read()) for file in files]
    except (rules.ListingError, images.ImageError) as exc:
        return 400, {"detail": str(exc)}

    with transaction.atomic():
        listing = Listing.objects.create(owner=request.auth, **fields)
        ListingImage.objects.bulk_create(
            ListingImage(
                listing=listing,
                position=position,
                data=item.data,
                content_type=item.content_type,
                width=item.width,
                height=item.height,
                sha256=item.sha256,
            )
            for position, item in enumerate(processed)
        )
    return 201, _payload(_visible().get(pk=listing.pk))


@router.get("/{listing_id}", response={200: ListingOut, 404: ErrorOut})
def get_listing(request, listing_id: int):
    listing = _visible().filter(pk=listing_id).first()
    if listing is None:
        return 404, {"detail": "not_found"}
    return 200, _payload(listing)


@router.get(
    "/{listing_id}/images/{image_id}",
    url_name="listing_image",
    response={404: ErrorOut},
)
def get_listing_image(request, listing_id: int, image_id: int):
    image = ListingImage.objects.filter(
        pk=image_id, listing_id=listing_id, listing__is_published=True
    ).first()
    if image is None:
        return 404, {"detail": "not_found"}
    response = HttpResponse(bytes(image.data), content_type=image.content_type)
    response["Content-Security-Policy"] = IMAGE_CSP
    response["X-Content-Type-Options"] = "nosniff"
    # The URL carries the content hash, so a request for the current version
    # can be cached for good.
    if request.GET.get("v") == image.version:
        response["Cache-Control"] = "public, max-age=31536000, immutable"
    else:
        response["Cache-Control"] = "no-cache"
    return response


@router.delete(
    "/{listing_id}",
    auth=session_auth,
    response={204: None, 404: ErrorOut},
)
def delete_listing(request, listing_id: int):
    """The owner's, or an operator's."""
    listing = Listing.objects.filter(pk=listing_id).first()
    if listing is None or not (
        listing.owner_id == request.auth.pk or request.auth.is_superuser
    ):
        # The same answer for "not yours" and "not there": ids reveal nothing.
        return 404, {"detail": "not_found"}
    listing.delete()
    return 204, None
