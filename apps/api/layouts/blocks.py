"""Canonical block catalog + validation for page layouts.

This file is the AUTHORITATIVE catalog — block ids, option keys and value
domains, per page type. The server cannot trust any client, so everything a
draft claims is checked here before it is stored.

Frontend registries are per-platform *bindings* of this catalog (labels,
icons, rendering): apps/web/src/data/page-blocks.tsx for the web client and
apps/flutter/lib/data/page_blocks.dart for the mobile one. Bindings mirror
this file, never the reverse — no client owns a source of truth.

Two axes, and the split matters:

* **Order and visibility are cross-client.** Every binding honours them the
  same way, which is what makes "modular composition" one idea rather than
  one per platform.
* **Options are per-client presentation.** A page type is scoped to the
  client that renders it, so ``feed.columns`` is a desktop concern and never
  reaches mobile, while mobile's card sizes are only the two densities that
  fit a phone. A binding ignores any option it does not understand.

Domain notation: ``bool`` marks a toggle option; a frozenset enumerates the
allowed values of a choice option.
"""

from __future__ import annotations

import importlib

OptionDomain = type[bool] | frozenset
BlockOptions = dict[str, OptionDomain]

# Blocks that hold other blocks rather than rendering content themselves.
#
# A container may NOT contain another container. One level of nesting covers
# the case the design asks for — two sections side by side as siblings of the
# map — and keeps the renderer, the builder and this validator all tractable.
# Arbitrary depth would buy an operator nothing and cost every consumer a
# recursive layout engine.
CONTAINERS = frozenset({"columns"})

CATALOG: dict[str, dict[str, BlockOptions]] = {
    # Desktop web homepage (apps/web).
    "home": {
        "map": {"showCategories": bool},
        "categories": {"showDirectory": bool},
        "feed": {
            "cardSize": frozenset({"xl", "rg", "sm"}),
            "columns": frozenset({2, 3, 4}),
        },
        # Puts its children side by side. `count` is how many columns the row
        # is divided into, not how many children it holds.
        "columns": {"count": frozenset({2, 3})},
    },
    # The operator console's own home (apps/web /admin). Layout-driven for the
    # same reason the public homepage is: which panels matter differs per
    # deployment, and that is a decision to make in the UI, not in a release.
    "dashboard": {
        "stats": {"density": frozenset({"compact", "comfortable"})},
        "activity": {"limit": frozenset({5, 10, 20})},
        "quickLinks": {},
        "systemHealth": {},
        "columns": {"count": frozenset({2, 3})},
    },
    # Flutter landing (apps/flutter) — iOS/Android/web from one binding.
    #
    # A separate page type rather than a second reader of "home", because the
    # two pages are not the same page. Mobile is map-first (design 1c/1i):
    # the map is a full-bleed backdrop and the other blocks stack inside a
    # draggable sheet over it. Sharing "home" would let a desktop-only choice
    # such as `columns: 4` decide a phone layout, and would make hiding the
    # web map silently gut the mobile app's primary surface.
    #
    # What IS shared is the contract — same block JSON, same draft/publish
    # cycle, same builder — so an operator composes both surfaces in one
    # place without either inheriting the other's presentation.
    "mobile-home": {
        # Backdrop, not a stack item: order is ignored for this block, but
        # `visible: false` drops the map and the remaining blocks render as a
        # plain full-height column instead of a sheet.
        "map": {},
        "citySwitcher": {},
        # Design option 1h offers three treatments for the category grid and
        # asks for one to be picked. Making it an option rather than a build
        # decision means the operator picks it, and can change their mind
        # without a release.
        "categories": {"treatment": frozenset({"cards", "pills", "tiles"})},
        # xl is deliberately absent — it is a desktop density.
        "feed": {"cardSize": frozenset({"rg", "sm"})},
        # No `columns` container here on purpose: side-by-side sections are a
        # desktop affordance, and a phone has one column. Same rule as
        # feed.columns — presentation options belong to the client that has
        # the room for them.
    },
}


