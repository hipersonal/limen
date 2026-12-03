"""End-to-end tests for the layouts API — the authorized flows that can't be
exercised from outside without a real superuser session (TOTP-gated in dev)."""

import json
import sys
import tempfile
from pathlib import Path
from unittest import mock

from django.test import Client, SimpleTestCase, TestCase

from accounts.models import User
from accounts.testing import force_sign_in

from . import blocks
from .models import PageLayout

VALID_DRAFT = {
    "blocks": [
        {"id": "map", "visible": True, "options": {}},
        {"id": "categories", "visible": True, "options": {"showDirectory": True}},
        {"id": "feed", "visible": True, "options": {"cardSize": "rg", "columns": 4}},
    ]
}


MOBILE_DRAFT = {
    "blocks": [
        {"id": "map", "visible": True, "options": {}},
        {"id": "citySwitcher", "visible": False, "options": {}},
        {"id": "feed", "visible": True, "options": {"cardSize": "sm"}},
    ]
}


class LayoutApiTests(TestCase):
    def setUp(self):
        self.superuser = User.objects.create_superuser(
            username="op", email="op@example.com", password="x"
        )
        self.member = User.objects.create_user(
            username="member", email="member@example.com", password="x"
        )
        self.client = Client()

    def put_draft(self, body: dict, page_type: str = "home"):
        return self.client.put(
            f"/api/layouts/{page_type}/draft",
            data=json.dumps(body),
            content_type="application/json",
        )

    # ---- authorization -----------------------------------------------------

    def test_non_superuser_is_rejected(self):
        force_sign_in(self.client, self.member)
        self.assertEqual(self.client.get("/api/layouts/home/draft").status_code, 401)
        self.assertEqual(self.put_draft(VALID_DRAFT).status_code, 401)
        self.assertEqual(self.client.post("/api/layouts/home/publish").status_code, 401)

    def test_a_session_without_the_second_factor_is_rejected(self):
        """`force_login` alone is a Django session nobody passed TOTP for,
        which is what a password-only login anywhere else would produce."""
        self.client.force_login(self.superuser)
        self.assertEqual(self.client.get("/api/layouts/home/draft").status_code, 401)
        self.assertEqual(self.put_draft(VALID_DRAFT).status_code, 401)
        for action in ("publish", "discard"):
            self.assertEqual(
                self.client.post(f"/api/layouts/home/{action}").status_code, 401
            )
        self.assertFalse(PageLayout.objects.exists())

    # ---- draft lifecycle ---------------------------------------------------

    def test_web_map_can_publish_with_a_floating_categories_panel(self):
        force_sign_in(self.client, self.superuser)
        invalid_map = {
            "id": "map",
            "visible": True,
            "options": {"showCategories": "yes"},
        }
        self.assertEqual(self.put_draft({"blocks": [invalid_map]}).status_code, 422)
        map_block = {**invalid_map, "options": {"showCategories": True}}
        self.assertEqual(self.put_draft({"blocks": [map_block]}).status_code, 200)
        self.assertEqual(
            self.put_draft(
                {"blocks": [map_block]}, page_type="mobile-home"
            ).status_code,
            422,
        )
        self.assertEqual(self.client.post("/api/layouts/home/publish").status_code, 200)
        response = self.client.get("/api/layouts/home")
        self.assertEqual(
            response.json()["blocks"][0]["options"], {"showCategories": True}
        )

    def test_draft_roundtrip_does_not_publish(self):
        force_sign_in(self.client, self.superuser)
        res = self.put_draft(VALID_DRAFT)
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res["Cache-Control"], "private, no-store")
        body = res.json()
        self.assertEqual(len(body["blocks"]), 3)
        self.assertEqual(body["published_blocks"], [])
        self.assertIsNone(body["published_at"])

        # The public page still sees nothing until an explicit publish.
        public = self.client.get("/api/layouts/home").json()
        self.assertEqual(public["blocks"], [])
        self.assertIsNone(public["published_at"])

    def test_invalid_draft_is_422_and_nothing_is_written(self):
        force_sign_in(self.client, self.superuser)
        self.put_draft(VALID_DRAFT)

        for bad, detail in [
            ({"blocks": [{"id": "hero"}]}, "unknown_block:hero"),
            ({"blocks": [{"id": "map"}, {"id": "map"}]}, "duplicate_block:map"),
            (
                {"blocks": [{"id": "feed", "options": {"cardSize": "xxl"}}]},
                "invalid_option:feed.cardSize",
            ),
            (
                {"blocks": [{"id": "feed", "options": {"columns": True}}]},
                "invalid_option:feed.columns",
            ),
        ]:
            res = self.put_draft(bad)
            self.assertEqual(res.status_code, 422, bad)
            self.assertEqual(res.json()["detail"], detail)

        # Draft still holds the last valid payload.
        layout = PageLayout.objects.get(page_type="home")
        self.assertEqual(len(layout.draft_blocks), 3)

    def test_publish_then_discard(self):
        force_sign_in(self.client, self.superuser)
        self.put_draft(VALID_DRAFT)

        published = self.client.post("/api/layouts/home/publish")
        self.assertEqual(published.status_code, 200)
        self.assertIsNotNone(published.json()["published_at"])

        # Public GET now serves the blocks, stamped for cache revalidation.
        public = self.client.get("/api/layouts/home").json()
        self.assertEqual(len(public["blocks"]), 3)
        self.assertIsNotNone(public["published_at"])

        # Edit the draft, then discard: draft snaps back to published.
        self.put_draft({"blocks": [{"id": "map"}]})
        discarded = self.client.post("/api/layouts/home/discard").json()
        self.assertEqual(len(discarded["blocks"]), 3)
        self.assertEqual(discarded["blocks"], discarded["published_blocks"])

    def test_unknown_page_type_is_404_everywhere(self):
        force_sign_in(self.client, self.superuser)
        for hit in [
            lambda: self.client.get("/api/layouts/nope"),
            lambda: self.client.get("/api/layouts/nope/draft"),
            lambda: self.put_draft(VALID_DRAFT, page_type="nope"),
            lambda: self.client.post("/api/layouts/nope/publish"),
        ]:
            self.assertEqual(hit().status_code, 404)

    # ---- page types are scoped, not shared ---------------------------------

    def test_mobile_page_type_has_its_own_blocks_and_option_domains(self):
        """The mobile client is a separate page type, not a second reader of
        `home` — so each page's option domains are enforced independently and
        a desktop-only choice can never decide a phone layout."""
        force_sign_in(self.client, self.superuser)

        self.assertEqual(self.put_draft(MOBILE_DRAFT, "mobile-home").status_code, 200)

        # `citySwitcher` is mobile-only.
        self.assertEqual(
            self.put_draft(
                {"blocks": [{"id": "citySwitcher", "visible": True, "options": {}}]},
                "home",
            ).status_code,
            422,
        )

        # `columns` is desktop-only: a phone has one.
        self.assertEqual(
            self.put_draft(
                {"blocks": [{"id": "feed", "options": {"columns": 4}}]},
                "mobile-home",
            ).status_code,
            422,
        )

        # `xl` is a desktop density; mobile allows only rg/sm.
        self.assertEqual(
            self.put_draft(
                {"blocks": [{"id": "feed", "options": {"cardSize": "xl"}}]},
                "mobile-home",
            ).status_code,
            422,
        )
        self.assertEqual(
            self.put_draft(
                {
                    "blocks": [
                        {"id": "feed", "options": {"cardSize": "xl", "columns": 3}}
                    ]
                },
                "home",
            ).status_code,
            200,
        )

    def test_publishing_one_page_type_leaves_the_other_alone(self):
        """One row per page type: an operator publishing the website must not
        move what the mobile app renders."""
        force_sign_in(self.client, self.superuser)
        self.put_draft(VALID_DRAFT, "home")
        self.put_draft(MOBILE_DRAFT, "mobile-home")
        self.client.post("/api/layouts/home/publish")

        mobile = self.client.get("/api/layouts/mobile-home").json()
        self.assertEqual(mobile["blocks"], [])
        self.assertIsNone(mobile["published_at"])

        self.client.post("/api/layouts/mobile-home/publish")
        published = self.client.get("/api/layouts/mobile-home").json()
        self.assertEqual(
            [b["id"] for b in published["blocks"]],
            ["map", "citySwitcher", "feed"],
        )
        # Visibility survives the round trip — it is the cross-client axis.
        self.assertFalse(published["blocks"][1]["visible"])

    # ---- containers ---------------------------------------------------------

    def test_a_container_holds_its_children(self):
        force_sign_in(self.client, self.superuser)
        response = self.put_draft(
            {
                "blocks": [
                    {"id": "map", "visible": True, "options": {}},
                    {
                        "id": "columns",
                        "options": {"count": 2},
                        "children": [
                            {"id": "categories", "options": {}},
                            {"id": "feed", "options": {"cardSize": "rg"}},
                        ],
                    },
                ]
            },
            "home",
        )
        self.assertEqual(response.status_code, 200)
        blocks = response.json()["blocks"]
        self.assertEqual([b["id"] for b in blocks], ["map", "columns"])
        self.assertEqual(
            [c["id"] for c in blocks[1]["children"]], ["categories", "feed"]
        )
        # Leaves normalize with an empty children list rather than a missing key.
        self.assertEqual(blocks[0]["children"], [])

    def test_a_container_cannot_hold_a_container(self):
        """One level of nesting only — see blocks.CONTAINERS."""
        force_sign_in(self.client, self.superuser)
        response = self.put_draft(
            {
                "blocks": [
                    {
                        "id": "columns",
                        "children": [{"id": "columns", "children": []}],
                    }
                ]
            },
            "home",
        )
        self.assertEqual(response.status_code, 422)
        self.assertEqual(response.json()["detail"], "nested_container:columns")

    def test_a_leaf_cannot_hold_children(self):
        force_sign_in(self.client, self.superuser)
        response = self.put_draft(
            {"blocks": [{"id": "map", "children": [{"id": "feed"}]}]},
            "home",
        )
        self.assertEqual(response.status_code, 422)
        self.assertEqual(response.json()["detail"], "not_a_container:map")

    def test_ids_are_unique_across_the_whole_tree(self):
        """A block at the top level and inside a container would be ambiguous
        to every consumer, which all key on the id."""
        force_sign_in(self.client, self.superuser)
        response = self.put_draft(
            {
                "blocks": [
                    {"id": "feed", "options": {}},
                    {"id": "columns", "children": [{"id": "feed"}]},
                ]
            },
            "home",
        )
        self.assertEqual(response.status_code, 422)
        self.assertEqual(response.json()["detail"], "duplicate_block:feed")

    def test_mobile_has_no_container(self):
        """Side-by-side sections are a desktop affordance; a phone has one
        column."""
        force_sign_in(self.client, self.superuser)
        self.assertEqual(
            self.put_draft({"blocks": [{"id": "columns"}]}, "mobile-home").status_code,
            422,
        )

    # ---- dashboard page type ------------------------------------------------

    def test_dashboard_is_its_own_page_type(self):
        force_sign_in(self.client, self.superuser)
        response = self.put_draft(
            {
                "blocks": [
                    {"id": "stats", "options": {"density": "compact"}},
                    {
                        "id": "columns",
                        "options": {"count": 2},
                        "children": [
                            {"id": "activity", "options": {"limit": 10}},
                            {"id": "quickLinks", "options": {}},
                        ],
                    },
                ]
            },
            "dashboard",
        )
        self.assertEqual(response.status_code, 200)

        # Dashboard blocks are not homepage blocks, and vice versa.
        self.assertEqual(
            self.put_draft({"blocks": [{"id": "stats"}]}, "home").status_code, 422
        )
        self.assertEqual(
            self.put_draft({"blocks": [{"id": "map"}]}, "dashboard").status_code, 422
        )


