"""Layout endpoints — Router mounted at /api/layouts from config/urls.py.

Auth follows accounts/api.py conventions: the public GET carries no cookie or
CSRF dependency (deliberately — a future cross-origin Flutter web consumer
needs exactly that shape, plus CORS which lands with the token-auth work);
every mutation is session + second factor + CSRF + superuser.
"""

from django.utils import timezone
from ninja import Router

from accounts.auth import superuser_auth
from accounts.schemas import ErrorOut

from .blocks import CATALOG, LayoutValidationError, validate_blocks
from .models import PageLayout
from .schemas import LayoutDraftIn, LayoutDraftOut, PublishedLayoutOut

router = Router(tags=["layouts"])


def _draft_payload(layout: PageLayout) -> dict:
    return {
        "page_type": layout.page_type,
        "blocks": layout.draft_blocks,
        "published_blocks": layout.published_blocks,
        "published_at": layout.published_at,
        "updated_at": layout.updated_at,
    }


@router.get("/{page_type}", response={200: PublishedLayoutOut, 404: ErrorOut})
def get_published_layout(request, page_type: str):
    """Public: the blocks a page should render. Empty blocks +
    ``published_at: null`` means "never configured" — clients fall back."""
    if page_type not in CATALOG:
        return 404, {"detail": "unknown_page_type"}
    layout = PageLayout.objects.filter(page_type=page_type).first()
    return 200, {
        "page_type": page_type,
        "blocks": layout.published_blocks if layout else [],
        "published_at": layout.published_at if layout else None,
    }


@router.get(
    "/{page_type}/draft",
    auth=superuser_auth,
    response={200: LayoutDraftOut, 404: ErrorOut},
)
def get_draft(request, page_type: str):
    if page_type not in CATALOG:
        return 404, {"detail": "unknown_page_type"}
    layout, _ = PageLayout.objects.get_or_create(page_type=page_type)
    return 200, _draft_payload(layout)


@router.put(
    "/{page_type}/draft",
    auth=superuser_auth,
    response={200: LayoutDraftOut, 404: ErrorOut, 422: ErrorOut},
)
def save_draft(request, page_type: str, payload: LayoutDraftIn):
    if page_type not in CATALOG:
        return 404, {"detail": "unknown_page_type"}
    try:
        blocks = validate_blocks(
            page_type, [block.model_dump() for block in payload.blocks]
        )
    except LayoutValidationError as exc:
        return 422, {"detail": str(exc)}
    layout, _ = PageLayout.objects.get_or_create(page_type=page_type)
    layout.draft_blocks = blocks
    layout.updated_by = request.user
    layout.save(update_fields=["draft_blocks", "updated_by", "updated_at"])
    return 200, _draft_payload(layout)


@router.post(
    "/{page_type}/publish",
    auth=superuser_auth,
    response={200: LayoutDraftOut, 404: ErrorOut},
)
def publish(request, page_type: str):
    """Promote the draft: ``published_blocks = draft_blocks``. The new
    ``published_at`` is what busts every client's cached layout."""
    if page_type not in CATALOG:
        return 404, {"detail": "unknown_page_type"}
    layout, _ = PageLayout.objects.get_or_create(page_type=page_type)
    layout.published_blocks = layout.draft_blocks
    layout.published_at = timezone.now()
    layout.updated_by = request.user
    layout.save(
        update_fields=[
            "published_blocks",
            "published_at",
            "updated_by",
            "updated_at",
        ]
    )
    return 200, _draft_payload(layout)


@router.post(
    "/{page_type}/discard",
    auth=superuser_auth,
    response={200: LayoutDraftOut, 404: ErrorOut},
)
def discard_draft(request, page_type: str):
    """Abandon draft edits: ``draft_blocks = published_blocks``."""
    if page_type not in CATALOG:
        return 404, {"detail": "unknown_page_type"}
    layout, _ = PageLayout.objects.get_or_create(page_type=page_type)
    layout.draft_blocks = layout.published_blocks
    layout.updated_by = request.user
    layout.save(update_fields=["draft_blocks", "updated_by", "updated_at"])
    return 200, _draft_payload(layout)
