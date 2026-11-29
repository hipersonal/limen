"""Layout API contract.

Typed schemas rather than raw ``list[dict]`` on purpose: these endpoints land
in /api/openapi.json, which is the seam the Flutter Dart client is generated
from — an untyped passthrough would degrade that client to
``Map<String, dynamic>``.

Frontend counterpart: apps/web/src/lib/api.ts (LayoutBlock and friends).
"""

from datetime import datetime

from ninja import Schema


class LayoutBlock(Schema):
    id: str
    visible: bool = True
    # Open object by design — keys and value domains are validated
    # server-side against blocks.CATALOG, not by this schema.
    options: dict = {}
    # Container blocks hold other blocks. Empty for every leaf block, and the
    # catalog enforces that only containers may be non-empty — and that a
    # container never holds another container.
    children: list["LayoutBlock"] = []


# Self-referencing model: pydantic needs the forward reference resolved once
# the class exists.
LayoutBlock.model_rebuild()


class PublishedLayoutOut(Schema):
    page_type: str
    blocks: list[LayoutBlock]
    # Carried for the web client's cache revalidation (compare, skip
    # re-render when unchanged).
    published_at: datetime | None = None


class LayoutDraftOut(Schema):
    page_type: str
    blocks: list[LayoutBlock]  # the draft the builder edits
    published_blocks: list[LayoutBlock]  # for dirty-state diffing
    published_at: datetime | None = None
    updated_at: datetime


class LayoutDraftIn(Schema):
    blocks: list[LayoutBlock]