class InstanceBlockTests(SimpleTestCase):
    """The hook a deployment uses to add a block without editing the catalog.

    Every test patches CATALOG so a registration cannot leak into the others.
    """

    def setUp(self):
        patcher = mock.patch.dict(blocks.CATALOG["home"])
        patcher.start()
        self.addCleanup(patcher.stop)

    def test_a_registered_block_validates(self):
        blocks.register_block(
            "home", "delivery", {"radius": frozenset({1, 5}), "labelled": bool}
        )
        result = blocks.validate_blocks(
            "home",
            [{"id": "delivery", "options": {"radius": 5, "labelled": True}}],
        )
        self.assertEqual(result[0]["id"], "delivery")

    def test_a_registered_block_still_rejects_values_outside_its_domain(self):
        blocks.register_block("home", "delivery", {"radius": frozenset({1, 5})})
        with self.assertRaisesMessage(
            blocks.LayoutValidationError, "invalid_option:delivery.radius"
        ):
            blocks.validate_blocks(
                "home", [{"id": "delivery", "options": {"radius": 99}}]
            )

    def test_a_block_limen_ships_cannot_be_redefined(self):
        with self.assertRaisesMessage(ValueError, "already has a block 'feed'"):
            blocks.register_block("home", "feed", {})

    def test_an_unknown_page_type_is_refused(self):
        with self.assertRaisesMessage(ValueError, "unknown page type"):
            blocks.register_block("checkout", "promo")

    def test_without_registration_the_block_is_unknown(self):
        with self.assertRaisesMessage(
            blocks.LayoutValidationError, "unknown_block:delivery"
        ):
            blocks.validate_blocks("home", [{"id": "delivery"}])