def register_block(
    page_type: str, block_id: str, options: BlockOptions | None = None
) -> None:
    """Add a block to the catalog. The hook for deployment-specific blocks.

    A deployment that wants a block of its own (a delivery-zone map, a
    seasonal banner) registers it from ``instance/blocks.py`` instead of
    editing CATALOG above, so the next upgrade of Limen has nothing to
    conflict with. See docs/INSTANCES.md.

    Deliberately narrow: leaf blocks only, and never a replacement for a block
    Limen ships. Redefining ``feed`` would change what every client already
    understands by it, which is exactly what this catalog exists to prevent.
    Fails loudly, at boot, so a typo cannot reach an operator as a block that
    silently refuses to save.
    """
    catalog = CATALOG.get(page_type)
    if catalog is None:
        raise ValueError(f"register_block: unknown page type {page_type!r}")
    if block_id in catalog:
        raise ValueError(
            f"register_block: {page_type!r} already has a block {block_id!r}"
        )
    catalog[block_id] = dict(options or {})


def load_instance_blocks(module_name: str = "instance.blocks") -> None:
    """Import the deployment's block module, if it has one.

    Runs once at startup (see LayoutsConfig.ready). A missing module is the
    normal case, so it is silent; a module that exists but fails to import is
    a real bug and propagates.
    """
    try:
        importlib.import_module(module_name)
    except ModuleNotFoundError as exc:
        # Only swallow "the instance has no such module" — not an import error
        # raised from inside one, which would hide the deployment's own typos.
        parts = module_name.split(".")
        missing = {".".join(parts[: i + 1]) for i in range(len(parts))}
        if exc.name not in missing:
            raise


class LayoutValidationError(ValueError):
    """Carries a machine-readable detail string (becomes ErrorOut.detail)."""


def validate_blocks(page_type: str, blocks: list[dict]) -> list[dict]:
    """Normalize ``blocks`` against the catalog or raise LayoutValidationError.

    Rejects unknown page types, unknown/duplicate block ids, unknown option
    keys, out-of-domain option values, and containers nested inside
    containers. Returns blocks in canonical shape:
    ``{"id", "visible", "options", "children"}``.

    Ids are unique across the whole tree, not per level: a block appearing
    both at the top level and inside a container would make "which one did the
    operator mean" unanswerable, and every consumer keys on the id.
    """
    catalog = CATALOG.get(page_type)
    if catalog is None:
        raise LayoutValidationError("unknown_page_type")

    seen: set[str] = set()

    def normalize(block: dict, *, inside_container: bool) -> dict:
        block_id = block.get("id")
        if block_id not in catalog:
            raise LayoutValidationError(f"unknown_block:{block_id}")
        # Structural rule first: a container inside a container is also a
        # duplicate id, but "nested_container" names the rule that was
        # actually broken, which is what an operator needs to hear.
        is_container = block_id in CONTAINERS
        if is_container and inside_container:
            raise LayoutValidationError(f"nested_container:{block_id}")

        if block_id in seen:
            raise LayoutValidationError(f"duplicate_block:{block_id}")
        seen.add(block_id)

        domains = catalog[block_id]
        options = block.get("options") or {}
        for key, value in options.items():
            domain = domains.get(key)
            if domain is None:
                raise LayoutValidationError(f"unknown_option:{block_id}.{key}")
            if domain is bool:
                valid = isinstance(value, bool)
            else:
                # bool is an int subclass — True would pass `in {1, 2}`,
                # so choice domains reject bools explicitly.
                valid = not isinstance(value, bool) and value in domain
            if not valid:
                raise LayoutValidationError(f"invalid_option:{block_id}.{key}")

        children = block.get("children") or []
        if children and not is_container:
            raise LayoutValidationError(f"not_a_container:{block_id}")

        return {
            "id": block_id,
            "visible": bool(block.get("visible", True)),
            "options": options,
            "children": [normalize(child, inside_container=True) for child in children],
        }

    return [normalize(block, inside_container=False) for block in blocks]