class InstanceBlockLoaderTests(SimpleTestCase):
    def setUp(self):
        patcher = mock.patch.dict(blocks.CATALOG["home"])
        patcher.start()
        self.addCleanup(patcher.stop)

    def write_module(self, name, source):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        Path(directory.name, f"{name}.py").write_text(source, encoding="utf-8")
        sys.path.insert(0, directory.name)
        self.addCleanup(sys.path.remove, directory.name)
        self.addCleanup(sys.modules.pop, name, None)

    def test_imports_the_instance_module_which_registers_its_blocks(self):
        self.write_module(
            "lmn44_instance_blocks",
            "from layouts.blocks import register_block\n"
            "register_block('home', 'promo', {'tone': frozenset({'warm', 'cool'})})\n",
        )
        blocks.load_instance_blocks("lmn44_instance_blocks")
        self.assertIn("promo", blocks.CATALOG["home"])

    def test_a_deployment_with_no_instance_module_is_fine(self):
        blocks.load_instance_blocks("lmn44_does_not_exist")
        blocks.load_instance_blocks("lmn44_does_not_exist.blocks")

    def test_an_import_error_inside_the_module_is_not_swallowed(self):
        self.write_module("lmn44_broken_blocks", "import lmn44_missing_dependency\n")
        with self.assertRaises(ModuleNotFoundError):
            blocks.load_instance_blocks("lmn44_broken_blocks")
