import io
import json
import os
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from threading import Barrier, Event
from time import perf_counter
from unittest import skipUnless
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.db import close_old_connections, connection, transaction
from django.db.models import Q
from django.test import Client, TestCase, TransactionTestCase, override_settings, tag
from django.test.utils import CaptureQueriesContext
from django.utils import timezone
from django.utils.dateparse import parse_datetime
from PIL import Image

from accounts.models import MapSearchOrigin
from accounts.testing import force_sign_in

from . import images, matching
from .models import (
    BarterEvent,
    BarterMessage,
    BarterOffer,
    BarterTransaction,
    CommunityPushOffer,
    Favorite,
    Listing,
    ListingCategory,
    ListingCategoryAssignment,
    ListingImage,
    ListingMessage,
    ListingReport,
    ListingTag,
    ListingTransaction,
    ListingTransactionEvent,
    MarketInterest,
    MarketInterestTag,
    MarketNeed,
    MarketNeedTag,
    MemberBlock,
    MemberCapacity,
    MemberCapacityTag,
    OpportunityMessage,
    OpportunityNotice,
    OpportunityPreference,
)
from .privacy import ZONE_RADIUS_METERS, approximate_location
from .search import _public_radius_candidates, apply_text_filter, filter_by_category

User = get_user_model()


def photo(size=(40, 30), fmt="JPEG", name="p.jpg", color="red", **save):
    buffer = io.BytesIO()
    Image.new("RGB", size, color).save(buffer, format=fmt, **save)
    return SimpleUploadedFile(name, buffer.getvalue(), "application/octet-stream")


def form(**overrides):
    base = {
        "title": "Sourdough bread",
        "category": "food",
        "mode": "pesos",
        "price": "1,800",
        "availability": "today",
    }
    base.update(overrides)
    return base


def _restore_latest_migrations():
    from django.db.migrations.executor import MigrationExecutor

    executor = MigrationExecutor(connection)
    executor.migrate(executor.loader.graph.leaf_nodes())


class OpportunityMessageReadStateMigrationTests(TransactionTestCase):
    def test_migration_marks_existing_messages_read_without_changing_history(self):
        from django.db.migrations.executor import MigrationExecutor

        migrate_from = ("listings", "0028_opportunity_exchange_modes")
        migrate_to = ("listings", "0029_opportunitymessage_read_at")
        MigrationExecutor(connection).migrate([migrate_from])
        try:
            old_apps = (
                MigrationExecutor(connection).loader.project_state([migrate_from]).apps
            )
            old_need = old_apps.get_model("listings", "MarketNeed")
            old_message = old_apps.get_model("listings", "OpportunityMessage")
            sender = User.objects.create_user(
                "opportunity-read-sender", "opportunity-read-sender@example.test"
            )
            recipient = User.objects.create_user(
                "opportunity-read-recipient",
                "opportunity-read-recipient@example.test",
            )
            need = old_need.objects.create(
                owner_id=recipient.pk,
                title="Need flour",
                kind="goods",
                category="food",
                expires_at=timezone.now() + timedelta(days=1),
            )
            message = old_message.objects.create(
                need_id=need.pk,
                sender_id=sender.pk,
                recipient_id=recipient.pk,
                body="Historical message",
            )
            old_created_at = message.created_at

            MigrationExecutor(connection).migrate([migrate_to])
            new_apps = (
                MigrationExecutor(connection).loader.project_state([migrate_to]).apps
            )
            migrated = new_apps.get_model("listings", "OpportunityMessage").objects.get(
                pk=message.pk
            )
            self.assertEqual(migrated.created_at, old_created_at)
            self.assertEqual(migrated.read_at, old_created_at)
        finally:
            _restore_latest_migrations()


class CommunityOfferNoticeMigrationTests(TransactionTestCase):
    def test_migration_marks_existing_offer_notices_as_interest_matches(self):
        from django.db.migrations.executor import MigrationExecutor

        migrate_from = ("listings", "0029_opportunitymessage_read_at")
        migrate_to = ("listings", "0030_opportunitynotice_is_community_offer_and_more")
        MigrationExecutor(connection).migrate([migrate_from])
        try:
            old_apps = (
                MigrationExecutor(connection).loader.project_state([migrate_from]).apps
            )
            owner = User.objects.create_user(
                "community-migration-owner", "community-migration-owner@example.test"
            )
            recipient = User.objects.create_user(
                "community-migration-recipient",
                "community-migration-recipient@example.test",
            )
            listing = old_apps.get_model("listings", "Listing").objects.create(
                owner_id=owner.pk,
                title="Old offer",
                category="food",
                mode="pesos",
                availability="today",
            )
            old_notice = old_apps.get_model("listings", "OpportunityNotice")
            notice = old_notice.objects.create(
                recipient_id=recipient.pk,
                listing_id=listing.pk,
                delivered_at=timezone.now(),
            )

            MigrationExecutor(connection).migrate([migrate_to])
            new_apps = (
                MigrationExecutor(connection).loader.project_state([migrate_to]).apps
            )
            migrated = new_apps.get_model("listings", "OpportunityNotice").objects.get(
                pk=notice.pk
            )
            self.assertTrue(migrated.is_interest_offer)
            self.assertFalse(migrated.is_community_offer)
        finally:
            _restore_latest_migrations()


class MarketInterestTagMigrationTests(TransactionTestCase):
    def test_migration_backfills_distinct_valid_tags_and_preserves_json(self):
        from django.db.migrations.executor import MigrationExecutor

        migrate_from = ("listings", "0021_listingtag")
        migrate_to = ("listings", "0022_marketinteresttag")
        MigrationExecutor(connection).migrate([migrate_from])
        try:
            old_apps = (
                MigrationExecutor(connection).loader.project_state([migrate_from]).apps
            )
            old_interest_model = old_apps.get_model("listings", "MarketInterest")
            owner = User.objects.create_user(
                "interest-migration", "interest-migration@example.test"
            )
            interest = old_interest_model.objects.create(
                owner_id=owner.pk,
                kind="goods",
                category="food",
                tags=["flour", "flour", {"malformed": "entry"}, ""],
                city="example",
            )

            MigrationExecutor(connection).migrate([migrate_to])
            new_apps = (
                MigrationExecutor(connection).loader.project_state([migrate_to]).apps
            )
            new_interest_model = new_apps.get_model("listings", "MarketInterest")
            new_tag_model = new_apps.get_model("listings", "MarketInterestTag")
            migrated = new_interest_model.objects.get(pk=interest.pk)

            self.assertEqual(
                migrated.tags, ["flour", "flour", {"malformed": "entry"}, ""]
            )
            self.assertEqual(
                list(
                    new_tag_model.objects.filter(interest_id=interest.pk).values_list(
                        "tag", flat=True
                    )
                ),
                ["flour"],
            )
        finally:
            _restore_latest_migrations()


class NeedAndCapacityTagMigrationTests(TransactionTestCase):
    def test_migration_backfills_existing_need_and_capacity_tags(self):
        from django.db.migrations.executor import MigrationExecutor

        migrate_from = ("listings", "0022_marketinteresttag")
        migrate_to = ("listings", "0023_marketneedtag_membercapacitytag")
        MigrationExecutor(connection).migrate([migrate_from])
        try:
            old_apps = (
                MigrationExecutor(connection).loader.project_state([migrate_from]).apps
            )
            old_need = old_apps.get_model("listings", "MarketNeed")
            old_capacity = old_apps.get_model("listings", "MemberCapacity")
            owner = User.objects.create_user(
                "tag-migration", "tag-migration@example.test"
            )
            need = old_need.objects.create(
                owner_id=owner.pk,
                title="Need flour",
                category="food",
                tags=["flour", "flour", {"malformed": "value"}],
                expires_at=timezone.now() + timedelta(days=1),
            )
            capacity = old_capacity.objects.create(
                owner_id=owner.pk,
                title="Flour supply",
                category="food",
                tags=["flour", "rice", "rice"],
            )

            MigrationExecutor(connection).migrate([migrate_to])
            new_apps = (
                MigrationExecutor(connection).loader.project_state([migrate_to]).apps
            )
            new_need_tag = new_apps.get_model("listings", "MarketNeedTag")
            new_capacity_tag = new_apps.get_model("listings", "MemberCapacityTag")
            self.assertEqual(
                set(
                    new_need_tag.objects.filter(need_id=need.pk).values_list(
                        "tag", flat=True
                    )
                ),
                {"flour"},
            )
            self.assertEqual(
                set(
                    new_capacity_tag.objects.filter(
                        capacity_id=capacity.pk
                    ).values_list("tag", flat=True)
                ),
                {"flour", "rice"},
            )
        finally:
            _restore_latest_migrations()


class ListingCategoriesMigrationTests(TransactionTestCase):
    def test_migration_backfills_each_primary_listing_category(self):
        from django.db.migrations.executor import MigrationExecutor

        migrate_from = ("listings", "0023_marketneedtag_membercapacitytag")
        migrate_to = ("listings", "0024_listing_categories")
        MigrationExecutor(connection).migrate([migrate_from])
        try:
            old_apps = (
                MigrationExecutor(connection).loader.project_state([migrate_from]).apps
            )
            old_listing = old_apps.get_model("listings", "Listing")
            old_category = old_apps.get_model("listings", "ListingCategory")
            category, _ = old_category.objects.get_or_create(
                slug="food",
                defaults={
                    "name_es": "Comida",
                    "name_en": "Food",
                    "icon": "🍕",
                    "position": 0,
                },
            )
            owner = User.objects.create_user(
                "category-migration", "category-migration@example.test"
            )
            category_id = category.pk
            listing = old_listing.objects.create(
                owner_id=owner.pk,
                title="Migration listing",
                category="food",
                mode="pesos",
                price="10",
                availability="now",
            )
            MigrationExecutor(connection).migrate([migrate_to])
            new_apps = (
                MigrationExecutor(connection).loader.project_state([migrate_to]).apps
            )
            assignment = new_apps.get_model("listings", "ListingCategoryAssignment")
            self.assertEqual(
                list(
                    assignment.objects.filter(listing_id=listing.pk).values_list(
                        "category_id", flat=True
                    )
                ),
                [category_id],
            )
        finally:
            _restore_latest_migrations()


class ImageProcessingTests(TestCase):
    def test_reencodes_to_a_bounded_jpeg(self):
        out = images.process(photo(size=(3200, 2400), fmt="PNG").read())
        self.assertEqual(out.content_type, "image/jpeg")
        self.assertEqual((out.width, out.height), (1600, 1200))
        self.assertTrue(out.data.startswith(b"\xff\xd8"))

    def test_drops_exif_including_gps(self):
        source = Image.new("RGB", (20, 20), "blue")
        exif = Image.Exif()
        exif[0x8825] = {1: "N", 2: (38.0, 0.0, 0.0)}  # GPSInfo
        exif[0x010F] = "SomePhone"  # Make
        buffer = io.BytesIO()
        source.save(buffer, format="JPEG", exif=exif)
        self.assertIn(b"SomePhone", buffer.getvalue())
        out = images.process(buffer.getvalue())
        self.assertNotIn(b"SomePhone", out.data)
        self.assertEqual(len(Image.open(io.BytesIO(out.data)).getexif()), 0)

    def test_applies_the_orientation_tag_before_dropping_it(self):
        exif = Image.Exif()
        exif[0x0112] = 6  # rotate 270 to display
        buffer = io.BytesIO()
        Image.new("RGB", (3200, 1600), "green").save(buffer, format="JPEG", exif=exif)
        out = images.process(buffer.getvalue())
        self.assertEqual((out.width, out.height), (800, 1600))

    def test_flattens_transparency_onto_white(self):
        buffer = io.BytesIO()
        Image.new("RGBA", (3200, 2400), (0, 0, 0, 0)).save(buffer, format="PNG")
        out = images.process(buffer.getvalue())
        self.assertEqual((out.width, out.height), (1600, 1200))
        pixel = Image.open(io.BytesIO(out.data)).getpixel((4, 4))
        self.assertTrue(all(channel > 240 for channel in pixel))

    def test_resizes_palette_transparency_before_flattening(self):
        buffer = io.BytesIO()
        palette_image = Image.new("P", (3200, 2400), 0)
        palette_image.putpalette([0, 0, 0, 255, 0, 0] + [0] * 762)
        palette_image.info["transparency"] = 0
        palette_image.save(buffer, format="PNG")

        out = images.process(buffer.getvalue())
        self.assertEqual((out.width, out.height), (1600, 1200))
        pixel = Image.open(io.BytesIO(out.data)).getpixel((4, 4))
        self.assertTrue(all(channel > 240 for channel in pixel))

    def test_refuses_what_is_not_a_raster_image(self):
        for raw in (
            b"<svg xmlns='http://www.w3.org/2000/svg'/>",
            b"GIF89a" + b"\x00" * 20,
            b"not an image",
        ):
            with self.assertRaises(images.ImageError) as ctx:
                images.process(raw)
            self.assertEqual(str(ctx.exception), "unsupported_type")

    def test_refuses_empty_and_oversized(self):
        with self.assertRaises(images.ImageError) as ctx:
            images.process(b"")
        self.assertEqual(str(ctx.exception), "empty_file")
        with self.assertRaises(images.ImageError) as ctx:
            images.process(b"\x00" * (images.MAX_UPLOAD_BYTES + 1))
        self.assertEqual(str(ctx.exception), "image_too_large")

    def test_oversized_upload_is_rejected_before_reading_it(self):
        class OversizedUpload:
            size = images.MAX_UPLOAD_BYTES + 1

            def read(self, *_args):
                raise AssertionError("oversized upload should not be read")

        with self.assertRaises(images.ImageError) as ctx:
            images.process_upload(OversizedUpload())
        self.assertEqual(str(ctx.exception), "image_too_large")

    def test_upload_read_is_bounded_even_if_reported_size_is_small(self):
        class MisreportedUpload:
            size = 1

            def __init__(self):
                self.requested_bytes = None

            def read(self, size):
                self.requested_bytes = size
                return b"x" * size

        upload = MisreportedUpload()
        with self.assertRaises(images.ImageError) as ctx:
            images.process_upload(upload)
        self.assertEqual(upload.requested_bytes, images.MAX_UPLOAD_BYTES + 1)
        self.assertEqual(str(ctx.exception), "image_too_large")

    def test_refuses_absurd_dimensions_before_decoding(self):
        buffer = io.BytesIO()
        Image.new("1", (9_000, 7_000)).save(buffer, format="PNG")
        with self.assertRaises(images.ImageError) as ctx:
            images.process(buffer.getvalue())
        self.assertEqual(str(ctx.exception), "image_too_large")


class CreateListingTests(TestCase):
    url = "/api/listings"

    def setUp(self):
        self.user = User.objects.create_user(
            "ana", "ana@example.test", "x", first_name="Ana"
        )
        self.client = Client(enforce_csrf_checks=True)
        force_sign_in(self.client, self.user)
        # A CSRF token the client can send; the cookie is set by any response.
        self.client.get("/api/auth/csrf")
        self.token = self.client.cookies["csrftoken"].value

    def post(self, data=None, photos=(), client=None, token=True):
        body = dict(data if data is not None else form())
        if photos:
            body["photos"] = list(photos)
        headers = {"HTTP_X_CSRFTOKEN": self.token} if token else {}
        return (client or self.client).post(self.url, body, **headers)

    def test_anonymous_is_refused(self):
        response = self.post(client=Client())
        self.assertEqual(response.status_code, 401)
        self.assertEqual(Listing.objects.count(), 0)

    def test_a_session_that_skipped_totp_is_refused(self):
        client = Client()
        client.force_login(self.user)
        self.assertEqual(self.post(client=client).status_code, 401)

    def test_missing_csrf_token_is_refused(self):
        self.assertEqual(self.post(token=False).status_code, 403)
        self.assertEqual(Listing.objects.count(), 0)

    def test_publishes_a_listing_with_ordered_photos(self):
        response = self.post(
            form(tags=["bread", "sourdough"], description="  Baked today. "),
            photos=[photo(color="red"), photo(color="blue")],
        )
        self.assertEqual(response.status_code, 201, response.content)
        body = response.json()
        self.assertEqual(body["title"], "Sourdough bread")
        self.assertEqual(body["price"], "1800.00")
        self.assertEqual(body["tags"], ["bread", "sourdough"])
        self.assertEqual(body["description"], "Baked today.")
        self.assertEqual(body["author"], "Ana")
        self.assertEqual(len(body["images"]), 2)
        listing = Listing.objects.get()
        self.assertEqual(listing.owner, self.user)
        self.assertEqual(
            list(listing.images.values_list("position", flat=True)), [0, 1]
        )

    def test_accepts_the_maximum_number_of_photos_in_display_order(self):
        colors = ("red", "orange", "yellow", "green", "blue", "purple")
        uploads = [photo(color=color) for color in colors]
        expected_hashes = [images.process(upload.read()).sha256 for upload in uploads]
        for upload in uploads:
            upload.seek(0)

        response = self.post(photos=uploads)

        self.assertEqual(response.status_code, 201, response.content)
        self.assertEqual(len(response.json()["images"]), images.MAX_IMAGES)
        listing = Listing.objects.get()
        self.assertEqual(
            list(listing.images.values_list("position", flat=True)),
            list(range(images.MAX_IMAGES)),
        )
        saved_hashes = list(
            listing.images.order_by("position").values_list("sha256", flat=True)
        )
        self.assertEqual(saved_hashes, expected_hashes)

    def test_total_file_limit_rejects_multipart_before_creating_a_listing(self):
        with patch("listings.upload_limits.MAX_LISTING_FILE_BYTES", 8):
            response = self.post(photos=[photo()])

        self.assertEqual(response.status_code, 413, response.content)
        self.assertEqual(response.json(), {"detail": "listing_upload_too_large"})
        self.assertEqual(Listing.objects.count(), 0)
        self.assertEqual(ListingImage.objects.count(), 0)

    def test_total_file_limit_does_not_partially_edit_a_listing(self):
        listing = Listing.objects.create(
            owner=self.user,
            title="Original title",
            category="food",
            mode="pesos",
            price="10",
            availability="today",
        )
        body = form(title="Changed title")
        body["photo_order"] = "[-1]"
        body["photos"] = [photo()]

        with patch("listings.upload_limits.MAX_LISTING_FILE_BYTES", 8):
            response = self.client.post(
                f"/api/listings/{listing.pk}/edit",
                body,
                HTTP_X_CSRFTOKEN=self.token,
            )

        self.assertEqual(response.status_code, 413, response.content)
        self.assertEqual(response.json(), {"detail": "listing_upload_too_large"})
        listing.refresh_from_db()
        self.assertEqual(listing.title, "Original title")
        self.assertEqual(ListingImage.objects.filter(listing=listing).count(), 0)

    def test_publishes_and_filters_a_listing_in_multiple_categories(self):
        response = self.post(form(category="food", categories=["food", "pets"]))
        self.assertEqual(response.status_code, 201, response.content)
        self.assertEqual(set(response.json()["categories"]), {"food", "pets"})
        result = self.client.get("/api/listings?category=pets").json()
        self.assertEqual([item["id"] for item in result], [response.json()["id"]])
        self.assertEqual(
            set(
                ListingCategoryAssignment.objects.filter(
                    listing_id=response.json()["id"]
                ).values_list("category__slug", flat=True)
            ),
            {"food", "pets"},
        )

    def test_secondary_categories_are_validated_and_bounded(self):
        invalid = self.post(
            form(category="food", categories=["food", "not-configured"])
        )
        self.assertEqual(invalid.status_code, 400)
        self.assertEqual(invalid.json(), {"detail": "invalid_category"})

        too_many = self.post(
            form(
                category="food",
                categories=[
                    "food",
                    "pets",
                    "garden",
                    "clothing",
                    "home",
                    "tech",
                    "services",
                    "goods",
                    "trueque",
                    "jobs",
                    "other",
                ],
            )
        )
        self.assertEqual(too_many.status_code, 400)
        self.assertEqual(too_many.json(), {"detail": "too_many_categories"})
        self.assertEqual(Listing.objects.count(), 0)

    def test_publishes_a_service_and_preserves_the_legacy_goods_default(self):
        response = self.post(
            form(
                kind="services",
                category="services",
                service_details="A domicilio, martes a sábados con turno previo.",
            )
        )

        self.assertEqual(response.status_code, 201, response.content)
        self.assertEqual(response.json()["kind"], "services")
        self.assertEqual(
            response.json()["service_details"],
            "A domicilio, martes a sábados con turno previo.",
        )
        self.assertEqual(Listing.objects.get().kind, Listing.Kind.SERVICES)

        legacy = self.post(form(title="A product"))
        self.assertEqual(legacy.status_code, 201, legacy.content)
        self.assertEqual(legacy.json()["kind"], "goods")

        legacy_edit = self.client.post(
            f"/api/listings/{response.json()['id']}/edit",
            {**form(kind="services", category="services"), "photo_order": "[]"},
            HTTP_X_CSRFTOKEN=self.token,
        )
        self.assertEqual(legacy_edit.status_code, 200, legacy_edit.content)
        self.assertEqual(
            legacy_edit.json()["service_details"],
            "A domicilio, martes a sábados con turno previo.",
        )

    def test_a_listing_may_have_no_photos(self):
        response = self.post()
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.json()["images"], [])

    def test_barter_only_ignores_the_price(self):
        response = self.post(form(mode="trueque", price="999"))
        self.assertEqual(response.status_code, 201)
        self.assertIsNone(response.json()["price"])

    def test_refusals_are_codes_and_write_nothing(self):
        cases = {
            "title_required": form(title="   "),
            "title_too_long": form(title="x" * 61),
            "invalid_category": form(category="Not A Slug"),
            "invalid_tag": form(tags=["ok", "Not A Tag"]),
            "too_many_tags": form(tags=[f"t{n}" for n in range(9)]),
            "invalid_mode": form(mode="gift"),
            "invalid_listing_kind": form(kind="anything"),
            "price_required": form(price=""),
            "invalid_price": form(price="abc"),
            "invalid_availability": form(availability="never"),
            "description_too_long": form(description="x" * 401),
            "pickup_too_long": form(pickup="x" * 121),
            "service_details_too_long": form(
                kind="services", service_details="x" * 241
            ),
            "unknown_city": form(city="atlantis"),
            "invalid_location": form(lng="10"),
        }
        for code, data in cases.items():
            with self.subTest(code):
                response = self.post(data)
                self.assertEqual(response.status_code, 400, response.content)
                self.assertEqual(response.json(), {"detail": code})
        self.assertEqual(Listing.objects.count(), 0)

    def test_unknown_well_formed_category_is_refused(self):
        response = self.post(form(category="unconfigured-category"))
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.json(), {"detail": "invalid_category"})

    def test_inactive_category_cannot_be_used_for_a_new_listing(self):
        ListingCategory.objects.filter(slug="food").update(is_active=False)
        response = self.post(form(category="food"))
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.json(), {"detail": "invalid_category"})

    def test_a_bad_photo_publishes_nothing(self):
        bad = SimpleUploadedFile("x.svg", b"<svg/>", "image/svg+xml")
        response = self.post(photos=[photo(), bad])
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.json(), {"detail": "unsupported_type"})
        self.assertEqual(Listing.objects.count(), 0)
        self.assertEqual(ListingImage.objects.count(), 0)

    def test_too_many_photos(self):
        response = self.post(photos=[photo() for _ in range(images.MAX_IMAGES + 1)])
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.json(), {"detail": "too_many_images"})


class ReadListingTests(TestCase):
    def setUp(self):
        self.ana = User.objects.create_user("ana", "ana@example.test", "x")
        self.listing = Listing.objects.create(
            owner=self.ana,
            title="Bread",
            category="food",
            mode="pesos",
            price="10",
            availability="now",
            city="",
        )
        processed = images.process(photo().read())
        self.image = ListingImage.objects.create(
            listing=self.listing,
            position=0,
            data=processed.data,
            content_type=processed.content_type,
            width=processed.width,
            height=processed.height,
            sha256=processed.sha256,
        )
        self.client = Client()

    def test_owner_can_pause_and_reactivate_without_changing_moderation_state(self):
        url = f"/api/listings/{self.listing.pk}/availability"
        self.assertEqual(
            self.client.patch(
                url, data='{"paused":true}', content_type="application/json"
            ).status_code,
            401,
        )
        other = User.objects.create_user("other", "other@example.test")
        force_sign_in(self.client, other)
        self.assertEqual(
            self.client.patch(
                url, data='{"paused":true}', content_type="application/json"
            ).status_code,
            404,
        )

        force_sign_in(self.client, self.ana)
        paused = self.client.patch(
            url, data='{"paused":true}', content_type="application/json"
        )
        self.assertEqual(paused.status_code, 200, paused.content)
        self.assertTrue(paused.json()["owner_paused"])
        self.assertTrue(paused.json()["is_published"])
        self.assertEqual(
            self.client.get("/api/market/my-listings").json()[0]["id"], self.listing.pk
        )
        self.assertEqual(
            self.client.get(f"/api/listings/{self.listing.pk}").status_code, 404
        )
        self.assertEqual(self.client.get("/api/market/listings").json()["total"], 0)

        Listing.objects.filter(pk=self.listing.pk).update(is_published=False)
        resumed = self.client.patch(
            url, data='{"paused":false}', content_type="application/json"
        )
        self.assertEqual(resumed.status_code, 200)
        self.assertFalse(resumed.json()["owner_paused"])
        self.assertFalse(resumed.json()["is_published"])
        self.assertEqual(
            self.client.get(f"/api/listings/{self.listing.pk}").status_code, 404
        )

    def test_old_editor_preserves_saved_categories_and_new_editor_can_replace_them(
        self,
    ):
        ListingCategoryAssignment.objects.create(
            listing=self.listing, category=ListingCategory.objects.get(slug="pets")
        )
        force_sign_in(self.client, self.ana)

        legacy = self.client.post(
            f"/api/listings/{self.listing.pk}/edit",
            form(title="Kept categories", photo_order="[]"),
        )
        self.assertEqual(legacy.status_code, 200, legacy.content)
        self.assertEqual(set(legacy.json()["categories"]), {"food", "pets"})

        modern = self.client.post(
            f"/api/listings/{self.listing.pk}/edit",
            form(
                title="Changed categories",
                categories=["food", "garden"],
                photo_order="[]",
            ),
        )
        self.assertEqual(modern.status_code, 200, modern.content)
        self.assertEqual(set(modern.json()["categories"]), {"food", "garden"})

    def test_text_search_finds_a_secondary_category_by_its_configured_name(self):
        ListingCategoryAssignment.objects.create(
            listing=self.listing, category=ListingCategory.objects.get(slug="pets")
        )

        response = self.client.get("/api/market/listings?query=mascotas")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            [item["id"] for item in response.json()["items"]], [self.listing.pk]
        )

    def test_only_the_owner_can_set_or_remove_the_public_pin(self):
        url = f"/api/listings/{self.listing.pk}/location"
        point = {"city": "", "lng": -57.55, "lat": -38.0}

        def patch(fields, **headers):
            return self.client.patch(
                url, fields, content_type="application/json", **headers
            )

        self.client = Client(enforce_csrf_checks=True)
        self.client.get("/api/auth/csrf")

        def csrf():
            return {"HTTP_X_CSRFTOKEN": self.client.cookies["csrftoken"].value}

        self.assertEqual(patch(point, **csrf()).status_code, 401)
        other = User.objects.create_user("other", "other@example.test")
        force_sign_in(self.client, other)
        self.client.get("/api/auth/csrf")
        self.assertEqual(patch(point, **csrf()).status_code, 404)
        force_sign_in(self.client, self.ana)
        self.client.get("/api/auth/csrf")
        self.assertEqual(patch(point).status_code, 403)
        self.assertEqual(patch({**point, "lat": None}, **csrf()).status_code, 400)
        self.assertEqual(patch(point, **csrf()).status_code, 200)

        result = Client().get(f"/api/listings/{self.listing.pk}").json()
        center = approximate_location(-57.55, -38.0)
        self.assertNotEqual(center, (-57.55, -38.0))
        self.assertEqual((result["lng"], result["lat"]), center)
        self.assertEqual(result["location_radius_m"], ZONE_RADIUS_METERS)

        response = self.client.get(f"/api/listings/{self.listing.pk}/edit")
        self.assertEqual(response.headers["Cache-Control"], "private, no-store")
        self.assertEqual(
            (response.json()["lng"], response.json()["lat"]), (-57.55, -38.0)
        )
        self.assertIsNone(response.json()["location_radius_m"])
        removed = patch({"city": "", "lng": None, "lat": None}, **csrf())
        self.assertEqual(removed.status_code, 200)
        self.assertIsNone(removed.json()["lng"])

    def test_nearby_listings_share_one_public_area_across_endpoints(self):
        lng, lat = approximate_location(-57.55, -38)
        Listing.objects.filter(pk=self.listing.pk).update(lng=lng + 0.0003, lat=lat)
        Listing.objects.create(
            owner=self.ana, title="Other nearby", lng=lng - 0.0003, lat=lat
        )
        force_sign_in(self.client, self.ana)
        self.client.put(f"/api/market/favorites/{self.listing.pk}")
        routes = [
            self.client.get("/api/listings").json(),
            self.client.get(f"/api/market/sellers/{self.ana.pk}").json()["listings"],
            self.client.get("/api/market/favorites").json(),
        ]
        self.assertEqual([len(rows) for rows in routes], [2, 2, 1])
        for row in (row for rows in routes for row in rows):
            self.assertEqual(
                (row["lng"], row["lat"], row["location_radius_m"]), (lng, lat, 225)
            )

    def test_owner_can_list_and_edit_even_hidden_listings_with_photos(self):
        Listing.objects.filter(pk=self.listing.pk).update(is_published=False)
        other = User.objects.create_user("other", "other@example.test")
        Listing.objects.create(owner=other, title="Other")
        url = f"/api/listings/{self.listing.pk}/edit"
        body = form(
            title="Changed",
            tags=["fresh", "bread"],
            photo_order=f"[-1,{self.image.pk}]",
        )
        self.assertEqual(self.client.get("/api/market/my-listings").status_code, 401)
        force_sign_in(self.client, other)
        self.assertEqual(self.client.get(url).status_code, 404)
        self.assertEqual(self.client.post(url, body).status_code, 404)

        force_sign_in(self.client, self.ana)
        result = self.client.get("/api/market/my-listings").json()
        self.assertEqual([row["id"] for row in result], [self.listing.pk])
        self.assertFalse(result[0]["is_published"])
        old_image = result[0]["images"][0]["url"]
        self.assertEqual(Client().get(old_image).status_code, 401)
        self.assertEqual(
            self.client.get(old_image).headers["Cache-Control"], "private, no-store"
        )

        saved = self.client.post(url, {**body, "photos": photo(color="blue")})
        self.assertEqual(saved.status_code, 200, saved.content)
        record = saved.json()
        self.assertEqual(record["title"], "Changed")
        self.assertEqual(record["tags"], ["fresh", "bread"])
        self.assertEqual(
            set(
                ListingTag.objects.filter(listing=self.listing).values_list(
                    "tag", flat=True
                )
            ),
            {"fresh", "bread"},
        )
        self.assertFalse(record["is_published"])
        self.assertEqual(len(record["images"]), 2)
        self.assertEqual(record["images"][1]["id"], self.image.pk)
        self.assertEqual(
            Client().get(f"/api/listings/{self.listing.pk}").status_code, 404
        )

    def test_owner_can_edit_legacy_listing_after_its_category_is_deactivated(self):
        ListingCategory.objects.filter(slug="food").update(is_active=False)
        force_sign_in(self.client, self.ana)
        response = self.client.post(
            f"/api/listings/{self.listing.pk}/edit",
            form(title="Updated bread", photo_order=f"[{self.image.pk}]"),
        )
        self.assertEqual(response.status_code, 200, response.content)
        self.assertEqual(response.json()["category"], "food")

    def test_invalid_saved_photo_does_not_change_listing(self):
        force_sign_in(self.client, self.ana)
        url = f"/api/listings/{self.listing.pk}/edit"
        bad = self.client.post(url, form(title="Changed", photo_order="[999999]"))
        self.assertEqual(bad.status_code, 400)
        self.listing.refresh_from_db()
        self.assertEqual(self.listing.title, "Bread")
        self.assertEqual(
            list(self.listing.images.values_list("id", flat=True)), [self.image.pk]
        )

    def test_the_feed_is_public_and_newest_first(self):
        newer = Listing.objects.create(
            owner=self.ana,
            title="Newer",
            category="food",
            mode="pesos",
            price="1",
            availability="now",
        )
        response = self.client.get("/api/listings")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            [row["id"] for row in response.json()], [newer.pk, self.listing.pk]
        )

    def test_filters_by_category(self):
        Listing.objects.create(
            owner=self.ana,
            title="Chair",
            category="goods",
            mode="trueque",
            availability="now",
        )
        response = self.client.get("/api/listings?category=goods")
        self.assertEqual([row["title"] for row in response.json()], ["Chair"])

    def test_category_filters_include_secondary_assignments(self):
        ListingCategoryAssignment.objects.create(
            listing=self.listing, category=ListingCategory.objects.get(slug="pets")
        )
        Listing.objects.filter(pk=self.listing.pk).update(
            city="example", lng=-57.55, lat=-38.0
        )

        legacy_feed = self.client.get("/api/listings?category=pets")
        search = self.client.get("/api/market/listings?category=pets")
        density = self.client.get(
            "/api/market/listing-density?city=example&category=pets"
        )

        self.assertEqual([row["id"] for row in legacy_feed.json()], [self.listing.pk])
        self.assertEqual(search.json()["total"], 1)
        self.assertEqual(
            [row["id"] for row in search.json()["items"]], [self.listing.pk]
        )
        self.assertEqual(len(density.json()["items"]), 1)
        self.assertEqual(density.json()["items"][0]["count"], 1)

    def test_search_filters_text_and_returns_stable_page_metadata(self):
        newer = Listing.objects.create(
            owner=self.ana,
            title="Bread basket",
            category="goods",
            tags=["bread", "handmade"],
            mode="trueque",
            availability="now",
            city="example",
        )
        older = Listing.objects.create(
            owner=self.ana,
            title="Sourdough starter",
            category="food",
            description="Bread for the week",
            mode="both",
            price="12",
            availability="today",
            city="example",
        )

        first = self.client.get(
            "/api/market/listings?city=example&query=bread&limit=1&offset=0"
        ).json()
        second = self.client.get(
            "/api/market/listings?city=example&query=bread&limit=1&offset=1"
        ).json()

        self.assertEqual(first["total"], 2)
        self.assertEqual(first["offset"], 0)
        self.assertEqual(first["next_offset"], 1)
        self.assertEqual([item["id"] for item in first["items"]], [older.pk])
        self.assertEqual(second["next_offset"], None)
        self.assertEqual([item["id"] for item in second["items"]], [newer.pk])

        refined = self.client.get(
            "/api/market/listings?city=example&query=bread%20handmade"
        ).json()
        self.assertEqual([item["id"] for item in refined["items"]], [newer.pk])

    def test_mode_filters_include_listings_that_accept_both_modes(self):
        barter = Listing.objects.create(
            owner=self.ana,
            title="Barter only",
            category="goods",
            mode="trueque",
            availability="now",
        )
        both = Listing.objects.create(
            owner=self.ana,
            title="Cash or barter",
            category="goods",
            mode="both",
            price="10",
            availability="now",
        )
        cash = Listing.objects.create(
            owner=self.ana,
            title="Cash only",
            category="goods",
            mode="pesos",
            price="10",
            availability="now",
        )

        barter_results = self.client.get("/api/market/listings?mode=trueque").json()[
            "items"
        ]
        cash_results = self.client.get("/api/market/listings?mode=pesos").json()[
            "items"
        ]

        self.assertEqual({item["id"] for item in barter_results}, {barter.pk, both.pk})
        self.assertEqual(
            {item["id"] for item in cash_results},
            {self.listing.pk, cash.pk, both.pk},
        )

    def test_search_filters_and_returns_public_listing_kind(self):
        service = Listing.objects.create(
            owner=self.ana,
            title="Bicycle repair",
            category="services",
            kind=Listing.Kind.SERVICES,
            mode=Listing.Mode.PESOS,
            price="2500",
            availability=Listing.Availability.NOW,
            city="example",
        )

        response = self.client.get("/api/market/listings?kind=services")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            [item["id"] for item in response.json()["items"]], [service.pk]
        )
        self.assertEqual(response.json()["items"][0]["kind"], "services")

    def test_search_rejects_unknown_listing_kind(self):
        response = self.client.get("/api/market/listings?kind=anything")

        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.json()["detail"], "invalid_listing_kind")

    def test_radius_search_pages_nearest_public_areas(self):
        near = Listing.objects.create(
            owner=self.ana,
            title="Near one",
            category="food",
            mode="pesos",
            price="1",
            availability="now",
            city="example",
            lng=-57.55,
            lat=-38.0,
        )
        also_near = Listing.objects.create(
            owner=self.ana,
            title="Near two",
            category="food",
            mode="pesos",
            price="1",
            availability="now",
            city="example",
            lng=-57.55,
            lat=-38.0,
        )
        far = Listing.objects.create(
            owner=self.ana,
            title="Outside radius",
            category="food",
            mode="pesos",
            price="1",
            availability="now",
            city="example",
            lng=-57.55,
            lat=-38.03,
        )
        base = "/api/market/listings?city=example&lat=-38&lng=-57.55&radius_km=1&sort=nearest&limit=1"

        first = self.client.get(base).json()
        second = self.client.get(base + "&offset=1").json()

        self.assertEqual(first["total"], 2)
        self.assertEqual(first["items"][0]["id"], near.pk)
        self.assertEqual(second["items"][0]["id"], also_near.pk)
        self.assertEqual(second["next_offset"], None)
        self.assertNotIn(
            far.pk, [item["id"] for item in first["items"] + second["items"]]
        )
        self.assertEqual(
            (first["items"][0]["lng"], first["items"][0]["lat"]),
            approximate_location(near.lng, near.lat),
        )

    def test_radius_search_wraps_longitude_across_antimeridian(self):
        across_dateline = Listing.objects.create(
            owner=self.ana,
            title="Across the dateline",
            category="food",
            mode="pesos",
            price="1",
            availability="now",
            city="dateline",
            lng=179.9999,
            lat=0,
        )
        outside = Listing.objects.create(
            owner=self.ana,
            title="Far from dateline query",
            category="food",
            mode="pesos",
            price="1",
            availability="now",
            city="dateline",
            lng=179.95,
            lat=0,
        )

        response = self.client.get(
            "/api/market/listings?city=dateline&lat=0&lng=-179.9999"
            "&radius_km=0.5&sort=nearest"
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["total"], 1)
        self.assertEqual(
            [item["id"] for item in response.json()["items"]],
            [across_dateline.pk],
        )
        self.assertNotEqual(response.json()["items"][0]["id"], outside.pk)

    def test_search_rejects_incomplete_or_unbounded_filters(self):
        self.assertEqual(
            self.client.get("/api/market/listings?lat=-38").json(),
            {"detail": "invalid_search_location"},
        )
        self.assertEqual(
            self.client.get("/api/market/listings?lat=-38&lng=-57&radius_km=51").json(),
            {"detail": "invalid_search_radius"},
        )
        self.assertEqual(
            self.client.get("/api/market/listings?sort=nearest").json(),
            {"detail": "location_required_for_sort"},
        )

    def test_search_accepts_explorer_page_sizes_above_the_legacy_feed_cap(self):
        response = self.client.get("/api/market/listings?limit=100").json()
        self.assertEqual(response["limit"], 100)
        self.assertEqual(response["total"], 1)

    def test_density_aggregates_only_public_approximate_areas(self):
        first = Listing.objects.create(
            owner=self.ana,
            title="Garden tool one",
            category="garden",
            mode="pesos",
            price="1",
            availability="now",
            city="example",
            lng=-57.55,
            lat=-38.0,
        )
        Listing.objects.create(
            owner=self.ana,
            title="Garden tool two",
            category="garden",
            mode="pesos",
            price="1",
            availability="now",
            city="example",
            lng=-57.5501,
            lat=-38.0001,
        )
        Listing.objects.create(
            owner=self.ana,
            title="Hidden garden tool",
            category="garden",
            mode="pesos",
            price="1",
            availability="now",
            city="example",
            lng=-57.55,
            lat=-38.0,
            is_published=False,
        )

        response = self.client.get(
            "/api/market/listing-density?city=example&category=garden"
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.json()["items"],
            [
                {
                    "lng": approximate_location(first.lng, first.lat)[0],
                    "lat": approximate_location(first.lng, first.lat)[1],
                    "count": 2,
                }
            ],
        )

    def test_the_feed_does_not_load_photo_bytes(self):
        with self.assertNumQueries(3):
            self.client.get("/api/listings")

    def test_unpublished_listings_are_hidden(self):
        Listing.objects.update(is_published=False)
        self.assertEqual(self.client.get("/api/listings").json(), [])
        self.assertEqual(
            self.client.get(f"/api/listings/{self.listing.pk}").status_code, 404
        )
        self.assertEqual(self.client.get(self.image_path()).status_code, 404)

    def image_path(self):
        return f"/api/listings/{self.listing.pk}/images/{self.image.pk}"

    def test_a_photo_is_served_as_an_inert_cacheable_jpeg(self):
        url = self.client.get(f"/api/listings/{self.listing.pk}").json()["images"][0][
            "url"
        ]
        response = self.client.get(url)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response["Content-Type"], "image/jpeg")
        self.assertEqual(response["X-Content-Type-Options"], "nosniff")
        self.assertIn("sandbox", response["Content-Security-Policy"])
        self.assertIn("immutable", response["Cache-Control"])
        self.assertNotIn(
            "immutable", self.client.get(self.image_path())["Cache-Control"]
        )

    def test_a_photo_under_the_wrong_listing_is_not_found(self):
        other = Listing.objects.create(
            owner=self.ana,
            title="Other",
            category="food",
            mode="trueque",
            availability="now",
        )
        response = self.client.get(f"/api/listings/{other.pk}/images/{self.image.pk}")
        self.assertEqual(response.status_code, 404)


@tag("performance")
@skipUnless(
    os.environ.get("LIMEN_RUN_PERFORMANCE_TESTS") == "1",
    "Set LIMEN_RUN_PERFORMANCE_TESTS=1 to run isolated performance benchmarks.",
)
class ListingSearchScaleTests(TestCase):
    """Reproducible listing-search load checks on the configured test database.

    TestCase rolls back all fixture writes, so running this test never changes
    the development, staging or production database. Run with
    `LIMEN_RUN_PERFORMANCE_TESTS=1 python manage.py test --tag=performance`.
    """

    def test_nearest_search_over_three_thousand_listings(self):
        owner = User.objects.create_user("search-scale", "scale@example.test")
        listings = [
            Listing(
                owner=owner,
                title=f"Nearby listing {row * 60 + column}",
                category="goods",
                kind=Listing.Kind.GOODS,
                mode=Listing.Mode.PESOS,
                price="100",
                availability=Listing.Availability.NOW,
                city="example",
                lng=-57.55 + column * 0.0004,
                lat=-38 + row * 0.0004,
            )
            for row in range(50)
            for column in range(60)
        ]
        Listing.objects.bulk_create(listings, batch_size=500)
        Listing.objects.bulk_create(
            [
                Listing(
                    owner=owner,
                    title=f"Far listing {index}",
                    category="pets",
                    kind=Listing.Kind.GOODS,
                    mode=Listing.Mode.PESOS,
                    price="100",
                    availability=Listing.Availability.NOW,
                    city="example",
                    lng=-57.55,
                    lat=-37.0 + index * 0.000001,
                )
                for index in range(27_000)
            ],
            batch_size=1_000,
        )
        category_id = ListingCategory.objects.get(slug="pets").pk
        ListingCategoryAssignment.objects.bulk_create(
            ListingCategoryAssignment(listing_id=listing_id, category_id=category_id)
            for listing_id in Listing.objects.filter(owner=owner).values_list(
                "pk", flat=True
            )
        )

        url = (
            "/api/market/listings?city=example&category=pets&kind=goods&lat=-38&lng=-57.55"
            "&radius_km=5&sort=nearest&limit=24"
        )
        started = perf_counter()
        with CaptureQueriesContext(connection) as queries:
            response = self.client.get(url)
        elapsed_ms = (perf_counter() - started) * 1_000

        self.assertEqual(response.status_code, 200, response.content)
        page = response.json()
        self.assertEqual(page["total"], 3000)
        self.assertEqual(len(page["items"]), 24)
        self.assertEqual(page["next_offset"], 24)
        self.assertLessEqual(len(queries), 5, [query["sql"] for query in queries])
        category_started = perf_counter()
        with CaptureQueriesContext(connection) as category_queries:
            category_response = self.client.get(
                "/api/market/listings?city=example&category=goods&kind=goods&limit=24"
            )
        category_elapsed_ms = (perf_counter() - category_started) * 1_000
        self.assertEqual(category_response.status_code, 200, category_response.content)
        category_page = category_response.json()
        self.assertEqual(category_page["total"], 3_000)
        self.assertEqual(len(category_page["items"]), 24)
        self.assertLessEqual(
            len(category_queries), 5, [query["sql"] for query in category_queries]
        )
        text_started = perf_counter()
        with CaptureQueriesContext(connection) as text_queries:
            text_response = self.client.get(
                "/api/market/listings?city=example&category=pets&kind=goods"
                "&query=nearby&limit=24"
            )
        text_elapsed_ms = (perf_counter() - text_started) * 1_000
        self.assertEqual(text_response.status_code, 200, text_response.content)
        text_page = text_response.json()
        self.assertEqual(text_page["total"], 3_000)
        self.assertEqual(len(text_page["items"]), 24)
        self.assertLessEqual(
            len(text_queries), 5, [query["sql"] for query in text_queries]
        )
        density_started = perf_counter()
        with CaptureQueriesContext(connection) as density_queries:
            density_response = self.client.get(
                "/api/market/listing-density?city=example&category=pets"
            )
        density_elapsed_ms = (perf_counter() - density_started) * 1_000
        self.assertEqual(density_response.status_code, 200, density_response.content)
        density_cells = density_response.json()["items"]
        self.assertEqual(sum(cell["count"] for cell in density_cells), 30_000)
        self.assertGreater(len(density_cells), 0)
        self.assertLessEqual(
            len(density_queries), 2, [query["sql"] for query in density_queries]
        )
        if connection.vendor == "postgresql":
            category_candidate_query = filter_by_category(
                Listing.objects.filter(
                    is_published=True,
                    owner_paused=False,
                    city="example",
                    kind=Listing.Kind.GOODS,
                ),
                "goods",
            )
            candidate_query = (
                Listing.objects.filter(
                    is_published=True,
                    owner_paused=False,
                    city="example",
                    kind=Listing.Kind.GOODS,
                )
                .filter(Q(category="pets") | Q(categories__slug="pets"))
                .distinct()
            )
            candidates = _public_radius_candidates(
                candidate_query, lat=-38, lng=-57.55, radius_km=5
            )
            self.assertEqual(candidates.count(), 3_000)
            print(
                "PLAN listing_category_filter\n"
                + category_candidate_query.values_list("pk", flat=True).explain(
                    analyze=True, buffers=True
                )
            )
            print(
                "PLAN listing_geo_candidates\n"
                + candidates.values_list("pk", "lng", "lat").explain(
                    analyze=True, buffers=True
                )
            )
            text_queryset = apply_text_filter(candidate_query, "nearby")
            print(
                "PLAN listing_text_search\n"
                + text_queryset.values_list("pk", flat=True).explain(
                    analyze=True, buffers=True
                )
            )
        else:
            print("PLAN listing_geo_candidates unavailable on SQLite")
        print(
            "PERF listing_nearest_search"
            f" backend={connection.vendor} listings=30000 nearby=3000 page=24"
            f" sql_queries={len(queries)} elapsed_ms={elapsed_ms:.1f}"
        )
        print(
            "PERF listing_category_filter"
            f" backend={connection.vendor} listings=30000 matches=3000 page=24"
            f" sql_queries={len(category_queries)}"
            f" elapsed_ms={category_elapsed_ms:.1f}"
        )
        print(
            "PERF listing_text_search"
            f" backend={connection.vendor} listings=30000 matches=3000 page=24"
            f" sql_queries={len(text_queries)} elapsed_ms={text_elapsed_ms:.1f}"
        )
        print(
            "PERF listing_density"
            f" backend={connection.vendor} listings=30000"
            f" cells={len(density_cells)} sql_queries={len(density_queries)}"
            f" elapsed_ms={density_elapsed_ms:.1f}"
        )


@tag("performance")
@skipUnless(
    os.environ.get("LIMEN_RUN_PERFORMANCE_TESTS") == "1",
    "Set LIMEN_RUN_PERFORMANCE_TESTS=1 to run isolated performance benchmarks.",
)
class OpportunityMatchingScaleTests(TestCase):
    """Measure notification fan-out over a city/category listing cohort."""

    def test_need_matching_over_three_thousand_listings(self):
        requester = User.objects.create_user(
            "need-scale-requester", "need-scale@example.test"
        )
        supplier = User.objects.create_user(
            "need-scale-supplier", "supplier-scale@example.test"
        )
        OpportunityPreference.objects.create(
            user=supplier, receive_listing_matches=True
        )
        need = MarketNeed.objects.create(
            owner=requester,
            title="Flour needed",
            kind=MarketNeed.Kind.GOODS,
            category="food",
            tags=["flour"],
            city="example",
            lng=-57.55,
            lat=-38.0,
            radius_km=5,
            expires_at=timezone.now() + timedelta(days=3),
        )
        Listing.objects.bulk_create(
            [
                Listing(
                    owner=supplier,
                    title=f"Flour offer {index}",
                    kind=Listing.Kind.GOODS,
                    category="food",
                    tags=["flour"] if index % 20 == 0 else ["rice"],
                    mode=Listing.Mode.PESOS,
                    price="100",
                    availability=Listing.Availability.NOW,
                    city="example",
                    lng=-57.55 + (index % 50) * 0.00001,
                    lat=-38.0 + (index // 50) * 0.00001,
                )
                for index in range(3000)
            ],
            batch_size=500,
        )
        ListingTag.objects.bulk_create(
            ListingTag(listing_id=listing.pk, tag=tag)
            for listing in Listing.objects.filter(owner=supplier).only("pk", "tags")
            for tag in listing.tags
        )

        candidate_count = matching._listing_candidates_for_need(need).count()
        self.assertEqual(candidate_count, 150)
        started = perf_counter()
        with CaptureQueriesContext(connection) as queries:
            notified = matching.notify_need(need)
        elapsed_ms = (perf_counter() - started) * 1_000

        self.assertEqual(notified, 1)  # one notice per member, not per listing
        self.assertEqual(
            OpportunityNotice.objects.filter(need=need, recipient=supplier).count(), 1
        )
        self.assertLessEqual(len(queries), 9, [query["sql"] for query in queries])
        self.assertTrue(
            any("listings_listingtag" in query["sql"].lower() for query in queries),
            [query["sql"] for query in queries],
        )
        print(
            "PERF need_matching"
            f" backend={connection.vendor} catalogue=3000 candidates={candidate_count}"
            " recipients=1"
            f" sql_queries={len(queries)} elapsed_ms={elapsed_ms:.1f}"
        )

    def test_need_matching_uses_capacity_tag_index_at_community_scale(self):
        requester = User.objects.create_user(
            "capacity-scale-requester", "capacity-need@example.test"
        )
        need = MarketNeed.objects.create(
            owner=requester,
            title="Flour needed",
            kind=MarketNeed.Kind.GOODS,
            category="food",
            tags=["flour"],
            city="example",
            expires_at=timezone.now() + timedelta(days=3),
        )
        members = User.objects.bulk_create(
            [
                User(
                    username=f"capacity-member-{member}",
                    email=f"capacity-member-{member}@example.test",
                    password="!",
                )
                for member in range(150)
            ],
            batch_size=500,
        )
        capacities = [
            MemberCapacity(
                owner=member,
                title=f"Capacity {index}",
                kind=MemberCapacity.Kind.GOODS,
                category="food",
                tags=["flour"] if index == 0 else ["rice"],
                city="example",
            )
            for member in members
            for index in range(20)
        ]
        MemberCapacity.objects.bulk_create(capacities, batch_size=500)
        MemberCapacityTag.objects.bulk_create(
            MemberCapacityTag(capacity=capacity, tag=capacity.tags[0])
            for capacity in capacities
        )

        candidate_count = matching._capacity_candidates_for_need(need).count()
        self.assertEqual(candidate_count, 150)
        started = perf_counter()
        with CaptureQueriesContext(connection) as queries:
            created = matching.notify_need(need)
        elapsed_ms = (perf_counter() - started) * 1_000

        self.assertEqual(created, 150)
        self.assertEqual(
            OpportunityNotice.objects.filter(need=need)
            .values("recipient_id")
            .distinct()
            .count(),
            150,
        )
        self.assertLessEqual(len(queries), 8, f"observed {len(queries)} queries")
        self.assertTrue(
            any(
                "listings_membercapacitytag" in query["sql"].lower()
                for query in queries
            )
        )
        print(
            "PERF need_capacity_matching"
            f" backend={connection.vendor} capacities=3000 candidates={candidate_count}"
            f" recipients=150 sql_queries={len(queries)} elapsed_ms={elapsed_ms:.1f}"
        )

    def test_offer_fanout_over_three_thousand_needs_uses_bounded_batches(self):
        requester = User.objects.create_user(
            "offer-scale-requester", "offer-need@example.test"
        )
        supplier = User.objects.create_user(
            "offer-scale-supplier", "offer-supplier@example.test"
        )
        listing = Listing.objects.create(
            owner=supplier,
            title="Flour offer",
            category="food",
            tags=["flour"],
            mode=Listing.Mode.PESOS,
            price="100",
            availability=Listing.Availability.NOW,
            city="example",
        )
        MarketNeed.objects.bulk_create(
            [
                MarketNeed(
                    owner=requester,
                    title=f"Flour need {index}",
                    kind=MarketNeed.Kind.GOODS,
                    category="food",
                    tags=["flour"],
                    city="example",
                    expires_at=timezone.now() + timedelta(days=3),
                )
                for index in range(3000)
            ],
            batch_size=500,
        )
        MarketNeedTag.objects.bulk_create(
            MarketNeedTag(need_id=need_id, tag="flour")
            for need_id in MarketNeed.objects.filter(owner=requester).values_list(
                "pk", flat=True
            )
        )

        started = perf_counter()
        with CaptureQueriesContext(connection) as queries:
            created = matching.notify_listing(listing)
        elapsed_ms = (perf_counter() - started) * 1_000

        self.assertEqual(created, 3000)
        self.assertEqual(
            OpportunityNotice.objects.filter(listing__isnull=True).count(), 3000
        )
        self.assertLessEqual(len(queries), 50, f"observed {len(queries)} queries")
        self.assertEqual(matching.notify_listing(listing), 0)
        print(
            "PERF offer_to_needs"
            f" backend={connection.vendor} needs=3000 notifications=3000"
            f" sql_queries={len(queries)} elapsed_ms={elapsed_ms:.1f}"
        )

    def test_offer_interests_use_tag_index_at_community_scale(self):
        supplier = User.objects.create_user(
            "interest-scale-supplier", "interest-supplier@example.test"
        )
        listing = Listing.objects.create(
            owner=supplier,
            title="Flour offer",
            category="food",
            tags=["flour"],
            mode=Listing.Mode.PESOS,
            price="100",
            availability=Listing.Availability.NOW,
            city="example",
        )
        members = User.objects.bulk_create(
            [
                User(
                    username=f"interest-member-{member}",
                    email=f"interest-member-{member}@example.test",
                    password="!",
                )
                for member in range(150)
            ],
            batch_size=500,
        )
        OpportunityPreference.objects.bulk_create(
            [
                OpportunityPreference(user=member, receive_offers=True)
                for member in members
            ],
            batch_size=500,
        )
        interests = [
            MarketInterest(
                owner=member,
                kind=MarketInterest.Kind.GOODS,
                category="food",
                tags=["flour"] if index == 0 else ["rice"],
                city="example",
            )
            for member in members
            for index in range(20)
        ]
        MarketInterest.objects.bulk_create(interests, batch_size=500)
        MarketInterestTag.objects.bulk_create(
            MarketInterestTag(interest=interest, tag=interest.tags[0])
            for interest in interests
        )

        candidate_count = matching._interest_candidates(listing).count()
        self.assertEqual(candidate_count, 150)
        started = perf_counter()
        with CaptureQueriesContext(connection) as queries:
            created = matching.notify_listing_interests(listing)
        elapsed_ms = (perf_counter() - started) * 1_000

        self.assertEqual(created, 150)
        self.assertEqual(OpportunityNotice.objects.filter(listing=listing).count(), 150)
        # The owner-row lock serializes concurrent interest opt-outs with
        # fan-out; keep the extra query bounded independently of member count.
        self.assertLessEqual(len(queries), 8, f"observed {len(queries)} queries")
        self.assertTrue(
            any(
                "listings_marketinteresttag" in query["sql"].lower()
                for query in queries
            )
        )
        self.assertEqual(matching.notify_listing_interests(listing), 0)
        print(
            "PERF offer_interest_matching"
            f" backend={connection.vendor} interests=3000 candidates={candidate_count}"
            f" recipients=150 sql_queries={len(queries)} elapsed_ms={elapsed_ms:.1f}"
        )

    def test_community_offer_fanout_over_three_thousand_saved_origins(self):
        owner = User.objects.create_user(
            "community-scale-owner", "community-scale-owner@example.test"
        )
        members = User.objects.bulk_create(
            [
                User(
                    username=f"community-scale-member-{index}",
                    email=f"community-scale-member-{index}@example.test",
                    password="!",
                )
                for index in range(3000)
            ],
            batch_size=500,
        )
        OpportunityPreference.objects.bulk_create(
            [
                OpportunityPreference(
                    user=member,
                    receive_community_offers=True,
                    community_offer_radius_km=5,
                )
                for member in members
            ],
            batch_size=500,
        )
        MapSearchOrigin.objects.bulk_create(
            [
                MapSearchOrigin(
                    user=member,
                    city="example",
                    lng=-57.55 + (index % 50) * 0.0001,
                    lat=-38.0 + (index // 50) * 0.0001,
                )
                for index, member in enumerate(members)
            ],
            batch_size=500,
        )
        listing = Listing.objects.create(
            owner=owner,
            title="Community-scale offer",
            category="goods",
            kind=Listing.Kind.GOODS,
            mode=Listing.Mode.PESOS,
            price="100",
            availability=Listing.Availability.NOW,
            city="example",
            lng=-57.55,
            lat=-38.0,
        )

        candidates = matching._community_offer_candidates(listing)
        self.assertEqual(candidates.count(), 3000)
        started = perf_counter()
        with CaptureQueriesContext(connection) as queries:
            created = matching.notify_listing_community(listing)
        elapsed_ms = (perf_counter() - started) * 1_000

        self.assertEqual(created, 3000)
        self.assertEqual(
            OpportunityNotice.objects.filter(
                listing=listing,
                is_community_offer=True,
                is_interest_offer=False,
            ).count(),
            3000,
        )
        # SQLite splits large bulk inserts at its bind-parameter limit; this
        # bound catches per-recipient queries without hiding backend batching.
        self.assertLessEqual(len(queries), 40, f"observed {len(queries)} queries")
        if connection.vendor == "postgresql":
            print(
                "PLAN community_offer_candidates\n"
                + candidates.explain(analyze=True, buffers=True)
            )
        print(
            "PERF community_offer_fanout"
            f" backend={connection.vendor} saved_origins=3000"
            f" candidates=3000 notices={created}"
            f" sql_queries={len(queries)} elapsed_ms={elapsed_ms:.1f}"
        )

    def test_opportunity_inbox_lists_large_delivered_cohort(self):
        recipient = User.objects.create_user(
            "inbox-scale-recipient", "inbox-recipient@example.test"
        )
        need_owner = User.objects.create_user(
            "inbox-scale-need-owner", "inbox-need-owner@example.test"
        )
        listing_owner = User.objects.create_user(
            "inbox-scale-listing-owner", "inbox-listing-owner@example.test"
        )
        now = timezone.now()
        needs = MarketNeed.objects.bulk_create(
            [
                MarketNeed(
                    owner=need_owner,
                    title=f"Scale need {index}",
                    kind=MarketNeed.Kind.GOODS,
                    category="food",
                    city="",
                    expires_at=now + timedelta(days=3),
                )
                for index in range(1500)
            ],
            batch_size=500,
        )
        listings = Listing.objects.bulk_create(
            [
                Listing(
                    owner=listing_owner,
                    title=f"Scale offer {index}",
                    kind=Listing.Kind.GOODS,
                    category="food",
                    mode=Listing.Mode.PESOS,
                    price="100",
                    availability=Listing.Availability.NOW,
                    city="",
                )
                for index in range(1500)
            ],
            batch_size=500,
        )
        delivered_at = now - timedelta(minutes=1)
        OpportunityNotice.objects.bulk_create(
            [
                *(
                    OpportunityNotice(
                        recipient=recipient, need=need, delivered_at=delivered_at
                    )
                    for need in needs
                ),
                *(
                    OpportunityNotice(
                        recipient=recipient, listing=listing, delivered_at=delivered_at
                    )
                    for listing in listings
                ),
            ],
            batch_size=500,
        )

        client = Client()
        force_sign_in(client, recipient)

        def measure_pages(path):
            query_counts = []
            elapsed_ms = []
            sampled_ids = []
            for offset in (0, 700, 1400):
                with CaptureQueriesContext(connection) as queries:
                    started = perf_counter()
                    response = client.get(f"{path}?offset={offset}&limit=100")
                    elapsed_ms.append((perf_counter() - started) * 1_000)
                self.assertEqual(response.status_code, 200, response.content)
                page = response.json()
                self.assertEqual(len(page), 100)
                sampled_ids.extend(item["id"] for item in page)
                query_counts.append(len(queries))
            self.assertEqual(len(set(sampled_ids)), len(sampled_ids))
            self.assertLessEqual(max(query_counts), 20, query_counts)
            return query_counts, elapsed_ms

        need_queries, need_elapsed_ms = measure_pages("/api/market/opportunities")
        offer_queries, offer_elapsed_ms = measure_pages("/api/market/offers")

        self.assertEqual(
            OpportunityNotice.objects.filter(recipient=recipient).count(), 3000
        )
        print(
            "PERF opportunity_inbox"
            f" backend={connection.vendor} notices=3000"
            f" offsets=0,700,1400 page=100"
            f" need_queries={need_queries}"
            f" need_ms={[round(value, 1) for value in need_elapsed_ms]}"
            f" offer_queries={offer_queries}"
            f" offer_ms={[round(value, 1) for value in offer_elapsed_ms]}"
        )


@tag("performance")
@skipUnless(
    os.environ.get("LIMEN_RUN_PERFORMANCE_TESTS") == "1",
    "Set LIMEN_RUN_PERFORMANCE_TESTS=1 to run isolated performance benchmarks.",
)
class MessageInboxScaleTests(TestCase):
    """Measure paged contact aggregation over a large barter history."""

    def _measure_contact_page(self, contact_count):
        owner = User.objects.create_user(
            "message-scale-owner", "message-scale@example.test"
        )
        contacts = User.objects.bulk_create(
            [
                User(
                    username=f"message-scale-contact-{index}",
                    email=f"message-scale-contact-{index}@example.test",
                    first_name=f"Contact {index}",
                    password="!",
                )
                for index in range(contact_count)
            ],
            batch_size=500,
        )
        transactions = [
            BarterTransaction(
                requester=contact,
                listing_owner=owner,
                target_title=f"Scale target {contact.pk}-{version}",
            )
            for contact in contacts
            for version in range(2)
        ]
        BarterTransaction.objects.bulk_create(transactions, batch_size=500)
        messages = [
            BarterMessage(
                transaction=exchange,
                sender=exchange.requester,
                body="Propuesta de prueba",
            )
            for exchange in transactions
        ]
        BarterMessage.objects.bulk_create(messages, batch_size=500)
        events = [
            BarterEvent(
                transaction=exchange,
                actor=exchange.requester,
                actor_name=exchange.requester.get_full_name(),
                action=BarterEvent.Action.OFFER_CREATED,
                to_status=BarterTransaction.Status.PENDING,
            )
            for exchange in transactions
        ]
        BarterEvent.objects.bulk_create(events, batch_size=500)

        client = Client()
        force_sign_in(client, owner)
        started = perf_counter()
        with CaptureQueriesContext(connection) as queries:
            response = client.get(
                "/api/market/messages/conversation-list?limit=50&offset=0"
            )
        elapsed_ms = (perf_counter() - started) * 1_000

        self.assertEqual(response.status_code, 200, response.content)
        page = response.json()
        self.assertEqual(len(page["items"]), 50)
        self.assertTrue(page["has_more"])
        self.assertEqual(page["next_offset"], 50)
        self.assertTrue(all(row["unread_count"] == 4 for row in page["items"]))
        barter_group_query = next(
            query["sql"]
            for query in queries
            if "listings_bartertransaction" in query["sql"]
            and "GROUP BY" in query["sql"].upper()
        )
        self.assertIn("LIMIT 51", barter_group_query.upper())
        self.assertLessEqual(len(queries), 12, [query["sql"] for query in queries])
        if connection.vendor == "postgresql":
            with connection.cursor() as cursor:
                cursor.execute("EXPLAIN (ANALYZE, BUFFERS) " + barter_group_query)
                plan = "\n".join(row[0] for row in cursor.fetchall())
            print(f"PLAN message_contact_page transactions={len(transactions)}\n{plan}")
        print(
            "PERF message_contact_page"
            f" backend={connection.vendor} transactions={len(transactions)}"
            f" contacts={contact_count}"
            f" page=50 sql_queries={len(queries)} elapsed_ms={elapsed_ms:.1f}"
        )

    def test_contact_page_over_three_thousand_barter_transactions(self):
        self._measure_contact_page(contact_count=1500)

    def test_contact_page_over_thirty_thousand_barter_transactions(self):
        self._measure_contact_page(contact_count=15000)


@tag("performance")
@skipUnless(
    os.environ.get("LIMEN_RUN_PERFORMANCE_TESTS") == "1",
    "Set LIMEN_RUN_PERFORMANCE_TESTS=1 to run isolated performance benchmarks.",
)
class MemberTransactionHistoryScaleTests(TestCase):
    """Measure unified transaction history pages over mixed transaction types."""

    def _measure_history_page(self, rows_per_type):
        owner = User.objects.create_user(
            "history-scale-owner", "history-scale-owner@example.test"
        )
        counterpart = User.objects.create_user(
            "history-scale-member", "history-scale-member@example.test"
        )
        listing = Listing.objects.create(
            owner=owner,
            title="Synthetic history listing",
            category="goods",
            mode=Listing.Mode.PESOS,
            price="100",
            availability=Listing.Availability.NOW,
        )
        now = timezone.now()
        BarterTransaction.objects.bulk_create(
            [
                BarterTransaction(
                    requester=counterpart,
                    listing_owner=owner,
                    target_listing=listing,
                    target_title=f"Synthetic barter {index}",
                )
                for index in range(rows_per_type)
            ],
            batch_size=500,
        )
        ListingTransaction.objects.bulk_create(
            [
                ListingTransaction(
                    listing=listing,
                    listing_title=f"Synthetic sale {index}",
                    fulfillment_mode=Listing.FulfillmentMode.ONE_TIME,
                    seller=owner,
                    buyer=counterpart,
                    seller_confirmed_at=now,
                    status=ListingTransaction.Status.COMPLETED,
                )
                for index in range(rows_per_type)
            ],
            batch_size=500,
        )

        client = Client()
        force_sign_in(client, owner)
        total = rows_per_type * 2
        for offset in (0, total // 2):
            started = perf_counter()
            with CaptureQueriesContext(connection) as queries:
                response = client.get(
                    f"/api/market/my-transactions/page?offset={offset}&limit=100"
                )
            elapsed_ms = (perf_counter() - started) * 1_000

            self.assertEqual(response.status_code, 200, response.content)
            page = response.json()
            self.assertEqual(len(page["items"]), 100)
            self.assertEqual(page["offset"], offset)
            self.assertIsNotNone(page["next_offset"])
            self.assertLessEqual(len(queries), 5, [query["sql"] for query in queries])
            print(
                "PERF member_transaction_history"
                f" backend={connection.vendor} rows={total} offset={offset}"
                f" page=100 sql_queries={len(queries)} elapsed_ms={elapsed_ms:.1f}"
            )

    def test_first_and_middle_pages_over_three_thousand_transactions(self):
        self._measure_history_page(rows_per_type=1_500)

    def test_first_and_middle_pages_over_thirty_thousand_transactions(self):
        self._measure_history_page(rows_per_type=15_000)


class DeleteListingTests(TestCase):
    def setUp(self):
        self.ana = User.objects.create_user("ana", "ana@example.test", "x")
        self.ben = User.objects.create_user("ben", "ben@example.test", "x")
        self.root = User.objects.create_superuser("root", "root@example.test", "x")
        self.listing = Listing.objects.create(
            owner=self.ana,
            title="Bread",
            category="food",
            mode="trueque",
            availability="now",
        )

    def delete(self, user, token=True):
        client = Client(enforce_csrf_checks=True)
        if user is not None:
            force_sign_in(client, user)
        client.get("/api/auth/csrf")
        headers = (
            {"HTTP_X_CSRFTOKEN": client.cookies["csrftoken"].value} if token else {}
        )
        return client.delete(f"/api/listings/{self.listing.pk}", **headers)

    def test_anonymous_is_refused(self):
        self.assertEqual(self.delete(None).status_code, 401)

    def test_missing_csrf_token_is_refused(self):
        self.assertEqual(self.delete(self.ana, token=False).status_code, 403)
        self.assertTrue(Listing.objects.exists())

    def test_someone_else_cannot_delete_it_and_learns_nothing(self):
        self.assertEqual(self.delete(self.ben).status_code, 404)
        self.assertTrue(Listing.objects.exists())

    def test_the_owner_can(self):
        self.assertEqual(self.delete(self.ana).status_code, 204)
        self.assertFalse(Listing.objects.exists())

    def test_an_operator_can(self):
        self.assertEqual(self.delete(self.root).status_code, 204)


class MarketTests(TestCase):
    def setUp(self):
        self.seller = User.objects.create_user(
            "pedro", "pedro@example.test", first_name="Pedro"
        )
        self.buyer = User.objects.create_user(
            "maria", "maria@example.test", first_name="María"
        )
        self.other = User.objects.create_user("otro", "otro@example.test")
        self.listing = Listing.objects.create(owner=self.seller, title="Herramientas")
        self.url = f"/api/market/messages/{self.listing.pk}"

    def test_profile_only_shows_published_listings(self):
        Listing.objects.create(owner=self.seller, title="Privado", is_published=False)
        profile = self.client.get(f"/api/market/sellers/{self.seller.pk}")
        self.assertEqual(profile.status_code, 200)
        self.assertEqual(profile.json()["name"], "Pedro")
        self.assertEqual(
            [item["id"] for item in profile.json()["listings"]], [self.listing.pk]
        )
        self.assertEqual(
            self.client.get(f"/api/market/sellers/{self.buyer.pk}").status_code, 404
        )

    def test_public_seller_profile_hides_contact_and_exact_location(self):
        self.listing.lng = -57.54891
        self.listing.lat = -38.00121
        self.listing.save(update_fields=["lng", "lat"])

        response = self.client.get(f"/api/market/sellers/{self.seller.pk}")

        self.assertEqual(response.status_code, 200, response.content)
        profile = response.json()
        self.assertNotIn("email", profile)
        self.assertNotIn("username", profile)
        self.assertNotIn("phone", profile)
        public_listing = profile["listings"][0]
        self.assertEqual(
            (public_listing["lng"], public_listing["lat"]),
            approximate_location(self.listing.lng, self.listing.lat),
        )
        self.assertNotEqual(
            (public_listing["lng"], public_listing["lat"]),
            (self.listing.lng, self.listing.lat),
        )
        self.assertEqual(public_listing["location_radius_m"], ZONE_RADIUS_METERS)

    def test_seller_listing_pages_cover_all_public_listings(self):
        for number in range(55):
            Listing.objects.create(owner=self.seller, title=f"Producto {number:02d}")
        Listing.objects.create(owner=self.seller, title="Oculta", is_published=False)

        first = self.client.get(
            f"/api/market/sellers/{self.seller.pk}/listings?limit=24"
        )
        self.assertEqual(first.status_code, 200)
        self.assertEqual(first.json()["total"], 56)
        self.assertEqual(len(first.json()["items"]), 24)
        self.assertEqual(first.json()["next_offset"], 24)

        second = self.client.get(
            f"/api/market/sellers/{self.seller.pk}/listings?limit=24&offset=24"
        )
        third = self.client.get(
            f"/api/market/sellers/{self.seller.pk}/listings?limit=24&offset=48"
        )
        ids = [
            item["id"]
            for response in (first, second, third)
            for item in response.json()["items"]
        ]
        self.assertEqual(len(ids), 56)
        self.assertEqual(len(ids), len(set(ids)))
        self.assertIsNone(third.json()["next_offset"])
        self.assertTrue(
            all(
                item["title"] != "Oculta"
                for response in (first, second, third)
                for item in response.json()["items"]
            )
        )

    def test_seller_profile_can_skip_legacy_listing_preview(self):
        profile = self.client.get(
            f"/api/market/sellers/{self.seller.pk}?include_listings=false"
        )
        self.assertEqual(profile.status_code, 200)
        self.assertEqual(profile.json()["name"], "Pedro")
        self.assertEqual(profile.json()["listings"], [])

    def test_member_opportunity_collections_have_private_pages(self):
        needs = [
            MarketNeed.objects.create(
                owner=self.buyer,
                title=f"Need {index:03}",
                category="food",
                expires_at=timezone.now() + timedelta(days=1),
            )
            for index in range(101)
        ]
        capacities = [
            MemberCapacity.objects.create(
                owner=self.buyer,
                title=f"Capacity {index:03}",
                category="services",
            )
            for index in range(101)
        ]
        interests = [
            MarketInterest.objects.create(
                owner=self.buyer,
                category="home",
            )
            for _ in range(101)
        ]
        MarketNeed.objects.create(
            owner=self.other,
            title="Another member need",
            category="food",
            expires_at=timezone.now() + timedelta(days=1),
        )
        MemberCapacity.objects.create(
            owner=self.other, title="Another member capacity", category="services"
        )
        MarketInterest.objects.create(owner=self.other, category="home")

        paths = {
            "needs": "/api/market/needs/page",
            "capacities": "/api/market/capacities/page",
            "interests": "/api/market/interests/page",
        }
        for path in paths.values():
            self.assertEqual(Client().get(path).status_code, 401)

        force_sign_in(self.client, self.buyer)
        own_records = {
            "needs": needs,
            "capacities": capacities,
            "interests": interests,
        }
        for collection, path in paths.items():
            with self.subTest(collection=collection):
                legacy = self.client.get(path.removesuffix("/page"))
                self.assertEqual(legacy.status_code, 200)
                self.assertIsInstance(legacy.json(), list)
                self.assertEqual(len(legacy.json()), 100)

                page_responses = [
                    self.client.get(f"{path}?limit=50&offset={offset}")
                    for offset in (0, 50, 100)
                ]
                for response in page_responses:
                    self.assertEqual(response.status_code, 200, response.content)
                    self.assertEqual(response["Cache-Control"], "private, no-store")
                self.assertEqual(page_responses[0].json()["next_offset"], 50)
                self.assertEqual(page_responses[1].json()["next_offset"], 100)
                self.assertIsNone(page_responses[2].json()["next_offset"])

                returned_ids = [
                    item["id"]
                    for response in page_responses
                    for item in response.json()["items"]
                ]
                expected_ids = {record.pk for record in own_records[collection]}
                self.assertEqual(len(returned_ids), 101)
                self.assertEqual(set(returned_ids), expected_ids)
                self.assertEqual(len(set(returned_ids)), 101)

    def test_favorites_are_private_and_idempotent(self):
        path = f"/api/market/favorites/{self.listing.pk}"
        self.assertEqual(self.client.put(path).status_code, 401)
        anonymous_state = self.client.get(path)
        self.assertEqual(anonymous_state.status_code, 401)
        self.assertEqual(anonymous_state["Cache-Control"], "private, no-store")
        force_sign_in(self.client, self.buyer)
        for _ in range(2):
            self.assertEqual(self.client.put(path).json(), {"saved": True})
        state = self.client.get(path)
        favorites = self.client.get("/api/market/favorites")
        self.assertEqual(state["Cache-Control"], "private, no-store")
        self.assertEqual(favorites["Cache-Control"], "private, no-store")
        self.assertEqual(len(favorites.json()), 1)
        self.assertEqual(self.client.delete(path).json(), {"saved": False})
        self.assertEqual(self.client.get("/api/market/favorites").json(), [])

    def test_favorite_page_searches_sorts_and_paginates_without_the_legacy_cap(self):
        listings = Listing.objects.bulk_create(
            [
                Listing(
                    owner=self.seller,
                    title=f"Favorite item {index:03}",
                    category="goods",
                    mode=Listing.Mode.PESOS,
                    price=str(index + 1),
                    availability=Listing.Availability.TODAY,
                )
                for index in range(105)
            ]
        )
        Favorite.objects.bulk_create(
            [Favorite(user=self.buyer, listing=listing) for listing in listings]
        )
        hidden = Listing.objects.create(
            owner=self.seller,
            title="Hidden favorite",
            category="goods",
            mode=Listing.Mode.PESOS,
            price="1",
            availability=Listing.Availability.TODAY,
            is_published=False,
        )
        Favorite.objects.create(user=self.buyer, listing=hidden)
        other_favorite = Listing.objects.create(
            owner=self.seller,
            title="Another member's favorite",
            category="goods",
            mode=Listing.Mode.PESOS,
            price="1",
            availability=Listing.Availability.TODAY,
        )
        Favorite.objects.create(user=self.other, listing=other_favorite)

        self.assertEqual(Client().get("/api/market/favorites/page").status_code, 401)
        force_sign_in(self.client, self.buyer)
        first = self.client.get("/api/market/favorites/page?limit=100&sort=oldest")
        self.assertEqual(first.status_code, 200, first.content)
        self.assertEqual(first["Cache-Control"], "private, no-store")
        self.assertEqual(first.json()["total"], 105)
        self.assertEqual(len(first.json()["items"]), 100)
        self.assertEqual(first.json()["next_offset"], 100)

        second = self.client.get(
            "/api/market/favorites/page?limit=100&offset=100&sort=oldest"
        )
        self.assertEqual(second.status_code, 200, second.content)
        self.assertEqual(len(second.json()["items"]), 5)
        self.assertIsNone(second.json()["next_offset"])
        all_ids = [
            item["id"] for item in first.json()["items"] + second.json()["items"]
        ]
        self.assertEqual(len(set(all_ids)), 105)
        self.assertNotIn(hidden.pk, all_ids)
        self.assertNotIn(other_favorite.pk, all_ids)

        searched = self.client.get(
            "/api/market/favorites/page?query=item%20104&limit=10"
        )
        self.assertEqual(searched.status_code, 200, searched.content)
        self.assertEqual(searched.json()["total"], 1)
        self.assertEqual(searched.json()["items"][0]["title"], "Favorite item 104")

        expensive = self.client.get(
            "/api/market/favorites/page?sort=price_desc&limit=2"
        )
        self.assertEqual(
            [item["price"] for item in expensive.json()["items"]],
            ["105.00", "104.00"],
        )

        legacy = self.client.get("/api/market/favorites")
        self.assertEqual(legacy.status_code, 200, legacy.content)
        self.assertEqual(len(legacy.json()), 100)

    def test_only_participants_can_read_and_reply_to_messages(self):
        buyer = Client()
        force_sign_in(buyer, self.buyer)
        sent = buyer.post(
            self.url, {"body": "Hola, Pedro"}, content_type="application/json"
        )
        self.assertEqual(sent.status_code, 201, sent.content)
        message_id = sent.json()["id"]
        force_sign_in(self.client, self.other)
        self.assertEqual(self.client.get("/api/market/messages").json(), [])
        reply = {"body": "Hola", "reply_to": message_id}
        self.assertEqual(
            self.client.post(
                self.url, reply, content_type="application/json"
            ).status_code,
            404,
        )
        force_sign_in(self.client, self.seller)
        self.assertEqual(len(self.client.get("/api/market/messages").json()), 1)
        self.assertEqual(
            self.client.post(
                self.url, reply, content_type="application/json"
            ).status_code,
            201,
        )
        self.assertEqual(len(buyer.get("/api/market/messages").json()), 2)

    def test_inbox_groups_all_listing_messages_by_person_and_paginates_history(self):
        buyer = Client()
        force_sign_in(buyer, self.buyer)
        first = buyer.post(
            self.url,
            {"body": "Consulta por herramientas"},
            content_type="application/json",
        )
        second_listing = Listing.objects.create(owner=self.seller, title="Bicicleta")
        second = buyer.post(
            f"/api/market/messages/{second_listing.pk}",
            {"body": "Consulta por bicicleta"},
            content_type="application/json",
        )
        self.assertEqual(first.status_code, 201)
        self.assertEqual(second.status_code, 201)

        force_sign_in(self.client, self.seller)
        inbox = self.client.get("/api/market/messages/conversations")
        self.assertEqual(inbox.status_code, 200, inbox.content)
        self.assertEqual(len(inbox.json()), 1)
        row = inbox.json()[0]
        self.assertEqual(row["participant_id"], self.buyer.pk)
        self.assertEqual(row["participant"], "María")
        self.assertEqual(row["last_message"]["listing_title"], "Bicicleta")
        self.assertEqual(row["unread_count"], 2)

        path = f"/api/market/messages/conversations/{self.buyer.pk}"
        page = self.client.get(f"{path}?limit=1")
        self.assertEqual(page.status_code, 200, page.content)
        self.assertEqual(
            [item["listing_title"] for item in page.json()["items"]], ["Bicicleta"]
        )
        self.assertTrue(page.json()["has_more"])
        older = self.client.get(
            f"{path}?limit=1&before_id={page.json()['next_before_id']}"
        )
        self.assertEqual(
            [item["listing_title"] for item in older.json()["items"]],
            ["Herramientas"],
        )
        self.assertFalse(older.json()["has_more"])

    def test_inbox_contact_pages_cover_conversations_beyond_legacy_limit(self):
        contacts = [
            User(
                username=f"contact{index}",
                email=f"contact{index}@example.test",
                password="!",
            )
            for index in range(105)
        ]
        User.objects.bulk_create(contacts)
        contacts = list(User.objects.filter(username__startswith="contact"))
        ListingMessage.objects.bulk_create(
            [
                ListingMessage(
                    listing=None,
                    listing_title="",
                    sender=contact,
                    recipient=self.seller,
                    body=f"Mensaje {contact.pk}",
                )
                for contact in contacts
            ]
        )

        force_sign_in(self.client, self.seller)
        legacy = self.client.get("/api/market/messages/conversations")
        self.assertEqual(legacy.status_code, 200, legacy.content)
        self.assertEqual(len(legacy.json()), 100)

        pages = [
            self.client.get(
                f"/api/market/messages/conversation-list?limit=50&offset={offset}"
            )
            for offset in (0, 50, 100)
        ]
        self.assertTrue(all(page.status_code == 200 for page in pages))
        self.assertEqual([len(page.json()["items"]) for page in pages], [50, 50, 5])
        self.assertEqual(
            [page.json()["has_more"] for page in pages], [True, True, False]
        )
        self.assertEqual(
            [page.json()["next_offset"] for page in pages], [50, 100, None]
        )
        participant_ids = [
            row["participant_id"] for page in pages for row in page.json()["items"]
        ]
        self.assertEqual(len(set(participant_ids)), 105)
        self.assertEqual(set(participant_ids), {contact.pk for contact in contacts})

    def test_existing_contact_can_send_a_message_without_listing_context(self):
        buyer = Client()
        force_sign_in(buyer, self.buyer)
        initial = buyer.post(
            self.url,
            {"body": "¿Sigue disponible?"},
            content_type="application/json",
        )
        self.assertEqual(initial.status_code, 201)

        force_sign_in(self.client, self.seller)
        path = f"/api/market/messages/conversations/{self.buyer.pk}"
        sent = self.client.post(
            path,
            {"body": "Hola, ¿seguís vendiendo miel?"},
            content_type="application/json",
        )
        self.assertEqual(sent.status_code, 201, sent.content)
        self.assertIsNone(sent.json()["listing_id"])
        self.assertEqual(sent.json()["listing_title"], "")
        self.assertEqual(sent.json()["body"], "Hola, ¿seguís vendiendo miel?")

        history = buyer.get(f"/api/market/messages/conversations/{self.seller.pk}")
        self.assertEqual(history.status_code, 200)
        self.assertEqual(
            [item["listing_id"] for item in history.json()["items"]],
            [self.listing.pk, None],
        )

    def test_general_message_cannot_start_contact_or_bypass_a_block(self):
        force_sign_in(self.client, self.buyer)
        path = f"/api/market/messages/conversations/{self.other.pk}"
        payload = {"body": "Hola"}
        self.assertEqual(
            self.client.post(
                path, payload, content_type="application/json"
            ).status_code,
            404,
        )

        other_listing = Listing.objects.create(owner=self.other, title="Miel")
        started = self.client.post(
            f"/api/market/messages/{other_listing.pk}",
            payload,
            content_type="application/json",
        )
        self.assertEqual(started.status_code, 201)
        MemberBlock.objects.create(blocker=self.buyer, blocked=self.other)
        self.assertEqual(
            self.client.post(
                path, payload, content_type="application/json"
            ).status_code,
            404,
        )

    def test_conversation_history_is_private_and_empty_for_unknown_contact(self):
        force_sign_in(self.client, self.buyer)
        self.assertEqual(
            self.client.get("/api/market/messages/conversations").status_code, 200
        )
        self.assertEqual(
            self.client.get("/api/market/messages/conversations/999999").json(),
            {"items": [], "has_more": False, "next_before_id": None},
        )

    def test_unread_message_count_clears_only_after_recipient_reads_message(self):
        buyer = Client()
        force_sign_in(buyer, self.buyer)
        sent = buyer.post(
            self.url, {"body": "¿Sigue disponible?"}, content_type="application/json"
        )
        self.assertEqual(sent.status_code, 201, sent.content)
        message_id = sent.json()["id"]

        self.assertEqual(self.client.get("/api/market/unread-count").status_code, 401)
        force_sign_in(self.client, self.seller)
        count = self.client.get("/api/market/unread-count")
        self.assertEqual(count.json(), {"messages": 1})
        self.assertEqual(count.headers["Cache-Control"], "private, no-store")
        inbox_message = self.client.get("/api/market/messages").json()[0]
        self.assertIsNone(inbox_message["read_at"])
        self.assertEqual(
            self.client.get("/api/market/unread-count").json(), {"messages": 1}
        )

        force_sign_in(self.client, self.other)
        self.assertEqual(
            self.client.put(f"/api/market/messages/{message_id}/read").status_code,
            404,
        )
        force_sign_in(self.client, self.seller)
        self.assertEqual(
            self.client.put(f"/api/market/messages/{message_id}/read").json(),
            {"read": True},
        )
        self.assertEqual(
            self.client.get("/api/market/unread-count").json(), {"messages": 0}
        )
        buyer_count = buyer.get("/api/market/unread-count")
        self.assertEqual(buyer_count.json(), {"messages": 0})


class ListingCategoryTests(TestCase):
    def test_secondary_category_counts_and_tag_totals_include_the_listing(self):
        owner = User.objects.create_user("category-tags", "category-tags@example.test")
        listing = Listing.objects.create(
            owner=owner, title="Pet food", category="food", tags=["dogs"]
        )
        ListingCategoryAssignment.objects.create(
            listing=listing, category=ListingCategory.objects.get(slug="pets")
        )

        categories = {
            item["slug"]: item
            for item in self.client.get("/api/market/categories").json()
        }

        self.assertEqual(categories["pets"]["listing_count"], 1)
        self.assertEqual(categories["pets"]["tags"], ["dogs"])

    def test_public_taxonomy_has_real_published_counts(self):
        owner = User.objects.create_user("seller", "seller@example.test")
        Listing.objects.create(
            owner=owner, title="Visible", category="food", tags=["bread", "local"]
        )
        Listing.objects.create(
            owner=owner, title="Visible too", category="food", tags=["bread"]
        )
        Listing.objects.create(
            owner=owner,
            title="Hidden",
            category="food",
            tags=["secret"],
            is_published=False,
        )
        ListingCategory.objects.filter(slug="goods").update(is_active=False)

        response = self.client.get("/api/market/categories")
        self.assertEqual(response.status_code, 200)
        categories = {item["slug"]: item for item in response.json()}
        self.assertEqual(categories["food"]["listing_count"], 2)
        self.assertEqual(categories["food"]["tags"], ["bread", "local"])
        self.assertNotIn("goods", categories)

    def test_category_tags_are_aggregated_by_the_database(self):
        owner = User.objects.create_user("seller", "seller@example.test")
        listings = [
            Listing(
                owner=owner,
                title=f"Listing {i}",
                category="food",
                tags=["bread", f"tag-{i % 4}"],
            )
            for i in range(120)
        ]
        Listing.objects.bulk_create(listings)
        ListingTag.objects.bulk_create(
            ListingTag(listing_id=listing.pk, tag=tag)
            for listing in listings
            for tag in listing.tags
        )

        with CaptureQueriesContext(connection) as queries:
            response = self.client.get("/api/market/categories")

        self.assertEqual(response.status_code, 200)
        food = next(item for item in response.json() if item["slug"] == "food")
        self.assertEqual(food["listing_count"], 120)
        self.assertEqual(food["tags"], ["bread", "tag-0", "tag-1", "tag-2", "tag-3"])
        tag_queries = [
            query["sql"]
            for query in queries
            if "listings_listingtag" in query["sql"].lower()
        ]
        self.assertEqual(len(tag_queries), 2)
        self.assertIn("GROUP BY", tag_queries[0].upper())
        self.assertLessEqual(len(queries), 5)

    def test_tag_index_tracks_model_saves_and_ignores_duplicate_values(self):
        owner = User.objects.create_user("seller", "seller@example.test")
        listing = Listing.objects.create(
            owner=owner,
            title="Bread",
            category="food",
            tags=["bread", "bread", {"malformed": "value"}],
        )
        self.assertEqual(
            list(listing.tag_index.values_list("tag", flat=True)), ["bread"]
        )
        listing.tags = ["local"]
        listing.save(update_fields=["tags"])
        self.assertEqual(
            list(listing.tag_index.values_list("tag", flat=True)), ["local"]
        )

    def test_need_and_capacity_tag_projections_track_creates_and_edits(self):
        owner = User.objects.create_user("supply", "supply@example.test")
        need = MarketNeed.objects.create(
            owner=owner,
            title="Flour needed",
            category="food",
            tags=["flour", "flour", {"malformed": "value"}],
            expires_at=timezone.now() + timedelta(days=1),
        )
        self.assertEqual(list(need.tag_index.values_list("tag", flat=True)), ["flour"])
        need.tags = ["rice"]
        need.save(update_fields=["tags"])
        self.assertEqual(list(need.tag_index.values_list("tag", flat=True)), ["rice"])

        capacity = MemberCapacity.objects.create(
            owner=owner, title="Bakery", category="food", tags=["bread"]
        )
        self.assertEqual(
            list(capacity.tag_index.values_list("tag", flat=True)), ["bread"]
        )
        capacity.tags = ["flour"]
        capacity.save(update_fields=["tags"])
        self.assertEqual(
            list(capacity.tag_index.values_list("tag", flat=True)), ["flour"]
        )

    def test_superuser_can_update_taxonomy_and_deactivate_omitted_slugs(self):
        admin = User.objects.create_superuser(
            "admin", "admin@example.test", password="secret"
        )
        force_sign_in(self.client, admin)
        categories_response = self.client.get("/api/market/categories/admin")
        self.assertEqual(categories_response.status_code, 200)
        self.assertEqual(categories_response["Cache-Control"], "private, no-store")
        payload = {
            "categories": [
                {
                    "slug": "food",
                    "name_es": "Alimentos",
                    "name_en": "Food",
                    "icon": "🍎",
                    "position": 0,
                    "is_active": True,
                },
                {
                    "slug": "local-services",
                    "name_es": "Servicios locales",
                    "name_en": "Local services",
                    "icon": "🧰",
                    "position": 1,
                    "is_active": True,
                },
            ]
        }
        response = self.client.put(
            "/api/market/categories/admin",
            data=json.dumps(payload),
            content_type="application/json",
        )
        self.assertEqual(response.status_code, 200, response.content)
        categories = {item["slug"]: item for item in response.json()}
        self.assertTrue(categories["food"]["is_active"])
        self.assertFalse(categories["goods"]["is_active"])
        self.assertEqual(categories["local-services"]["name_es"], "Servicios locales")

    def test_members_cannot_manage_taxonomy_and_duplicate_slugs_are_rejected(self):
        member = User.objects.create_user("member", "member@example.test")
        force_sign_in(self.client, member)
        self.assertEqual(
            self.client.get("/api/market/categories/admin").status_code, 401
        )

        admin = User.objects.create_superuser(
            "admin", "admin@example.test", password="secret"
        )
        force_sign_in(self.client, admin)
        category = {
            "slug": "food",
            "name_es": "Comida",
            "name_en": "Food",
            "icon": "🍕",
            "position": 0,
            "is_active": True,
        }
        response = self.client.put(
            "/api/market/categories/admin",
            data=json.dumps({"categories": [category, category]}),
            content_type="application/json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.json(), {"detail": "duplicate_category"})
        response = self.client.put(
            "/api/market/categories/admin",
            data=json.dumps(
                {
                    "categories": [
                        {**category, "slug": "all"},
                    ]
                }
            ),
            content_type="application/json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.json(), {"detail": "reserved_category"})

    def test_taxonomy_must_keep_at_least_one_active_category(self):
        admin = User.objects.create_superuser(
            "admin", "admin@example.test", password="secret"
        )
        force_sign_in(self.client, admin)
        category = {
            "slug": "food",
            "name_es": "Comida",
            "name_en": "Food",
            "icon": "🍕",
            "position": 0,
            "is_active": False,
        }
        response = self.client.put(
            "/api/market/categories/admin",
            data=json.dumps({"categories": [category]}),
            content_type="application/json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.json(), {"detail": "active_category_required"})


class OpportunityMatchingTests(TestCase):
    def setUp(self):
        self.requester = User.objects.create_user("requester", "r@example.test")
        self.supplier = User.objects.create_user("supplier", "s@example.test")
        self.unrelated = User.objects.create_user("unrelated", "u@example.test")
        self.need = MarketNeed.objects.create(
            owner=self.requester,
            title="Harina para pan",
            kind=MarketNeed.Kind.GOODS,
            category="food",
            tags=["flour"],
            city="mar-del-plata",
            lng=-57.54891,
            lat=-38.00121,
            radius_km=5,
            expires_at=timezone.now() + timedelta(days=3),
        )
        self.listing = Listing.objects.create(
            owner=self.supplier,
            title="Harina integral",
            category="food",
            tags=["flour"],
            mode=Listing.Mode.PESOS,
            price="1800",
            availability=Listing.Availability.NOW,
            city="mar-del-plata",
            lng=-57.54901,
            lat=-38.00111,
        )
        OpportunityPreference.objects.create(
            user=self.supplier, receive_listing_matches=True
        )

    def test_explicit_push_only_reaches_matching_members_and_opens_messages(self):
        OpportunityPreference.objects.create(user=self.requester, receive_offers=True)
        OpportunityPreference.objects.create(user=self.unrelated, receive_offers=True)
        MarketInterest.objects.create(
            owner=self.requester, kind=Listing.Kind.GOODS, mode=Listing.Mode.PESOS,
            category="food", tags=["flour"], city="example",
            lng=-57.54901, lat=-38.00111, radius_km=5,
        )
        MarketInterest.objects.create(
            owner=self.unrelated, kind=Listing.Kind.GOODS, mode=Listing.Mode.PESOS,
            category="clothing", city="example",
        )
        ListingCategory.objects.get_or_create(
            slug="food",
            defaults={"name_es": "Comida", "name_en": "Food", "icon": "🥖"},
        )
        sender = Client()
        force_sign_in(sender, self.supplier)
        response = sender.post(
            "/api/market/push",
            data=json.dumps({
                "title": "Harina integral a buen precio",
                "description": "Bolsa de 5 kg, también acepto trueque.",
                "kind": "goods", "mode": "pesos", "price": "1800", "category": "food",
                "tags": ["flour"], "city": "example",
                "lng": -57.54901, "lat": -38.00111,
            }),
            content_type="application/json",
        )
        self.assertEqual(response.status_code, 201, response.content)
        offer = CommunityPushOffer.objects.get(owner=self.supplier)
        self.assertEqual(
            list(OpportunityNotice.objects.filter(push_offer=offer).values_list("recipient_id", flat=True)),
            [self.requester.pk],
        )

        recipient = Client()
        force_sign_in(recipient, self.requester)
        inbox = recipient.get("/api/market/push/received")
        self.assertEqual(inbox.status_code, 200, inbox.content)
        self.assertEqual(len(inbox.json()), 1)
        notice = inbox.json()[0]
        self.assertNotEqual((notice["lng"], notice["lat"]), (offer.lng, offer.lat))
        response = recipient.post(
            f"/api/market/push/{notice['id']}/respond",
            data=json.dumps({"body": "Me interesa, ¿podemos conversar?"}),
            content_type="application/json",
        )
        self.assertEqual(response.status_code, 201, response.content)
        message = ListingMessage.objects.get(pk=response.json()["message_id"])
        self.assertEqual(message.sender_id, self.requester.pk)
        self.assertEqual(message.recipient_id, self.supplier.pk)
        self.assertEqual(message.listing_title, f"Push: {offer.title}")
        duplicate = recipient.post(
            f"/api/market/push/{notice['id']}/respond",
            data=json.dumps({"body": "Vuelvo a responder"}),
            content_type="application/json",
        )
        self.assertEqual(duplicate.status_code, 409, duplicate.content)
        self.assertEqual(
            ListingMessage.objects.filter(
                sender=self.requester, recipient=self.supplier
            ).count(),
            1,
        )

        ignored_offer = CommunityPushOffer.objects.create(
            owner=self.supplier, title="Otra oferta", description="Detalle",
            kind=Listing.Kind.GOODS, mode=Listing.Mode.PESOS, price="900",
            category="food", tags=["flour"], city="example",
            lng=-57.54901, lat=-38.00111,
        )
        self.assertEqual(matching.send_community_push(ignored_offer), 1)
        inbox = recipient.get("/api/market/push/received")
        self.assertEqual(len(inbox.json()), 1)
        ignored_id = inbox.json()[0]["id"]
        ignored = recipient.post(f"/api/market/push/{ignored_id}/ignore")
        self.assertEqual(ignored.status_code, 200, ignored.content)
        self.assertEqual(recipient.get("/api/market/push/received").json(), [])

    def test_ordinary_listing_publication_does_not_push_to_interest_members(self):
        OpportunityPreference.objects.create(user=self.requester, receive_offers=True)
        MarketInterest.objects.create(
            owner=self.requester, kind=Listing.Kind.GOODS, mode=Listing.Mode.PESOS,
            category="food", tags=["flour"], city="mar-del-plata",
        )
        matching.notify_listing_needs(self.listing)
        self.assertFalse(
            OpportunityNotice.objects.filter(recipient=self.requester, listing=self.listing).exists()
        )

    def test_opportunity_and_offer_inboxes_page_beyond_one_hundred(self):
        now = timezone.now()
        needs = MarketNeed.objects.bulk_create(
            [
                MarketNeed(
                    owner=self.requester,
                    title=f"Need {index}",
                    category="food",
                    lng=-57.54891,
                    lat=-38.00121,
                    expires_at=now + timedelta(days=3),
                )
                for index in range(105)
            ]
        )
        need_notices = OpportunityNotice.objects.bulk_create(
            [
                OpportunityNotice(
                    recipient=self.supplier,
                    need=need,
                    delivered_at=now,
                )
                for need in needs
            ]
        )

        listings = Listing.objects.bulk_create(
            [
                Listing(
                    owner=self.requester,
                    title=f"Offer {index}",
                    category="food",
                    mode=Listing.Mode.PESOS,
                    price="10",
                    availability=Listing.Availability.NOW,
                    lng=-57.54891,
                    lat=-38.00121,
                )
                for index in range(105)
            ]
        )
        offer_notices = OpportunityNotice.objects.bulk_create(
            [
                OpportunityNotice(
                    recipient=self.supplier,
                    listing=listing,
                    delivered_at=now,
                )
                for listing in listings
            ]
        )
        for notices in (need_notices, offer_notices):
            OpportunityNotice.objects.filter(
                pk__in=[notice.pk for notice in notices]
            ).update(created_at=now)

        client = Client()
        force_sign_in(client, self.supplier)
        expected_ids = {
            "/api/market/opportunities": sorted(
                [notice.pk for notice in need_notices], reverse=True
            ),
            "/api/market/offers": sorted(
                [notice.pk for notice in offer_notices], reverse=True
            ),
        }

        for path, expected in expected_ids.items():
            with self.subTest(path=path):
                default_response = client.get(path)
                self.assertEqual(default_response.status_code, 200)
                self.assertEqual(default_response["Cache-Control"], "private, no-store")
                self.assertIsInstance(default_response.json(), list)
                self.assertEqual(len(default_response.json()), 100)
                expected_location = approximate_location(-57.54891, -38.00121)
                for item in default_response.json():
                    self.assertEqual((item["lng"], item["lat"]), expected_location)
                    self.assertNotEqual(
                        (item["lng"], item["lat"]), (-57.54891, -38.00121)
                    )
                    self.assertEqual(item["location_radius_m"], ZONE_RADIUS_METERS)

                pages = []
                for offset in (0, 50, 100):
                    response = client.get(f"{path}?offset={offset}&limit=50")
                    self.assertEqual(response.status_code, 200, response.content)
                    self.assertEqual(response["Cache-Control"], "private, no-store")
                    pages.extend(item["id"] for item in response.json())

                self.assertEqual(pages, expected)
                self.assertEqual(len(set(pages)), 105)
                self.assertEqual(client.get(f"{path}?limit=101").status_code, 422)

    def test_need_listing_candidates_clear_unneeded_default_ordering(self):
        candidates = matching._listing_candidates_for_need(self.need)

        self.assertFalse(candidates.ordered)

    def test_need_matching_is_deterministic_and_deduplicated(self):
        self.assertEqual(matching.notify_need(self.need), 1)
        self.assertEqual(matching.notify_need(self.need), 0)
        self.assertEqual(
            list(
                OpportunityNotice.objects.filter(need=self.need).values_list(
                    "recipient_id", flat=True
                )
            ),
            [self.supplier.pk],
        )

    def test_need_exchange_mode_matches_only_compatible_suppliers(self):
        self.need.mode = Listing.Mode.TRUEQUE
        self.need.save(update_fields=["mode"])
        self.assertEqual(matching.notify_need(self.need), 0)

        capacity = MemberCapacity.objects.create(
            owner=self.supplier,
            title="Trueque de harina",
            kind=MemberCapacity.Kind.GOODS,
            mode=Listing.Mode.TRUEQUE,
            category="food",
            tags=["flour"],
            city=self.need.city,
            lng=self.need.lng,
            lat=self.need.lat,
        )
        self.assertEqual(matching.notify_need(self.need), 1)
        self.assertEqual(capacity.mode, self.need.mode)

    def test_both_mode_overlaps_cash_and_barter_but_cash_does_not_match_barter(self):
        self.need.mode = Listing.Mode.PESOS
        self.need.save(update_fields=["mode"])
        self.listing.mode = Listing.Mode.TRUEQUE
        self.listing.price = None
        self.listing.save(update_fields=["mode", "price"])
        self.assertEqual(matching.notify_need(self.need), 0)

        self.listing.mode = Listing.Mode.BOTH
        self.listing.price = "1800"
        self.listing.save(update_fields=["mode", "price"])
        self.assertEqual(matching.notify_need(self.need), 1)

    def test_new_listing_matches_interest_exchange_mode(self):
        OpportunityPreference.objects.create(user=self.requester, receive_offers=True)
        interest = MarketInterest.objects.create(
            owner=self.requester,
            kind=Listing.Kind.GOODS,
            mode=Listing.Mode.TRUEQUE,
            category="food",
            tags=["flour"],
            city=self.listing.city,
            lng=self.need.lng,
            lat=self.need.lat,
        )
        self.assertEqual(matching.notify_listing_interests(self.listing), 0)
        self.listing.mode = Listing.Mode.BOTH
        self.listing.save(update_fields=["mode"])
        self.assertEqual(matching.notify_listing_interests(self.listing), 1)
        self.assertEqual(interest.mode, Listing.Mode.TRUEQUE)

    def test_disabling_need_matches_discards_only_undelivered_notices(self):
        self.assertEqual(matching.notify_need(self.need), 1)
        delivered = OpportunityNotice.objects.get(need=self.need)
        delivered.delivered_at = timezone.now()
        delivered.save(update_fields=["delivered_at"])

        pending_need = MarketNeed.objects.create(
            owner=self.requester,
            title="More flour needed",
            kind=MarketNeed.Kind.GOODS,
            category="food",
            tags=["flour"],
            city=self.listing.city,
            lng=self.listing.lng,
            lat=self.listing.lat,
            radius_km=5,
            expires_at=timezone.now() + timedelta(days=3),
        )
        self.assertEqual(matching.notify_need(pending_need), 1)
        self.assertTrue(
            OpportunityNotice.objects.filter(
                need=pending_need, recipient=self.supplier, delivered_at__isnull=True
            ).exists()
        )

        client = Client()
        force_sign_in(client, self.supplier)
        response = client.put(
            "/api/market/opportunity-preferences",
            data=json.dumps(
                {"receive_listing_matches": False, "receive_offers": False}
            ),
            content_type="application/json",
        )

        self.assertEqual(response.status_code, 200, response.content)
        self.assertFalse(
            OpportunityNotice.objects.filter(
                need=pending_need, recipient=self.supplier
            ).exists()
        )
        self.assertTrue(
            OpportunityNotice.objects.filter(
                need=self.need,
                recipient=self.supplier,
                delivered_at__isnull=False,
            ).exists()
        )

    def test_secondary_listing_categories_match_existing_needs(self):
        ListingCategoryAssignment.objects.create(
            listing=self.listing,
            category=ListingCategory.objects.get(slug="pets"),
        )
        need = MarketNeed.objects.create(
            owner=self.requester,
            title="Alimento para perros",
            category="pets",
            tags=["flour"],
            city=self.listing.city,
            lng=self.listing.lng,
            lat=self.listing.lat,
            expires_at=timezone.now() + timedelta(days=1),
        )

        self.assertEqual(matching.notify_listing(self.listing), 2)
        self.assertTrue(
            OpportunityNotice.objects.filter(
                need=need, recipient=self.requester
            ).exists()
        )

    def test_need_candidates_deduplicate_multiple_category_and_tag_matches(self):
        self.listing.tags = ["flour", "whole-grain"]
        self.listing.save(update_fields=["tags"])
        ListingCategoryAssignment.objects.create(
            listing=self.listing,
            category=ListingCategory.objects.get(slug="pets"),
        )
        self.need.category = "pets"
        self.need.tags = ["flour", "whole-grain"]
        self.need.save(update_fields=["category", "tags"])

        candidates = list(
            matching._listing_candidates_for_need(self.need).values_list(
                "pk", flat=True
            )
        )

        self.assertEqual(candidates, [self.listing.pk])
        self.assertEqual(matching.notify_need(self.need), 1)

    def test_tags_and_approximate_radius_prevent_false_matches(self):
        self.listing.tags = ["rice"]
        self.listing.save(update_fields=["tags"])
        self.assertEqual(matching.notify_need(self.need), 0)
        self.listing.tags = ["flour"]
        self.listing.lng = -57.70
        self.listing.save(update_fields=["tags", "lng"])
        self.assertEqual(matching.notify_need(self.need), 0)
        self.assertFalse(OpportunityNotice.objects.exists())

    def test_need_matching_narrows_tagged_listings_in_sql_and_keeps_untagged(self):
        unrelated = User.objects.create_user("rice-supplier", "rice@example.test")
        Listing.objects.create(
            owner=unrelated,
            title="Rice",
            category="food",
            tags=["rice"],
            city=self.need.city,
        )
        OpportunityPreference.objects.create(
            user=unrelated, receive_listing_matches=True
        )
        untagged = User.objects.create_user("untagged-supplier", "empty@example.test")
        Listing.objects.create(
            owner=untagged,
            title="Unlabeled food",
            category="food",
            tags=[],
            city=self.need.city,
            lng=self.need.lng,
            lat=self.need.lat,
        )
        OpportunityPreference.objects.create(
            user=untagged, receive_listing_matches=True
        )

        with CaptureQueriesContext(connection) as queries:
            notified = matching.notify_need(self.need)

        self.assertEqual(notified, 2)
        self.assertEqual(
            set(
                OpportunityNotice.objects.filter(need=self.need).values_list(
                    "recipient_id", flat=True
                )
            ),
            {self.supplier.pk, untagged.pk},
        )
        candidate_queries = [
            query["sql"]
            for query in queries
            if 'FROM "listings_listing"' in query["sql"]
            and "receive_listing_matches" in query["sql"]
        ]
        self.assertEqual(len(candidate_queries), 1)
        self.assertIn("listings_listingtag", candidate_queries[0].lower())

    def test_new_offer_narrows_need_tags_and_keeps_untagged_needs(self):
        unrelated = MarketNeed.objects.create(
            owner=self.requester,
            title="Rice needed",
            category="food",
            tags=["rice"],
            city=self.need.city,
            lng=self.need.lng,
            lat=self.need.lat,
            expires_at=timezone.now() + timedelta(days=3),
        )
        untagged = MarketNeed.objects.create(
            owner=self.requester,
            title="Food needed",
            category="food",
            tags=[],
            city=self.need.city,
            expires_at=timezone.now() + timedelta(days=3),
        )

        with CaptureQueriesContext(connection) as queries:
            candidates = matching._need_candidates_for_tags(
                MarketNeed.objects.filter(
                    pk__in=[self.need.pk, unrelated.pk, untagged.pk]
                ),
                self.listing.tags,
            )
            self.assertEqual(candidates.count(), 2)
            created = matching.notify_listing(self.listing)

        self.assertEqual(created, 2)
        self.assertEqual(
            set(
                OpportunityNotice.objects.filter(listing__isnull=True).values_list(
                    "need_id", flat=True
                )
            ),
            {self.need.pk, untagged.pk},
        )
        self.assertTrue(
            any("listings_marketneedtag" in query["sql"].lower() for query in queries)
        )

    def test_need_matching_narrows_capacity_tags_and_keeps_untagged(self):
        self.listing.is_published = False
        self.listing.save(update_fields=["is_published"])
        rice_supplier = User.objects.create_user("rice-cap", "rice-cap@example.test")
        flour_capacity = MemberCapacity.objects.create(
            owner=self.supplier,
            title="Flour supplier",
            category="food",
            tags=["flour"],
            city=self.need.city,
            lng=self.need.lng,
            lat=self.need.lat,
        )
        MemberCapacity.objects.create(
            owner=rice_supplier,
            title="Rice supplier",
            category="food",
            tags=["rice"],
            city=self.need.city,
            lng=self.need.lng,
            lat=self.need.lat,
        )
        untagged_supplier = User.objects.create_user(
            "untagged-cap", "untagged-cap@example.test"
        )
        untagged_capacity = MemberCapacity.objects.create(
            owner=untagged_supplier,
            title="General food supplier",
            category="food",
            tags=[],
            city=self.need.city,
            lng=self.need.lng,
            lat=self.need.lat,
        )

        with CaptureQueriesContext(connection) as queries:
            candidates = matching._capacity_candidates_for_need(self.need)
            self.assertEqual(candidates.count(), 2)
            notified = matching.notify_need(self.need)

        self.assertEqual(notified, 2)
        self.assertEqual(
            set(
                OpportunityNotice.objects.filter(need=self.need).values_list(
                    "recipient_id", flat=True
                )
            ),
            {flour_capacity.owner_id, untagged_capacity.owner_id},
        )
        self.assertTrue(
            any(
                "listings_membercapacitytag" in query["sql"].lower()
                for query in queries
            )
        )

    def test_citywide_need_can_match_a_located_listing(self):
        self.need.lng = None
        self.need.lat = None
        self.need.save(update_fields=["lng", "lat"])
        self.assertEqual(matching.notify_need(self.need), 1)
        self.assertTrue(
            OpportunityNotice.objects.filter(
                need=self.need, recipient=self.supplier
            ).exists()
        )

    def test_expired_need_does_not_create_or_deliver_matches(self):
        self.need.expires_at = timezone.now() - timedelta(seconds=1)
        self.need.save(update_fields=["expires_at"])
        self.assertEqual(matching.notify_need(self.need), 0)
        self.assertEqual(matching.notify_listing(self.listing), 0)
        self.assertFalse(OpportunityNotice.objects.exists())

    def test_service_capacity_matches_open_need_and_skips_owner(self):
        self.need.kind = MarketNeed.Kind.SERVICES
        self.need.category = "services"
        self.need.tags = ["carpentry"]
        self.need.save(update_fields=["kind", "category", "tags"])
        MemberCapacity.objects.create(
            owner=self.supplier,
            title="Carpintería",
            kind=MemberCapacity.Kind.SERVICES,
            category="services",
            tags=["carpentry"],
            city=self.need.city,
            lng=self.need.lng,
            lat=self.need.lat,
        )
        self.assertEqual(matching.notify_need(self.need), 1)
        self.assertEqual(
            OpportunityNotice.objects.get(need=self.need).recipient_id,
            self.supplier.pk,
        )

    def test_service_listing_matches_a_need_for_a_service(self):
        self.need.kind = MarketNeed.Kind.SERVICES
        self.need.category = "services"
        self.need.tags = ["repair"]
        self.need.save(update_fields=["kind", "category", "tags"])
        service = Listing.objects.create(
            owner=self.supplier,
            title="Bicycle repair",
            kind=Listing.Kind.SERVICES,
            category="services",
            tags=["repair"],
            mode=Listing.Mode.PESOS,
            price="2500",
            availability=Listing.Availability.NOW,
            city=self.need.city,
            lng=self.need.lng,
            lat=self.need.lat,
        )
        OpportunityPreference.objects.create(
            user=self.unrelated,
            receive_listing_matches=True,
        )
        Listing.objects.create(
            owner=self.unrelated,
            title="Manual de reparación",
            kind=Listing.Kind.GOODS,
            category="services",
            tags=["repair"],
            mode=Listing.Mode.PESOS,
            price="100",
            availability=Listing.Availability.NOW,
            city=self.need.city,
            lng=self.need.lng,
            lat=self.need.lat,
        )

        self.assertEqual(matching.notify_need(self.need), 1)
        self.assertTrue(
            OpportunityNotice.objects.filter(
                need=self.need,
                recipient=self.supplier,
            ).exists()
        )
        self.assertFalse(
            OpportunityNotice.objects.filter(
                need=self.need,
                recipient=self.unrelated,
            ).exists()
        )
        self.assertEqual(matching.notify_listing(service), 1)
        self.assertTrue(
            OpportunityNotice.objects.filter(
                need=self.need, recipient=self.requester
            ).exists()
        )

    def test_listing_publication_does_not_create_or_deliver_direct_pushes(self):
        self.listing.city = ""
        self.listing.save(update_fields=["city"])
        client = Client()
        force_sign_in(client, self.requester)
        preference_url = "/api/market/opportunity-preferences"
        self.assertEqual(
            client.get(preference_url).json(),
            {
                "receive_listing_matches": False,
                "receive_offers": False,
                "receive_community_offers": False,
                "community_offer_radius_km": 5,
            },
        )
        interest_response = client.post(
            "/api/market/interests",
            data=json.dumps(
                {
                    "kind": "goods",
                    "mode": "both",
                    "category": "food",
                    "tags": ["flour"],
                    "city": "",
                    "lng": self.need.lng,
                    "lat": self.need.lat,
                    "radius_km": 2,
                }
            ),
            content_type="application/json",
        )
        self.assertEqual(interest_response.status_code, 201, interest_response.content)
        self.assertFalse(
            OpportunityNotice.objects.filter(listing=self.listing).exists()
        )

        enabled = client.put(
            preference_url,
            data=json.dumps({"receive_listing_matches": False, "receive_offers": True}),
            content_type="application/json",
        )
        self.assertEqual(enabled.status_code, 200, enabled.content)
        self.assertFalse(
            OpportunityNotice.objects.filter(listing=self.listing).exists()
        )
        self.need.status = MarketNeed.Status.CLOSED
        self.need.save(update_fields=["status"])
        new_listing = Listing.objects.create(
            owner=self.supplier,
            title="Fresh flour offer",
            category="food",
            tags=["flour"],
            mode=Listing.Mode.PESOS,
            price="1800",
            availability=Listing.Availability.NOW,
            city="",
            lng=self.need.lng,
            lat=self.need.lat,
        )
        self.assertEqual(matching.notify_listing_needs(new_listing), 0)
        self.assertFalse(OpportunityNotice.objects.filter(listing=new_listing).exists())
        inbox = client.get("/api/market/offers")
        self.assertEqual(inbox.status_code, 200)
        self.assertEqual(inbox.json(), [])
        pending_offer = Listing.objects.create(
            owner=self.supplier,
            title="Another flour offer",
            category="food",
            tags=["flour"],
            mode=Listing.Mode.PESOS,
            price="2000",
            availability=Listing.Availability.NOW,
            city="",
            lng=self.need.lng,
            lat=self.need.lat,
        )
        self.assertEqual(matching.notify_listing_needs(pending_offer), 0)
        disabled = client.put(
            preference_url,
            data=json.dumps(
                {"receive_listing_matches": False, "receive_offers": False}
            ),
            content_type="application/json",
        )
        self.assertEqual(disabled.status_code, 200, disabled.content)
        self.assertFalse(OpportunityNotice.objects.filter(listing=pending_offer).exists())

    def test_saved_area_opt_in_alone_does_not_trigger_a_push(self):
        OpportunityPreference.objects.create(
            user=self.unrelated,
            receive_community_offers=True,
            community_offer_radius_km=2,
        )

        matching.notify_listing_needs(self.listing)
        self.assertFalse(OpportunityNotice.objects.filter(listing=self.listing).exists())
        client = Client()
        force_sign_in(client, self.unrelated)
        inbox = client.get("/api/market/push/received")
        self.assertEqual(inbox.status_code, 200, inbox.content)
        self.assertEqual(inbox.json(), [])

    def test_community_opt_out_removes_only_community_only_pending_notices(self):
        OpportunityPreference.objects.create(
            user=self.requester,
            receive_offers=True,
            receive_community_offers=True,
        )
        OpportunityPreference.objects.create(
            user=self.unrelated, receive_community_offers=True
        )
        MapSearchOrigin.objects.create(
            user=self.requester,
            city=self.listing.city,
            lng=self.listing.lng,
            lat=self.listing.lat,
        )
        MapSearchOrigin.objects.create(
            user=self.unrelated,
            city=self.listing.city,
            lng=self.listing.lng,
            lat=self.listing.lat,
        )
        MarketInterest.objects.create(
            owner=self.requester,
            category="food",
            city=self.listing.city,
            lng=self.listing.lng,
            lat=self.listing.lat,
        )

        matching.notify_listing(self.listing)
        self.assertTrue(
            OpportunityNotice.objects.get(
                listing=self.listing, recipient=self.requester
            ).is_interest_offer
        )
        self.assertTrue(
            OpportunityNotice.objects.get(
                listing=self.listing, recipient=self.unrelated
            ).is_community_offer
        )

        client = Client()
        force_sign_in(client, self.requester)
        response = client.put(
            "/api/market/opportunity-preferences",
            data=json.dumps(
                {
                    "receive_listing_matches": False,
                    "receive_offers": True,
                    "receive_community_offers": False,
                }
            ),
            content_type="application/json",
        )
        self.assertEqual(response.status_code, 200, response.content)
        retained = OpportunityNotice.objects.get(
            listing=self.listing, recipient=self.requester
        )
        self.assertTrue(retained.is_interest_offer)
        self.assertFalse(retained.is_community_offer)
        self.assertTrue(
            OpportunityNotice.objects.filter(
                listing=self.listing, recipient=self.unrelated
            ).exists()
        )
        other_client = Client()
        force_sign_in(other_client, self.unrelated)
        other_response = other_client.put(
            "/api/market/opportunity-preferences",
            data=json.dumps(
                {
                    "receive_listing_matches": False,
                    "receive_community_offers": False,
                }
            ),
            content_type="application/json",
        )
        self.assertEqual(other_response.status_code, 200, other_response.content)
        self.assertFalse(
            OpportunityNotice.objects.filter(
                listing=self.listing, recipient=self.unrelated
            ).exists()
        )

    def test_moving_a_saved_map_center_keeps_only_other_valid_notice_sources(self):
        OpportunityPreference.objects.create(
            user=self.requester,
            receive_offers=True,
            receive_community_offers=True,
            community_offer_radius_km=2,
        )
        interest = MarketInterest.objects.create(
            owner=self.requester,
            category="food",
            city=self.listing.city,
            lng=self.listing.lng,
            lat=self.listing.lat,
            radius_km=5,
        )
        origin = MapSearchOrigin.objects.create(
            user=self.requester,
            city=self.listing.city,
            lng=self.listing.lng,
            lat=self.listing.lat,
        )

        matching.notify_listing(self.listing)
        notice = OpportunityNotice.objects.get(
            listing=self.listing, recipient=self.requester
        )
        self.assertTrue(notice.is_interest_offer)
        self.assertTrue(notice.is_community_offer)

        origin.lng += 0.04
        origin.save(update_fields=["lng"])
        matching.reconcile_community_offers_for_origin(
            self.requester.pk, self.listing.city
        )
        notice.refresh_from_db()
        self.assertTrue(notice.is_interest_offer)
        self.assertFalse(notice.is_community_offer)
        self.assertTrue(interest.is_active)

    def test_moving_a_listing_reconciles_pending_offer_notices(self):
        self.listing.city = ""
        self.listing.save(update_fields=["city"])
        destination_member = User.objects.create_user(
            "destination-recipient", "destination-recipient@example.test"
        )
        for member in (self.requester, self.unrelated, destination_member):
            OpportunityPreference.objects.create(user=member, receive_offers=True)
        original_interest = {
            "kind": Listing.Kind.GOODS,
            "category": "food",
            "city": self.listing.city,
            "lng": self.listing.lng,
            "lat": self.listing.lat,
            "radius_km": 2,
        }
        for member in (self.requester, self.unrelated):
            MarketInterest.objects.create(owner=member, **original_interest)
        MarketInterest.objects.create(
            owner=destination_member,
            **{
                **original_interest,
                "lng": -57.70,
                "lat": -38.0,
            },
        )
        self.assertEqual(matching.notify_listing_interests(self.listing), 2)
        delivered = OpportunityNotice.objects.get(
            recipient=self.unrelated, listing=self.listing
        )
        delivered.delivered_at = timezone.now()
        delivered.save(update_fields=["delivered_at"])

        client = Client()
        force_sign_in(client, self.supplier)
        response = client.patch(
            f"/api/listings/{self.listing.pk}/location",
            data=json.dumps({"city": self.listing.city, "lng": -57.70, "lat": -38.0}),
            content_type="application/json",
        )

        self.assertEqual(response.status_code, 200, response.content)
        self.assertFalse(
            OpportunityNotice.objects.filter(
                recipient=self.requester,
                listing=self.listing,
                delivered_at__isnull=True,
            ).exists()
        )
        delivered.refresh_from_db()
        self.assertIsNotNone(delivered.delivered_at)
        self.assertFalse(
            OpportunityNotice.objects.filter(
                recipient=destination_member,
                listing=self.listing,
                delivered_at__isnull=True,
            ).exists()
        )

        paused = client.patch(
            f"/api/listings/{self.listing.pk}/availability",
            data=json.dumps({"paused": True}),
            content_type="application/json",
        )
        self.assertEqual(paused.status_code, 200, paused.content)
        self.assertFalse(
            OpportunityNotice.objects.filter(
                recipient=destination_member,
                listing=self.listing,
                delivered_at__isnull=True,
            ).exists()
        )
        resumed = client.patch(
            f"/api/listings/{self.listing.pk}/availability",
            data=json.dumps({"paused": False}),
            content_type="application/json",
        )
        self.assertEqual(resumed.status_code, 200, resumed.content)
        self.assertFalse(
            OpportunityNotice.objects.filter(
                recipient=destination_member,
                listing=self.listing,
                delivered_at__isnull=True,
            ).exists()
        )

    def test_offer_interests_match_tags_and_approximate_area(self):
        OpportunityPreference.objects.create(user=self.requester, receive_offers=True)
        interest = MarketInterest.objects.create(
            owner=self.requester,
            kind=Listing.Kind.GOODS,
            category="food",
            tags=["rice"],
            city=self.listing.city,
            lng=self.need.lng,
            lat=self.need.lat,
            radius_km=1,
        )
        self.assertEqual(matching.notify_listing_interests(self.listing), 0)

        interest.tags = ["flour"]
        interest.save(update_fields=["tags"])
        original_lng = self.listing.lng
        self.listing.lng = -57.70
        self.listing.save(update_fields=["lng"])
        self.assertEqual(matching.notify_listing_interests(self.listing), 0)

        self.listing.lng = original_lng
        self.listing.save(update_fields=["lng"])
        self.assertEqual(matching.notify_listing_interests(self.listing), 1)

    def test_offer_interest_candidates_use_the_tag_index_and_keep_untagged(self):
        OpportunityPreference.objects.create(user=self.requester, receive_offers=True)
        matching_interest = MarketInterest.objects.create(
            owner=self.requester,
            kind=Listing.Kind.GOODS,
            category="food",
            tags=["rice"],
            city=self.listing.city,
            lng=self.need.lng,
            lat=self.need.lat,
            radius_km=1,
        )
        MarketInterest.objects.create(
            owner=self.requester,
            kind=Listing.Kind.GOODS,
            category="food",
            tags=["rice"],
            city=self.listing.city,
        )
        untagged_interest = MarketInterest.objects.create(
            owner=self.requester,
            kind=Listing.Kind.GOODS,
            category="food",
            tags=[],
            city=self.listing.city,
        )
        matching_interest.tags = ["flour"]
        matching_interest.save(update_fields=["tags"])
        self.assertEqual(
            set(matching_interest.tag_index.values_list("tag", flat=True)), {"flour"}
        )

        with CaptureQueriesContext(connection) as queries:
            self.assertEqual(matching._interest_candidates(self.listing).count(), 2)
            created = matching.notify_listing_interests(self.listing)

        self.assertEqual(created, 1)
        self.assertTrue(
            OpportunityNotice.objects.filter(
                listing=self.listing, recipient=self.requester
            ).exists()
        )
        self.assertTrue(
            any(
                "listings_marketinteresttag" in query["sql"].lower()
                for query in queries
            )
        )
        self.assertFalse(untagged_interest.tag_index.exists())

    def test_offer_interest_candidates_do_not_duplicate_multiple_tag_matches(self):
        self.listing.tags = ["flour", "whole-grain"]
        self.listing.save(update_fields=["tags"])
        OpportunityPreference.objects.create(user=self.requester, receive_offers=True)
        interest = MarketInterest.objects.create(
            owner=self.requester,
            kind=Listing.Kind.GOODS,
            category="food",
            tags=["flour", "whole-grain"],
            city=self.listing.city,
        )

        candidates = matching._interest_candidates(self.listing)

        self.assertFalse(candidates.ordered)
        self.assertEqual(list(candidates.values_list("pk", flat=True)), [interest.pk])
        self.assertEqual(matching.notify_listing_interests(self.listing), 1)

    def test_offer_matching_query_count_stays_bounded_with_many_interests(self):
        """A representative fixture guards against one query per subscriber."""
        OpportunityPreference.objects.create(user=self.requester, receive_offers=True)
        MarketInterest.objects.bulk_create(
            [
                MarketInterest(
                    owner=self.requester,
                    kind=Listing.Kind.GOODS,
                    category="food",
                    city=self.listing.city,
                )
                for _ in range(250)
            ]
        )

        with CaptureQueriesContext(connection) as queries:
            created = matching.notify_listing_interests(self.listing)

        self.assertEqual(created, 1)  # many interests still deduplicate per member
        # Candidate loading, preference recheck, prior-count, insert and
        # final-count and owner-lock are bounded SQL operations. Increasing the
        # fixture must not add per-interest queries. The atomic block adds a
        # savepoint pair inside Django's TestCase transaction.
        self.assertLessEqual(len(queries), 9, [q["sql"] for q in queries])

    @override_settings(LIMEN_OPPORTUNITY_INTERESTS_PER_MEMBER=1)
    def test_interest_count_is_configurable_and_only_owner_can_manage_it(self):
        client = Client()
        force_sign_in(client, self.requester)
        payload = {"category": "food", "city": ""}
        first = client.post(
            "/api/market/interests",
            data=json.dumps(payload),
            content_type="application/json",
        )
        self.assertEqual(first.status_code, 201, first.content)
        second = client.post(
            "/api/market/interests",
            data=json.dumps({**payload, "tags": ["bread"]}),
            content_type="application/json",
        )
        self.assertEqual(second.status_code, 429)
        other = Client()
        force_sign_in(other, self.unrelated)
        self.assertEqual(
            other.patch(
                f"/api/market/interests/{first.json()['id']}/active",
                data=json.dumps({"is_active": False}),
                content_type="application/json",
            ).status_code,
            404,
        )
        self.assertEqual(
            other.delete(f"/api/market/interests/{first.json()['id']}").status_code,
            404,
        )
        self.assertTrue(MarketInterest.objects.filter(pk=first.json()["id"]).exists())

    def test_pausing_interest_prunes_only_undelivered_offer_notices(self):
        OpportunityPreference.objects.update_or_create(
            user=self.requester, defaults={"receive_offers": True}
        )
        interest = MarketInterest.objects.create(
            owner=self.requester,
            kind=Listing.Kind.GOODS,
            category="food",
            city=self.listing.city,
        )
        self.assertEqual(matching.notify_listing_interests(self.listing), 1)
        delivered = OpportunityNotice.objects.get(
            recipient=self.requester, listing=self.listing
        )
        delivered.delivered_at = timezone.now()
        delivered.save(update_fields=["delivered_at"])

        pending_listing = Listing.objects.create(
            owner=self.supplier,
            title="Otra oferta de harina",
            category="food",
            mode=Listing.Mode.PESOS,
            price="900",
            availability=Listing.Availability.NOW,
            city=self.listing.city,
        )
        self.assertEqual(matching.notify_listing_interests(pending_listing), 1)

        client = Client()
        force_sign_in(client, self.requester)
        response = client.patch(
            f"/api/market/interests/{interest.pk}/active",
            data=json.dumps({"is_active": False}),
            content_type="application/json",
        )

        self.assertEqual(response.status_code, 200, response.content)
        self.assertTrue(
            OpportunityNotice.objects.filter(
                recipient=self.requester,
                listing=self.listing,
                delivered_at__isnull=False,
            ).exists()
        )
        self.assertFalse(
            OpportunityNotice.objects.filter(
                recipient=self.requester,
                listing=pending_listing,
                delivered_at__isnull=True,
            ).exists()
        )

    def test_pending_notice_remains_until_its_last_matching_interest_is_removed(self):
        OpportunityPreference.objects.update_or_create(
            user=self.requester, defaults={"receive_offers": True}
        )
        interests = [
            MarketInterest.objects.create(
                owner=self.requester,
                kind=Listing.Kind.GOODS,
                category="food",
                city=self.listing.city,
            )
            for _ in range(2)
        ]
        self.assertEqual(matching.notify_listing_interests(self.listing), 1)
        client = Client()
        force_sign_in(client, self.requester)

        paused = client.patch(
            f"/api/market/interests/{interests[0].pk}/active",
            data=json.dumps({"is_active": False}),
            content_type="application/json",
        )
        self.assertEqual(paused.status_code, 200, paused.content)
        self.assertTrue(
            OpportunityNotice.objects.filter(
                recipient=self.requester,
                listing=self.listing,
                delivered_at__isnull=True,
            ).exists()
        )

        deleted = client.delete(f"/api/market/interests/{interests[1].pk}")
        self.assertEqual(deleted.status_code, 204, deleted.content)
        self.assertFalse(
            OpportunityNotice.objects.filter(
                recipient=self.requester,
                listing=self.listing,
                delivered_at__isnull=True,
            ).exists()
        )

    def test_matching_listing_circulates_need_to_requester(self):
        self.assertEqual(matching.notify_listing(self.listing), 1)
        self.assertTrue(
            OpportunityNotice.objects.filter(
                need=self.need, recipient=self.requester
            ).exists()
        )

    def test_listing_fanout_is_idempotent_across_multiple_needs(self):
        additional = MarketNeed.objects.create(
            owner=self.requester,
            title="Otra bolsa de harina",
            kind=MarketNeed.Kind.GOODS,
            category="food",
            tags=["flour"],
            city=self.need.city,
            lng=self.need.lng,
            lat=self.need.lat,
            expires_at=timezone.now() + timedelta(days=3),
        )
        self.assertEqual(matching.notify_listing(self.listing), 2)
        self.assertEqual(matching.notify_listing(self.listing), 0)
        self.assertEqual(
            OpportunityNotice.objects.filter(
                recipient=self.requester, need__in=[self.need, additional]
            ).count(),
            2,
        )

    def test_opportunity_payload_rounds_need_location_and_is_private(self):
        self.assertEqual(matching.notify_need(self.need), 1)
        client = Client()
        force_sign_in(client, self.supplier)
        response = client.get("/api/market/opportunities")
        self.assertEqual(response.status_code, 200)
        body = response.json()[0]
        self.assertEqual(body["need_id"], self.need.pk)
        self.assertEqual(
            (body["lng"], body["lat"]),
            approximate_location(self.need.lng, self.need.lat),
        )
        self.assertEqual(body["location_radius_m"], ZONE_RADIUS_METERS)
        self.assertNotIn("search_origin", body)
        self.assertEqual(
            client.put(f"/api/market/opportunities/{body['id']}/read").status_code,
            200,
        )
        other = Client()
        force_sign_in(other, self.unrelated)
        self.assertEqual(
            other.put(f"/api/market/opportunities/{body['id']}/read").status_code,
            404,
        )

    def test_pending_opportunity_notice_cannot_be_marked_read_before_delivery(self):
        matching.notify_need(self.need)
        notice = OpportunityNotice.objects.get(need=self.need, recipient=self.supplier)
        client = Client()
        force_sign_in(client, self.supplier)
        read_url = f"/api/market/opportunities/{notice.pk}/read"

        response = client.put(read_url)
        self.assertEqual(response.status_code, 404)
        notice.refresh_from_db()
        self.assertIsNone(notice.read_at)
        self.assertIsNone(notice.delivered_at)

        self.assertEqual(client.get("/api/market/opportunities").status_code, 200)
        notice.refresh_from_db()
        self.assertIsNotNone(notice.delivered_at)
        self.assertIsNone(notice.read_at)
        response = client.put(read_url)
        self.assertEqual(response.status_code, 200, response.content)
        self.assertEqual(response.json(), {"read": True})
        notice.refresh_from_db()
        self.assertIsNotNone(notice.read_at)

    def test_matched_supplier_can_contact_requester_and_reply_is_private(self):
        matching.notify_need(self.need)
        supplier_client = Client()
        force_sign_in(supplier_client, self.supplier)
        supplier_client.get("/api/market/opportunities")
        first = supplier_client.post(
            f"/api/market/needs/{self.need.pk}/messages",
            data=json.dumps({"body": "Tengo harina disponible."}),
            content_type="application/json",
        )
        self.assertEqual(first.status_code, 201, first.content)
        self.assertIsNone(first.json()["read_at"])
        self.assertTrue(
            OpportunityNotice.objects.filter(
                need=self.need, recipient=self.requester
            ).exists()
        )

        requester_client = Client()
        force_sign_in(requester_client, self.requester)
        reply = requester_client.post(
            f"/api/market/needs/{self.need.pk}/messages",
            data=json.dumps(
                {"body": "Gracias, coordinemos.", "reply_to": first.json()["id"]}
            ),
            content_type="application/json",
        )
        self.assertEqual(reply.status_code, 201, reply.content)
        self.assertIsNone(reply.json()["read_at"])
        thread = supplier_client.get(f"/api/market/needs/{self.need.pk}/messages")
        self.assertEqual(thread.status_code, 200)
        self.assertEqual(len(thread.json()), 2)
        self.assertIsNone(thread.json()[1]["read_at"])

        stranger_client = Client()
        force_sign_in(stranger_client, self.unrelated)
        self.assertEqual(
            stranger_client.get(
                f"/api/market/needs/{self.need.pk}/messages"
            ).status_code,
            404,
        )

    def test_opportunity_message_read_is_recipient_only_and_idempotent(self):
        message = OpportunityMessage.objects.create(
            need=self.need,
            sender=self.supplier,
            recipient=self.requester,
            body="Disponible para coordinar.",
        )
        requester_client = Client()
        force_sign_in(requester_client, self.requester)
        read_url = f"/api/market/needs/{self.need.pk}/messages/{message.pk}/read"

        first_read = requester_client.put(read_url)
        self.assertEqual(first_read.status_code, 200, first_read.content)
        self.assertEqual(first_read.json(), {"read": True})
        message.refresh_from_db()
        first_read_at = message.read_at
        self.assertIsNotNone(first_read_at)
        thread = requester_client.get(f"/api/market/needs/{self.need.pk}/messages")
        self.assertEqual(thread.status_code, 200)
        returned_read_at = parse_datetime(thread.json()[0]["read_at"])
        self.assertEqual(
            returned_read_at,
            first_read_at.replace(microsecond=first_read_at.microsecond // 1000 * 1000),
        )

        second_read = requester_client.put(read_url)
        self.assertEqual(second_read.status_code, 200, second_read.content)
        message.refresh_from_db()
        self.assertEqual(message.read_at, first_read_at)

        supplier_client = Client()
        force_sign_in(supplier_client, self.supplier)
        self.assertEqual(supplier_client.put(read_url).status_code, 404)
        self.assertEqual(Client().put(read_url).status_code, 401)

        message.is_hidden = True
        message.save(update_fields=["is_hidden"])
        self.assertEqual(requester_client.put(read_url).status_code, 404)

    def test_opportunity_messages_join_contact_inbox_and_shared_unread_count(self):
        earlier = OpportunityMessage.objects.create(
            need=self.need,
            sender=self.supplier,
            recipient=self.requester,
            body="Puedo acercar harina.",
        )
        own_reply = OpportunityMessage.objects.create(
            need=self.need,
            sender=self.requester,
            recipient=self.supplier,
            body="Gracias, coordinemos.",
        )
        latest = OpportunityMessage.objects.create(
            need=self.need,
            sender=self.supplier,
            recipient=self.requester,
            body="¿Te queda bien mañana?",
        )
        requester_client = Client()
        force_sign_in(requester_client, self.requester)

        count = requester_client.get("/api/market/unread-count")
        self.assertEqual(count.status_code, 200)
        self.assertEqual(count.json(), {"messages": 2})

        contacts = requester_client.get("/api/market/messages/conversation-list")
        self.assertEqual(contacts.status_code, 200, contacts.content)
        row = next(
            item
            for item in contacts.json()["items"]
            if item["participant_id"] == self.supplier.pk
        )
        self.assertEqual(row["last_activity_kind"], "opportunity")
        self.assertEqual(row["last_activity_need_id"], self.need.pk)
        self.assertEqual(row["last_activity_need_title"], self.need.title)
        self.assertEqual(row["last_activity_body"], latest.body)
        self.assertEqual(row["unread_count"], 2)

        thread_url = (
            f"/api/market/messages/conversations/{self.supplier.pk}"
            "/opportunity-messages"
        )
        page = requester_client.get(f"{thread_url}?limit=2")
        self.assertEqual(page.status_code, 200, page.content)
        self.assertTrue(page.json()["has_more"])
        self.assertEqual(
            [item["id"] for item in page.json()["items"]],
            [own_reply.pk, latest.pk],
        )
        self.assertEqual(page.json()["items"][-1]["need_title"], self.need.title)
        older = requester_client.get(
            f"{thread_url}?limit=2&before_id={page.json()['next_before_id']}"
        )
        self.assertEqual([item["id"] for item in older.json()["items"]], [earlier.pk])
        self.assertFalse(older.json()["has_more"])

        self.assertEqual(
            requester_client.put(
                f"/api/market/needs/{self.need.pk}/messages/{earlier.pk}/read"
            ).status_code,
            200,
        )
        self.assertEqual(
            requester_client.get("/api/market/unread-count").json(),
            {"messages": 1},
        )
        bulk_read = requester_client.put(
            f"/api/market/needs/{self.need.pk}/messages/read",
            data=json.dumps({"through_id": latest.pk}),
            content_type="application/json",
        )
        self.assertEqual(bulk_read.status_code, 200, bulk_read.content)
        self.assertEqual(bulk_read.json(), {"read": True})
        self.assertEqual(
            requester_client.get("/api/market/unread-count").json(),
            {"messages": 0},
        )

        general = requester_client.post(
            f"/api/market/messages/conversations/{self.supplier.pk}",
            data=json.dumps({"body": "Cambio de tema."}),
            content_type="application/json",
        )
        self.assertEqual(general.status_code, 201, general.content)

        MemberBlock.objects.create(blocker=self.requester, blocked=self.supplier)
        blocked_thread = requester_client.get(thread_url)
        self.assertEqual(blocked_thread.status_code, 200)
        self.assertEqual(blocked_thread.json()["items"], [])
        blocked_contact = next(
            item
            for item in requester_client.get(
                "/api/market/messages/conversation-list"
            ).json()["items"]
            if item["participant_id"] == self.supplier.pk
        )
        self.assertEqual(blocked_contact["unread_count"], 0)

    def test_pending_notice_does_not_authorize_a_first_contact(self):
        matching.notify_need(self.need)
        supplier_client = Client()
        force_sign_in(supplier_client, self.supplier)
        thread_url = f"/api/market/needs/{self.need.pk}/messages"

        self.assertEqual(supplier_client.get(thread_url).status_code, 404)
        response = supplier_client.post(
            thread_url,
            data=json.dumps({"body": "¿Todavía necesitás harina?"}),
            content_type="application/json",
        )
        self.assertEqual(response.status_code, 404)
        self.assertFalse(OpportunityMessage.objects.filter(need=self.need).exists())
        self.assertIsNone(
            OpportunityNotice.objects.get(
                need=self.need, recipient=self.supplier
            ).delivered_at
        )

        inbox = supplier_client.get("/api/market/opportunities")
        self.assertEqual(inbox.status_code, 200)
        self.assertEqual(len(inbox.json()), 1)
        self.assertEqual(supplier_client.get(thread_url).status_code, 200)
        response = supplier_client.post(
            thread_url,
            data=json.dumps({"body": "¿Todavía necesitás harina?"}),
            content_type="application/json",
        )
        self.assertEqual(response.status_code, 201, response.content)

    def test_existing_thread_remains_visible_after_need_closes(self):
        matching.notify_need(self.need)
        message = OpportunityMessage.objects.create(
            need=self.need,
            sender=self.supplier,
            recipient=self.requester,
            body="Quedó una conversación previa.",
        )
        self.need.status = MarketNeed.Status.CLOSED
        self.need.save(update_fields=["status"])
        supplier_client = Client()
        force_sign_in(supplier_client, self.supplier)

        response = supplier_client.get(f"/api/market/needs/{self.need.pk}/messages")
        self.assertEqual(response.status_code, 200)
        self.assertEqual([row["id"] for row in response.json()], [message.pk])

    @override_settings(LIMEN_OPPORTUNITY_MESSAGES_PER_HOUR=1)
    def test_opportunity_messages_have_a_configurable_hourly_limit(self):
        matching.notify_need(self.need)
        client = Client()
        force_sign_in(client, self.supplier)
        client.get("/api/market/opportunities")
        url = f"/api/market/needs/{self.need.pk}/messages"
        first = client.post(
            url,
            data=json.dumps({"body": "Disponible."}),
            content_type="application/json",
        )
        second = client.post(
            url,
            data=json.dumps({"body": "Sigo ofreciendo."}),
            content_type="application/json",
        )
        self.assertEqual(first.status_code, 201)
        self.assertEqual(second.status_code, 429)

    def test_need_api_creates_matches_and_only_owner_can_close_it(self):
        capacity = MemberCapacity.objects.create(
            owner=self.supplier,
            title="Harina disponible",
            kind=MemberCapacity.Kind.GOODS,
            category="food",
            tags=["flour"],
            city="",
            lng=-57.54901,
            lat=-38.00111,
        )
        client = Client()
        force_sign_in(client, self.requester)
        response = client.post(
            "/api/market/needs",
            data=json.dumps(
                {
                    "title": "Busco harina",
                    "kind": "goods",
                    "mode": "trueque",
                    "category": "food",
                    "tags": ["flour"],
                    "city": "",
                    "lng": -57.54891,
                    "lat": -38.00121,
                    "radius_km": 5,
                    "expires_in_days": 7,
                }
            ),
            content_type="application/json",
        )
        self.assertEqual(response.status_code, 201, response.content)
        need = MarketNeed.objects.get(pk=response.json()["id"])
        self.assertEqual(need.mode, Listing.Mode.TRUEQUE)
        self.assertEqual(response.json()["mode"], Listing.Mode.TRUEQUE)
        self.assertEqual(need.lng, -57.54891)
        self.assertTrue(
            OpportunityNotice.objects.filter(
                recipient=self.supplier, need=need
            ).exists()
        )
        self.assertEqual(
            Client().post(f"/api/market/needs/{need.pk}/close").status_code, 401
        )
        supplier_client = Client()
        force_sign_in(supplier_client, self.supplier)
        self.assertEqual(
            supplier_client.post(f"/api/market/needs/{need.pk}/close").status_code,
            404,
        )
        self.assertEqual(capacity.owner_id, self.supplier.pk)
        self.assertEqual(
            client.post(f"/api/market/needs/{need.pk}/close").json()["status"],
            MarketNeed.Status.CLOSED,
        )

    def test_need_api_rejects_unknown_exchange_mode(self):
        client = Client()
        force_sign_in(client, self.requester)
        response = client.post(
            "/api/market/needs",
            data=json.dumps(
                {
                    "title": "Busco harina",
                    "kind": "goods",
                    "mode": "gift",
                    "category": "food",
                }
            ),
            content_type="application/json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.json(), {"detail": "invalid_mode"})
        self.assertEqual(MarketNeed.objects.filter(owner=self.requester).count(), 1)

    def test_capacity_api_notifies_provider_of_existing_service_need(self):
        need = MarketNeed.objects.create(
            owner=self.requester,
            title="Necesito carpintería",
            kind=MarketNeed.Kind.SERVICES,
            category="services",
            tags=["carpentry"],
            city="",
            lng=-57.54891,
            lat=-38.00121,
            expires_at=timezone.now() + timedelta(days=3),
        )
        client = Client()
        force_sign_in(client, self.supplier)
        response = client.post(
            "/api/market/capacities",
            data=json.dumps(
                {
                    "title": "Trabajo de carpintería",
                    "kind": "services",
                    "category": "services",
                    "tags": ["carpentry"],
                    "city": "",
                    "lng": -57.54901,
                    "lat": -38.00111,
                    "is_active": True,
                }
            ),
            content_type="application/json",
        )
        self.assertEqual(response.status_code, 201, response.content)
        self.assertTrue(
            OpportunityNotice.objects.filter(
                need=need, recipient=self.supplier
            ).exists()
        )

    @override_settings(LIMEN_OPPORTUNITY_CAPACITIES_PER_DAY=1)
    def test_capacity_api_limits_creation_per_member_and_day(self):
        client = Client()
        force_sign_in(client, self.supplier)
        payload = {
            "title": "Carpintería disponible",
            "kind": "services",
            "category": "services",
            "tags": ["carpentry"],
            "city": "",
            "is_active": True,
        }
        first = client.post(
            "/api/market/capacities",
            data=json.dumps(payload),
            content_type="application/json",
        )
        second = client.post(
            "/api/market/capacities",
            data=json.dumps({**payload, "title": "Otra carpintería"}),
            content_type="application/json",
        )

        self.assertEqual(first.status_code, 201, first.content)
        self.assertEqual(second.status_code, 429, second.content)
        self.assertEqual(second.json(), {"detail": "opportunity_capacity_rate_limited"})
        self.assertEqual(MemberCapacity.objects.filter(owner=self.supplier).count(), 1)

    @override_settings(LIMEN_OPPORTUNITY_CAPACITIES_PER_DAY=0)
    def test_zero_capacity_limit_disables_capacity_creation(self):
        client = Client()
        force_sign_in(client, self.supplier)
        response = client.post(
            "/api/market/capacities",
            data=json.dumps(
                {
                    "title": "Carpintería disponible",
                    "kind": "services",
                    "category": "services",
                    "is_active": False,
                }
            ),
            content_type="application/json",
        )
        self.assertEqual(response.status_code, 429, response.content)
        self.assertEqual(
            response.json(), {"detail": "opportunity_capacity_rate_limited"}
        )
        self.assertFalse(MemberCapacity.objects.filter(owner=self.supplier).exists())

    @override_settings(LIMEN_OPPORTUNITY_DAILY_LIMIT=1)
    def test_inbox_delivery_respects_daily_limit_and_keeps_pending_matches(self):
        matching.notify_need(self.need)
        another = MarketNeed.objects.create(
            owner=self.unrelated,
            title="También necesito harina",
            kind=MarketNeed.Kind.GOODS,
            category="food",
            tags=["flour"],
            city=self.need.city,
            lng=self.need.lng,
            lat=self.need.lat,
            expires_at=timezone.now() + timedelta(days=3),
        )
        matching.notify_need(another)
        preference = OpportunityPreference.objects.get(user=self.supplier)
        preference.receive_offers = True
        preference.receive_community_offers = True
        preference.save(update_fields=["receive_offers", "receive_community_offers"])
        MapSearchOrigin.objects.create(
            user=self.supplier,
            city=self.listing.city,
            lng=self.listing.lng,
            lat=self.listing.lat,
        )
        MarketInterest.objects.create(
            owner=self.supplier,
            kind=Listing.Kind.GOODS,
            category="food",
            tags=["flour"],
            city=self.listing.city,
        )
        new_offer = Listing.objects.create(
            owner=self.requester,
            title="Fresh flour",
            category="food",
            tags=["flour"],
            mode=Listing.Mode.PESOS,
            price="1900",
            availability=Listing.Availability.NOW,
            city=self.listing.city,
        )
        self.assertEqual(matching.notify_listing_interests(new_offer), 1)
        community_offer = Listing.objects.create(
            owner=self.requester,
            title="Community-only pet offer",
            category="pets",
            mode=Listing.Mode.PESOS,
            price="2500",
            availability=Listing.Availability.NOW,
            city=self.listing.city,
            lng=self.listing.lng,
            lat=self.listing.lat,
        )
        self.assertEqual(matching.notify_listing_community(community_offer), 1)
        client = Client()
        force_sign_in(client, self.supplier)
        response = client.get("/api/market/opportunities")
        offers_response = client.get("/api/market/offers")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(offers_response.status_code, 200)
        self.assertEqual(len(response.json()), 1)
        self.assertEqual(offers_response.json(), [])
        self.assertEqual(
            OpportunityNotice.objects.filter(
                recipient=self.supplier, delivered_at__isnull=False
            ).count(),
            1,
        )
        self.assertEqual(
            OpportunityNotice.objects.filter(
                recipient=self.supplier, delivered_at__isnull=True
            ).count(),
            3,
        )
        self.assertTrue(
            OpportunityNotice.objects.filter(
                recipient=self.supplier,
                listing=community_offer,
                is_community_offer=True,
                delivered_at__isnull=True,
            ).exists()
        )

    @override_settings(LIMEN_OPPORTUNITY_DAILY_LIMIT=1)
    def test_daily_delivery_cap_does_not_starve_offer_notices(self):
        matching.notify_need(self.need)
        preference = OpportunityPreference.objects.get(user=self.supplier)
        preference.receive_offers = True
        preference.save(update_fields=["receive_offers"])
        MarketInterest.objects.create(
            owner=self.supplier,
            kind=Listing.Kind.GOODS,
            category="food",
            tags=["flour"],
            city=self.need.city,
        )
        offer = CommunityPushOffer.objects.create(
            owner=self.requester,
            title="Fresh flour offer",
            description="Harina para cocinar.",
            kind=Listing.Kind.GOODS,
            mode=Listing.Mode.PESOS,
            price="1900",
            category="food",
            tags=["flour"],
            city=self.need.city,
        )
        self.assertEqual(matching.send_community_push(offer), 1)
        offer_notice = OpportunityNotice.objects.get(recipient=self.supplier, push_offer=offer)

        client = Client()
        force_sign_in(client, self.supplier)
        needs_page = client.get("/api/market/opportunities")
        offers_page = client.get("/api/market/push/received")

        offer_notice.refresh_from_db()
        self.assertEqual(needs_page.status_code, 200, needs_page.content)
        self.assertEqual(offers_page.status_code, 200, offers_page.content)
        self.assertIsNone(offer_notice.delivered_at)
        self.assertEqual(offers_page.json(), [])
        self.assertEqual(
            OpportunityNotice.objects.filter(
                recipient=self.supplier, delivered_at__isnull=False
            ).count(),
            1,
        )
        self.assertEqual(
            OpportunityNotice.objects.filter(
                recipient=self.supplier, delivered_at__isnull=True
            ).count(),
            1,
        )
        OpportunityNotice.objects.filter(need=self.need, recipient=self.supplier).update(
            delivered_at=timezone.now() - timedelta(days=2)
        )
        offers_page = client.get("/api/market/push/received")
        self.assertEqual(offers_page.status_code, 200, offers_page.content)
        offer_notice.refresh_from_db()
        self.assertIsNotNone(offer_notice.delivered_at)
        self.assertEqual([row["title"] for row in offers_page.json()], [offer.title])

    @override_settings(LIMEN_OPPORTUNITY_NEEDS_PER_DAY=1)
    def test_need_creation_is_rate_limited_by_instance_policy(self):
        MarketNeed.objects.filter(pk=self.need.pk).update(
            created_at=timezone.now() - timedelta(days=2)
        )
        client = Client()
        force_sign_in(client, self.requester)
        payload = {
            "title": "Primera necesidad",
            "category": "food",
            "city": "",
        }
        first = client.post(
            "/api/market/needs",
            data=json.dumps(payload),
            content_type="application/json",
        )
        second = client.post(
            "/api/market/needs",
            data=json.dumps({**payload, "title": "Segunda necesidad"}),
            content_type="application/json",
        )
        self.assertEqual(first.status_code, 201, first.content)
        self.assertEqual(second.status_code, 429)

    def test_listing_matching_requires_member_opt_in_and_can_match_existing_needs(self):
        preference = OpportunityPreference.objects.get(user=self.supplier)
        preference.receive_listing_matches = False
        preference.save(update_fields=["receive_listing_matches"])
        self.assertEqual(matching.notify_need(self.need), 0)

        client = Client()
        force_sign_in(client, self.supplier)
        response = client.get("/api/market/opportunity-preferences")
        self.assertEqual(
            response.json(),
            {
                "receive_listing_matches": False,
                "receive_offers": False,
                "receive_community_offers": False,
                "community_offer_radius_km": 5,
            },
        )
        preference = OpportunityPreference.objects.get(user=self.supplier)
        preference.receive_offers = True
        preference.save(update_fields=["receive_offers"])
        response = client.put(
            "/api/market/opportunity-preferences",
            data=json.dumps({"receive_listing_matches": True}),
            content_type="application/json",
        )
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.json()["receive_offers"])
        self.assertTrue(
            OpportunityNotice.objects.filter(
                recipient=self.supplier, need=self.need
            ).exists()
        )


@override_settings(
    LIMEN_OPPORTUNITY_CAPACITIES_PER_DAY=1,
    LIMEN_OPPORTUNITY_NEEDS_PER_DAY=1,
)
@skipUnless(
    connection.vendor == "postgresql",
    "row-lock concurrency is PostgreSQL-specific",
)
class OpportunityCreationQuotaConcurrencyTests(TransactionTestCase):
    def setUp(self):
        ListingCategory.objects.get_or_create(
            slug="food",
            defaults={"name_es": "Comida", "name_en": "Food", "icon": "🍕"},
        )
        ListingCategory.objects.get_or_create(
            slug="services",
            defaults={"name_es": "Servicios", "name_en": "Services", "icon": "🔧"},
        )
        owner = User.objects.create_user("parallel-capacity", "parallel@example.test")
        authenticated = Client()
        force_sign_in(authenticated, owner)
        self.owner = owner
        self.session_key = authenticated.cookies["sessionid"].value

    def post_simultaneously(self, path, payload, titles):
        barrier = Barrier(len(titles))

        def post(title):
            close_old_connections()
            try:
                client = Client()
                client.cookies["sessionid"] = self.session_key
                barrier.wait(timeout=5)
                return client.post(
                    path,
                    data=json.dumps({**payload, "title": title}),
                    content_type="application/json",
                ).status_code
            finally:
                close_old_connections()

        with ThreadPoolExecutor(max_workers=len(titles)) as pool:
            return list(pool.map(post, titles))

    def test_parallel_capacity_creates_cannot_exceed_member_quota(self):
        statuses = self.post_simultaneously(
            "/api/market/capacities",
            {
                "kind": "services",
                "category": "services",
                "is_active": False,
            },
            ("Oferta simultánea A", "Oferta simultánea B"),
        )

        self.assertCountEqual(statuses, [201, 429])
        self.assertEqual(MemberCapacity.objects.filter(owner=self.owner).count(), 1)

    def test_parallel_need_creates_cannot_exceed_member_quota(self):
        statuses = self.post_simultaneously(
            "/api/market/needs",
            {"category": "food", "city": ""},
            ("Necesidad simultánea A", "Necesidad simultánea B"),
        )

        self.assertCountEqual(statuses, [201, 429])
        self.assertEqual(MarketNeed.objects.filter(owner=self.owner).count(), 1)

    def assert_opt_out_serializes_with_fan_out(
        self, *, preference_field, pending_notice_filter, fan_out
    ):
        entered_lock = Event()
        acquired_lock = Event()
        lock_recipients = matching._lock_preference_recipients
        expected_preference_field = preference_field

        def observe_preference_lock(user_ids, *, preference_field):
            if preference_field == expected_preference_field:
                entered_lock.set()
            recipients = lock_recipients(user_ids, preference_field=preference_field)
            if preference_field == expected_preference_field:
                acquired_lock.set()
            return recipients

        with (
            patch(
                "listings.matching._lock_preference_recipients",
                side_effect=observe_preference_lock,
            ),
            ThreadPoolExecutor(max_workers=1) as pool,
        ):
            # Release the row lock before waiting for the worker to finish.
            with transaction.atomic():  # noqa: SIM117
                preference = OpportunityPreference.objects.select_for_update().get(
                    user=self.owner
                )
                setattr(preference, preference_field, False)
                preference.save(update_fields=[preference_field, "updated_at"])
                OpportunityNotice.objects.filter(
                    recipient=self.owner,
                    delivered_at__isnull=True,
                    **pending_notice_filter,
                ).delete()
                fan_out_result = pool.submit(fan_out)
                self.assertTrue(entered_lock.wait(timeout=5))
                self.assertFalse(acquired_lock.wait(timeout=1))

            self.assertEqual(fan_out_result.result(timeout=5), 0)

    def test_offer_opt_out_serializes_with_in_flight_notice_fanout(self):
        OpportunityPreference.objects.create(user=self.owner, receive_offers=True)
        MarketInterest.objects.create(
            owner=self.owner,
            kind=Listing.Kind.GOODS,
            category="food",
            city="",
        )
        seller = User.objects.create_user(
            "parallel-seller", "seller-parallel@example.test"
        )
        listing = Listing.objects.create(
            owner=seller,
            title="Oferta concurrente",
            category="food",
            mode=Listing.Mode.PESOS,
            price="100",
            availability=Listing.Availability.NOW,
        )

        def fan_out():
            close_old_connections()
            try:
                return matching.notify_listing_interests(listing)
            finally:
                close_old_connections()

        self.assert_opt_out_serializes_with_fan_out(
            preference_field="receive_offers",
            pending_notice_filter={"listing__isnull": False},
            fan_out=fan_out,
        )
        self.assertFalse(
            OpportunityNotice.objects.filter(
                recipient=self.owner,
                listing=listing,
                delivered_at__isnull=True,
            ).exists()
        )

    def test_pausing_interest_serializes_with_in_flight_offer_fanout(self):
        OpportunityPreference.objects.create(user=self.owner, receive_offers=True)
        interest = MarketInterest.objects.create(
            owner=self.owner,
            kind=Listing.Kind.GOODS,
            category="food",
            city="",
        )
        seller = User.objects.create_user(
            "pause-race-seller", "pause-race-seller@example.test"
        )
        listing = Listing.objects.create(
            owner=seller,
            title="Oferta durante pausa",
            category="food",
            mode=Listing.Mode.PESOS,
            price="100",
            availability=Listing.Availability.NOW,
        )
        entered_lock = Event()
        acquired_lock = Event()
        lock_recipients = matching._lock_interest_recipients

        def observe_interest_lock(candidate_owners):
            entered_lock.set()
            locked = lock_recipients(candidate_owners)
            acquired_lock.set()
            return locked

        def fan_out():
            close_old_connections()
            try:
                return matching.notify_listing_interests(listing)
            finally:
                close_old_connections()

        with (
            patch(
                "listings.matching._lock_interest_recipients",
                side_effect=observe_interest_lock,
            ),
            ThreadPoolExecutor(max_workers=1) as pool,
        ):
            # Release the row lock before waiting for the worker to finish.
            with transaction.atomic():  # noqa: SIM117
                User.objects.select_for_update().get(pk=self.owner.pk)
                MarketInterest.objects.filter(pk=interest.pk).update(is_active=False)
                fan_out_result = pool.submit(fan_out)
                self.assertTrue(entered_lock.wait(timeout=5))
                self.assertFalse(acquired_lock.wait(timeout=1))

            self.assertEqual(fan_out_result.result(timeout=5), 0)

        self.assertFalse(
            OpportunityNotice.objects.filter(
                recipient=self.owner,
                listing=listing,
                delivered_at__isnull=True,
            ).exists()
        )

    def test_need_opt_out_serializes_with_in_flight_notice_fanout(self):
        OpportunityPreference.objects.create(
            user=self.owner,
            receive_listing_matches=True,
        )
        Listing.objects.create(
            owner=self.owner,
            title="Reparación de bicicletas",
            kind=Listing.Kind.SERVICES,
            category="services",
            tags=["repair"],
            mode=Listing.Mode.BOTH,
            availability=Listing.Availability.NOW,
        )
        requester = User.objects.create_user(
            "parallel-requester", "requester-parallel@example.test"
        )
        need = MarketNeed.objects.create(
            owner=requester,
            title="Necesito reparar una bicicleta",
            kind=MarketNeed.Kind.SERVICES,
            category="services",
            tags=["repair"],
            city="",
            expires_at=timezone.now() + timedelta(days=3),
        )

        def fan_out():
            close_old_connections()
            try:
                return matching.notify_need(need)
            finally:
                close_old_connections()

        self.assert_opt_out_serializes_with_fan_out(
            preference_field="receive_listing_matches",
            pending_notice_filter={"need__isnull": False},
            fan_out=fan_out,
        )
        self.assertFalse(
            OpportunityNotice.objects.filter(
                recipient=self.owner,
                need=need,
                delivered_at__isnull=True,
            ).exists()
        )


class ListingTransactionTests(TestCase):
    def setUp(self):
        self.seller = User.objects.create_user(
            "seller", "seller@example.test", "x", first_name="Seller"
        )
        self.buyer = User.objects.create_user(
            "buyer", "buyer@example.test", "x", first_name="Buyer"
        )
        self.other = User.objects.create_user("other", "other@example.test", "x")
        self.once = Listing.objects.create(
            owner=self.seller,
            title="Mesa",
            category="home",
            mode="pesos",
            price="12000",
            availability="now",
            fulfillment_mode=Listing.FulfillmentMode.ONE_TIME,
        )
        self.ongoing = Listing.objects.create(
            owner=self.seller,
            title="Clases de guitarra",
            kind=Listing.Kind.SERVICES,
            category="services",
            mode="pesos",
            price="5000",
            availability="week",
            fulfillment_mode=Listing.FulfillmentMode.ONGOING,
        )
        self.clients = {}
        for user in (self.seller, self.buyer, self.other):
            client = Client(enforce_csrf_checks=True)
            force_sign_in(client, user)
            client.get("/api/auth/csrf")
            self.clients[user.pk] = (client, client.cookies["csrftoken"].value)

    def post(self, user, path, data=None):
        client, token = self.clients[user.pk]
        return client.post(
            path,
            data=json.dumps(data or {}),
            content_type="application/json",
            HTTP_X_CSRFTOKEN=token,
        )

    def put(self, user, path, data=None):
        client, token = self.clients[user.pk]
        return client.put(
            path,
            data=json.dumps(data or {}),
            content_type="application/json",
            HTTP_X_CSRFTOKEN=token,
        )

    def link_conversation(self, listing, buyer=None):
        buyer = buyer or self.buyer
        return ListingMessage.objects.create(
            listing=listing,
            listing_title=listing.title,
            sender=buyer,
            recipient=self.seller,
            body="¿Sigue disponible?",
        )

    def start(self, listing, buyer=None):
        buyer = buyer or self.buyer
        return self.post(
            self.seller,
            f"/api/market/listing-transactions/listings/{listing.pk}",
            {"buyer_id": buyer.pk},
        )

    def act(self, user, transaction_id, action):
        return self.post(
            user,
            f"/api/market/listing-transactions/{transaction_id}/actions",
            {"action": action},
        )

    def test_member_transaction_history_combines_private_sales_and_barters(self):
        now = timezone.now()
        sale = ListingTransaction.objects.create(
            listing=self.once,
            listing_title=self.once.title,
            fulfillment_mode=self.once.fulfillment_mode,
            seller=self.seller,
            buyer=self.other,
            seller_confirmed_at=now - timedelta(days=1),
            status=ListingTransaction.Status.COMPLETED,
            buyer_confirmed_at=now - timedelta(days=1),
        )
        exchange = BarterTransaction.objects.create(
            target_listing=self.once,
            target_title="Mesa por bicicleta",
            requester=self.buyer,
            listing_owner=self.seller,
            status=BarterTransaction.Status.COMPLETED,
        )
        ListingTransaction.objects.filter(pk=sale.pk).update(
            updated_at=now - timedelta(days=1)
        )

        seller_client = self.clients[self.seller.pk][0]
        first = seller_client.get("/api/market/my-transactions/page?limit=1")
        self.assertEqual(first.status_code, 200, first.content)
        self.assertEqual(first["Cache-Control"], "private, no-store")
        self.assertEqual(first.json()["items"][0]["kind"], "barter")
        self.assertEqual(first.json()["items"][0]["id"], exchange.pk)
        self.assertEqual(first.json()["items"][0]["participant_id"], self.buyer.pk)
        self.assertEqual(first.json()["items"][0]["role"], "owner")
        self.assertEqual(first.json()["next_offset"], 1)

        second = seller_client.get("/api/market/my-transactions/page?offset=1&limit=1")
        self.assertEqual(second.status_code, 200, second.content)
        self.assertEqual(second.json()["items"][0]["kind"], "sale")
        self.assertEqual(second.json()["items"][0]["id"], sale.pk)
        self.assertIsNone(second.json()["next_offset"])

        buyer_client = self.clients[self.buyer.pk][0]
        buyer_items = buyer_client.get("/api/market/my-transactions/page").json()[
            "items"
        ]
        self.assertEqual(len(buyer_items), 1)
        self.assertEqual(buyer_items[0]["participant_id"], self.seller.pk)
        self.assertEqual(buyer_items[0]["role"], "requester")

        other_client = self.clients[self.other.pk][0]
        other_items = other_client.get("/api/market/my-transactions/page").json()[
            "items"
        ]
        self.assertEqual(
            [(item["kind"], item["id"]) for item in other_items],
            [("sale", sale.pk)],
        )

    def test_unique_listing_is_reserved_until_buyer_confirms_and_then_sold(self):
        self.link_conversation(self.once)
        response = self.start(self.once)
        self.assertEqual(response.status_code, 201, response.content)
        item = response.json()
        self.assertEqual(item["status"], "pending")
        self.assertTrue(item["seller_confirmed"])
        self.assertEqual(
            self.once.__class__.objects.get(pk=self.once.pk).transaction_state,
            "reserved",
        )
        self.assertEqual(Client().get(f"/api/listings/{self.once.pk}").status_code, 404)

        buyer_client = self.clients[self.buyer.pk][0]
        page = buyer_client.get(
            f"/api/market/listing-transactions/conversations/{self.seller.pk}"
        )
        self.assertEqual(page.status_code, 200, page.content)
        self.assertEqual(page.json()["items"][0]["id"], item["id"])
        inbox = buyer_client.get("/api/market/messages/conversations").json()[0]
        self.assertEqual(inbox["last_activity_kind"], "transaction")
        self.assertEqual(inbox["unread_count"], 1)
        self.assertEqual(
            buyer_client.get("/api/market/unread-count").json()["messages"], 1
        )
        read = self.put(
            self.buyer,
            f"/api/market/listing-transactions/events/{item['events'][0]['id']}/read",
        )
        self.assertEqual(read.status_code, 200, read.content)
        self.assertEqual(
            buyer_client.get("/api/market/unread-count").json()["messages"], 0
        )

        completed = self.act(self.buyer, item["id"], "confirm")
        self.assertEqual(completed.status_code, 200, completed.content)
        self.assertEqual(completed.json()["status"], "completed")
        self.assertTrue(completed.json()["buyer_confirmed"])
        self.assertEqual(
            Listing.objects.get(pk=self.once.pk).transaction_state,
            Listing.TransactionState.SOLD,
        )
        self.assertEqual(Client().get(f"/api/listings/{self.once.pk}").status_code, 404)
        self.assertEqual(
            completed.json()["events"][-1]["action"],
            ListingTransactionEvent.Action.BUYER_CONFIRMED,
        )
        seller_client = self.clients[self.seller.pk][0]
        self.assertEqual(
            seller_client.get("/api/market/unread-count").json()["messages"], 2
        )
        read = self.put(
            self.seller,
            (
                "/api/market/listing-transactions/events/"
                f"{completed.json()['events'][-1]['id']}/read"
            ),
        )
        self.assertEqual(read.status_code, 200, read.content)
        self.assertEqual(
            seller_client.get("/api/market/unread-count").json()["messages"], 1
        )

    def test_buyer_can_report_not_completed_and_restore_one_time_listing(self):
        self.link_conversation(self.once)
        started = self.start(self.once)
        response = self.act(self.buyer, started.json()["id"], "not_completed")
        self.assertEqual(response.status_code, 200, response.content)
        self.assertEqual(response.json()["status"], "not_completed")
        self.assertEqual(
            Listing.objects.get(pk=self.once.pk).transaction_state,
            Listing.TransactionState.AVAILABLE,
        )
        self.assertEqual(Client().get(f"/api/listings/{self.once.pk}").status_code, 200)

    def test_seller_can_cancel_pending_report_and_restore_listing(self):
        self.link_conversation(self.once)
        started = self.start(self.once)
        response = self.act(self.seller, started.json()["id"], "cancel")
        self.assertEqual(response.status_code, 200, response.content)
        self.assertEqual(response.json()["status"], "cancelled")
        self.assertEqual(
            Listing.objects.get(pk=self.once.pk).transaction_state,
            Listing.TransactionState.AVAILABLE,
        )

    def test_ongoing_service_stays_public_during_and_after_completion(self):
        self.link_conversation(self.ongoing)
        started = self.start(self.ongoing)
        self.assertEqual(started.status_code, 201, started.content)
        self.assertEqual(
            Listing.objects.get(pk=self.ongoing.pk).transaction_state,
            Listing.TransactionState.AVAILABLE,
        )
        self.assertEqual(
            Client().get(f"/api/listings/{self.ongoing.pk}").status_code, 200
        )
        completed = self.act(self.buyer, started.json()["id"], "confirm")
        self.assertEqual(completed.status_code, 200, completed.content)
        self.assertEqual(
            Listing.objects.get(pk=self.ongoing.pk).transaction_state,
            Listing.TransactionState.AVAILABLE,
        )
        self.assertEqual(
            Client().get(f"/api/listings/{self.ongoing.pk}").status_code, 200
        )

    def test_ongoing_service_can_complete_with_multiple_buyers(self):
        self.link_conversation(self.ongoing)
        first = self.start(self.ongoing)
        self.assertEqual(first.status_code, 201, first.content)
        first_done = self.act(self.buyer, first.json()["id"], "confirm")
        self.assertEqual(first_done.status_code, 200, first_done.content)

        self.link_conversation(self.ongoing, self.other)
        second = self.start(self.ongoing, self.other)
        self.assertEqual(second.status_code, 201, second.content)
        second_done = self.act(self.other, second.json()["id"], "confirm")
        self.assertEqual(second_done.status_code, 200, second_done.content)
        self.assertEqual(second_done.json()["status"], "completed")
        self.assertEqual(
            Listing.objects.get(pk=self.ongoing.pk).transaction_state,
            Listing.TransactionState.AVAILABLE,
        )
        self.assertEqual(
            Client().get(f"/api/listings/{self.ongoing.pk}").status_code, 200
        )

        history = self.clients[self.seller.pk][0].get(
            "/api/market/my-transactions/page"
        )
        self.assertEqual(history.status_code, 200, history.content)
        self.assertEqual(len(history.json()["items"]), 2)
        self.assertEqual(
            {item["participant_id"] for item in history.json()["items"]},
            {self.other.pk, self.buyer.pk},
        )

    def test_only_listing_owner_and_involved_buyer_can_start_or_confirm(self):
        self.link_conversation(self.once)
        self.assertEqual(self.start(self.once, self.other).status_code, 404)
        self.assertEqual(
            self.post(
                self.other,
                f"/api/market/listing-transactions/listings/{self.once.pk}",
                {"buyer_id": self.buyer.pk},
            ).status_code,
            404,
        )
        started = self.start(self.once)
        self.assertEqual(
            self.act(self.other, started.json()["id"], "confirm").status_code, 404
        )
        self.assertEqual(
            self.act(self.seller, started.json()["id"], "confirm").status_code, 400
        )

    def test_trueque_only_listing_uses_the_existing_barter_flow(self):
        listing = Listing.objects.create(
            owner=self.seller,
            title="Banco de trabajo",
            category="home",
            mode=Listing.Mode.TRUEQUE,
            availability="now",
            fulfillment_mode=Listing.FulfillmentMode.ONE_TIME,
        )
        self.link_conversation(listing)
        response = self.start(listing)
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.json()["detail"], "listing_requires_barter")

    def test_one_time_listing_cannot_have_two_pending_buyer_confirmations(self):
        self.link_conversation(self.once)
        self.link_conversation(self.once, self.other)
        first = self.start(self.once)
        self.assertEqual(first.status_code, 201, first.content)
        second = self.start(self.once, self.other)
        self.assertEqual(second.status_code, 404)
        self.assertEqual(
            ListingTransaction.objects.filter(listing=self.once).count(), 1
        )


class BarterTransactionTests(TestCase):
    def setUp(self):
        self.owner = User.objects.create_user(
            "seller", "seller@example.test", "x", first_name="Seller"
        )
        self.requester = User.objects.create_user(
            "buyer", "buyer@example.test", "x", first_name="Buyer"
        )
        self.other = User.objects.create_user("other", "other@example.test", "x")
        self.target = Listing.objects.create(
            owner=self.owner,
            title="Bicycle",
            category="home",
            mode="trueque",
            availability="now",
            is_published=True,
        )
        self.offer = Listing.objects.create(
            owner=self.requester,
            title="Guitar",
            category="home",
            mode="both",
            price="10",
            availability="now",
            is_published=True,
        )
        self.counter = Listing.objects.create(
            owner=self.owner,
            title="Books",
            category="home",
            mode="trueque",
            availability="now",
            is_published=True,
        )
        self.clients = {}
        for user in (self.owner, self.requester, self.other):
            client = Client(enforce_csrf_checks=True)
            force_sign_in(client, user)
            client.get("/api/auth/csrf")
            self.clients[user.pk] = (client, client.cookies["csrftoken"].value)

    def post(self, user, path, data=None):
        client, token = self.clients[user.pk]
        return client.post(
            path,
            data=json.dumps(data or {}),
            content_type="application/json",
            HTTP_X_CSRFTOKEN=token,
        )

    def put(self, user, path, data=None):
        client, token = self.clients[user.pk]
        return client.put(
            path,
            data=json.dumps(data or {}),
            content_type="application/json",
            HTTP_X_CSRFTOKEN=token,
        )

    def create_barter(self, requester, offered_listing, target=None):
        return self.post(
            requester,
            f"/api/market/barters/{(target or self.target).pk}",
            {"offered_listing_id": offered_listing.pk},
        )

    def act_on_barter(self, user, exchange_id, action):
        return self.post(user, f"/api/market/barters/{exchange_id}/actions/{action}")

    def test_one_time_barter_reserves_then_consumes_both_listings(self):
        self.target.fulfillment_mode = Listing.FulfillmentMode.ONE_TIME
        self.target.save(update_fields=["fulfillment_mode"])
        self.offer.fulfillment_mode = Listing.FulfillmentMode.ONE_TIME
        self.offer.save(update_fields=["fulfillment_mode"])
        created = self.create_barter(self.requester, self.offer)
        self.assertEqual(created.status_code, 201, created.content)
        exchange_id = created.json()["id"]

        accepted = self.act_on_barter(self.owner, exchange_id, "accept")
        self.assertEqual(accepted.status_code, 200, accepted.content)
        exchange = BarterTransaction.objects.get(pk=exchange_id)
        self.assertTrue(exchange.listings_reserved)
        self.assertEqual(exchange.status, BarterTransaction.Status.ACCEPTED)
        for listing in (self.target, self.offer):
            listing.refresh_from_db()
            self.assertEqual(
                listing.transaction_state, Listing.TransactionState.RESERVED
            )
            self.assertEqual(
                Client().get(f"/api/listings/{listing.pk}").status_code, 404
            )

        requester_confirmed = self.act_on_barter(self.requester, exchange_id, "confirm")
        self.assertEqual(requester_confirmed.status_code, 200)
        self.assertEqual(requester_confirmed.json()["status"], "accepted")
        for listing in (self.target, self.offer):
            listing.refresh_from_db()
            self.assertEqual(
                listing.transaction_state, Listing.TransactionState.RESERVED
            )

        completed = self.act_on_barter(self.owner, exchange_id, "confirm")
        self.assertEqual(completed.status_code, 200, completed.content)
        self.assertEqual(completed.json()["status"], "completed")
        self.assertFalse(
            BarterTransaction.objects.get(pk=exchange_id).listings_reserved
        )
        for listing in (self.target, self.offer):
            listing.refresh_from_db()
            self.assertEqual(listing.transaction_state, Listing.TransactionState.SOLD)
            self.assertEqual(
                Client().get(f"/api/listings/{listing.pk}").status_code, 404
            )

    def test_cancelling_accepted_one_time_barter_releases_its_listings(self):
        for listing in (self.target, self.offer):
            listing.fulfillment_mode = Listing.FulfillmentMode.ONE_TIME
            listing.save(update_fields=["fulfillment_mode"])
        created = self.create_barter(self.requester, self.offer)
        exchange_id = created.json()["id"]
        accepted = self.act_on_barter(self.owner, exchange_id, "accept")
        self.assertEqual(accepted.status_code, 200, accepted.content)

        cancelled = self.act_on_barter(self.requester, exchange_id, "cancel")
        self.assertEqual(cancelled.status_code, 200, cancelled.content)
        self.assertEqual(cancelled.json()["status"], "cancelled")
        self.assertFalse(
            BarterTransaction.objects.get(pk=exchange_id).listings_reserved
        )
        for listing in (self.target, self.offer):
            listing.refresh_from_db()
            self.assertEqual(
                listing.transaction_state, Listing.TransactionState.AVAILABLE
            )

    def test_rejecting_one_time_barter_keeps_both_listings_available(self):
        for listing in (self.target, self.offer):
            listing.fulfillment_mode = Listing.FulfillmentMode.ONE_TIME
            listing.save(update_fields=["fulfillment_mode"])
        created = self.create_barter(self.requester, self.offer)
        exchange_id = created.json()["id"]

        rejected = self.act_on_barter(self.owner, exchange_id, "reject")
        self.assertEqual(rejected.status_code, 200, rejected.content)
        self.assertEqual(rejected.json()["status"], "rejected")
        self.assertFalse(
            BarterTransaction.objects.get(pk=exchange_id).listings_reserved
        )
        for listing in (self.target, self.offer):
            listing.refresh_from_db()
            self.assertEqual(
                listing.transaction_state, Listing.TransactionState.AVAILABLE
            )

    def test_ongoing_barter_listings_remain_available_after_completion(self):
        created = self.create_barter(self.requester, self.offer)
        exchange_id = created.json()["id"]
        accepted = self.act_on_barter(self.owner, exchange_id, "accept")
        self.assertEqual(accepted.status_code, 200, accepted.content)
        self.assertFalse(
            BarterTransaction.objects.get(pk=exchange_id).listings_reserved
        )

        self.assertEqual(
            self.act_on_barter(self.requester, exchange_id, "confirm").status_code,
            200,
        )
        completed = self.act_on_barter(self.owner, exchange_id, "confirm")
        self.assertEqual(completed.status_code, 200, completed.content)
        self.assertEqual(completed.json()["status"], "completed")
        for listing in (self.target, self.offer):
            listing.refresh_from_db()
            self.assertEqual(
                listing.transaction_state, Listing.TransactionState.AVAILABLE
            )

    def test_preexisting_accepted_one_time_barter_can_complete_while_available(self):
        for listing in (self.target, self.offer):
            listing.fulfillment_mode = Listing.FulfillmentMode.ONE_TIME
            listing.save(update_fields=["fulfillment_mode"])
        exchange = BarterTransaction.objects.create(
            target_listing=self.target,
            target_title=self.target.title,
            requester=self.requester,
            listing_owner=self.owner,
            status=BarterTransaction.Status.ACCEPTED,
        )
        BarterOffer.objects.create(
            transaction=exchange,
            proposed_by=self.requester,
            offered_listing=self.offer,
            offered_title=self.offer.title,
            status=BarterOffer.Status.ACCEPTED,
        )

        self.assertEqual(
            self.act_on_barter(self.requester, exchange.pk, "confirm").status_code,
            200,
        )
        completed = self.act_on_barter(self.owner, exchange.pk, "confirm")
        self.assertEqual(completed.status_code, 200, completed.content)
        self.assertEqual(completed.json()["status"], "completed")
        for listing in (self.target, self.offer):
            listing.refresh_from_db()
            self.assertEqual(listing.transaction_state, Listing.TransactionState.SOLD)

    def test_accepted_barters_cannot_reserve_the_same_one_time_listing(self):
        self.target.fulfillment_mode = Listing.FulfillmentMode.ONE_TIME
        self.target.save(update_fields=["fulfillment_mode"])
        first_offer = self.offer
        first_offer.fulfillment_mode = Listing.FulfillmentMode.ONE_TIME
        first_offer.save(update_fields=["fulfillment_mode"])
        second_offer = Listing.objects.create(
            owner=self.other,
            title="Lamp",
            category="home",
            mode=Listing.Mode.TRUEQUE,
            availability=Listing.Availability.NOW,
            fulfillment_mode=Listing.FulfillmentMode.ONE_TIME,
        )
        first = self.create_barter(self.requester, first_offer)
        second = self.create_barter(self.other, second_offer)
        self.assertEqual(first.status_code, 201, first.content)
        self.assertEqual(second.status_code, 201, second.content)

        accepted = self.act_on_barter(self.owner, first.json()["id"], "accept")
        self.assertEqual(accepted.status_code, 200, accepted.content)
        conflict = self.act_on_barter(self.owner, second.json()["id"], "accept")
        self.assertEqual(conflict.status_code, 400)
        self.assertEqual(conflict.json()["detail"], "barter_listing_unavailable")
        self.assertEqual(
            BarterTransaction.objects.get(pk=second.json()["id"]).status,
            BarterTransaction.Status.PENDING,
        )
        second_offer.refresh_from_db()
        self.assertEqual(
            second_offer.transaction_state, Listing.TransactionState.AVAILABLE
        )

    def test_barter_history_can_be_paged_without_exposing_other_members(self):
        transactions = [
            BarterTransaction.objects.create(
                target_listing=self.target,
                target_title=f"Bicycle {index:03}",
                requester=self.requester,
                listing_owner=self.owner,
            )
            for index in range(101)
        ]
        other_transaction = BarterTransaction.objects.create(
            target_listing=self.target,
            target_title="Other exchange",
            requester=self.other,
            listing_owner=self.owner,
        )
        endpoint = "/api/market/barters/page"
        self.assertEqual(Client().get(endpoint).status_code, 401)

        client = self.clients[self.requester.pk][0]
        legacy = client.get(f"/api/market/barters?participant_id={self.owner.pk}")
        self.assertEqual(legacy.status_code, 200, legacy.content)
        self.assertIsInstance(legacy.json(), list)
        self.assertEqual(len(legacy.json()), 100)

        pages = [
            client.get(
                f"{endpoint}?participant_id={self.owner.pk}&limit=40&offset={offset}"
            )
            for offset in (0, 40, 80)
        ]
        for response in pages:
            self.assertEqual(response.status_code, 200, response.content)
            self.assertEqual(response["Cache-Control"], "private, no-store")
        self.assertEqual(pages[0].json()["next_offset"], 40)
        self.assertEqual(pages[1].json()["next_offset"], 80)
        self.assertIsNone(pages[2].json()["next_offset"])

        returned = [item for page in pages for item in page.json()["items"]]
        returned_ids = [item["id"] for item in returned]
        self.assertEqual(len(returned_ids), 101)
        self.assertEqual(set(returned_ids), {exchange.pk for exchange in transactions})
        self.assertEqual(len(returned_ids), len(set(returned_ids)))
        self.assertNotIn(other_transaction.pk, returned_ids)
        self.assertTrue(all(item["offers"] == [] for item in returned))

        from .api import _barter_payload, _barter_transactions_for

        with CaptureQueriesContext(connection) as queries:
            exchanges = list(
                _barter_transactions_for(self.requester, self.owner.pk)[:50]
            )
            serialized = [_barter_payload(exchange) for exchange in exchanges]
        self.assertEqual(len(serialized), 50)
        self.assertEqual(len(queries), 4)

        unrelated_client = self.clients[self.other.pk][0]
        unrelated = unrelated_client.get(
            f"{endpoint}?participant_id={self.owner.pk}"
        ).json()
        self.assertEqual(
            [item["id"] for item in unrelated["items"]], [other_transaction.pk]
        )

    def test_barter_activity_joins_messages_inbox_and_unread_badges(self):
        created = self.post(
            self.requester,
            f"/api/market/barters/{self.target.pk}",
            {"offered_listing_id": self.offer.pk},
        )
        self.assertEqual(created.status_code, 201, created.content)
        exchange_id = created.json()["id"]
        event_id = created.json()["events"][0]["id"]

        sent = self.post(
            self.requester,
            f"/api/market/barters/{exchange_id}/messages",
            {"body": "¿Te sirve la guitarra?"},
        )
        self.assertEqual(sent.status_code, 201, sent.content)
        message_id = sent.json()["id"]

        inbox = self.clients[self.owner.pk][0].get("/api/market/messages/conversations")
        self.assertEqual(inbox.status_code, 200, inbox.content)
        self.assertEqual(len(inbox.json()), 1)
        row = inbox.json()[0]
        self.assertEqual(row["participant_id"], self.requester.pk)
        self.assertIsNone(row["last_message"])
        self.assertEqual(row["last_activity_kind"], "barter")
        self.assertEqual(row["last_activity_listing_title"], "Bicycle")
        self.assertEqual(row["unread_count"], 2)

        count = self.clients[self.owner.pk][0].get("/api/market/unread-count")
        self.assertEqual(count.json()["messages"], 2)
        thread = self.clients[self.owner.pk][0].get(
            f"/api/market/barters?participant_id={self.requester.pk}"
        )
        self.assertEqual(len(thread.json()), 1)
        self.assertEqual(thread.json()[0]["messages"][0]["read_at"], None)

        self.assertEqual(
            self.put(
                self.owner,
                f"/api/market/barters/messages/{message_id}/read",
            ).status_code,
            200,
        )
        self.assertEqual(
            self.put(
                self.other,
                f"/api/market/barters/events/{event_id}/read",
            ).status_code,
            404,
        )
        self.assertEqual(
            self.clients[self.owner.pk][0]
            .get("/api/market/unread-count")
            .json()["messages"],
            1,
        )
        self.assertEqual(
            self.put(
                self.owner,
                f"/api/market/barters/events/{event_id}/read",
            ).status_code,
            200,
        )
        self.assertEqual(
            self.clients[self.owner.pk][0]
            .get("/api/market/unread-count")
            .json()["messages"],
            0,
        )
        self.assertEqual(
            self.put(
                self.other,
                f"/api/market/barters/messages/{message_id}/read",
            ).status_code,
            404,
        )

    def test_contact_pages_merge_large_barter_history_with_message_activity(self):
        contacts = [
            User(
                username=f"bartercontact{index}",
                email=f"bartercontact{index}@example.test",
                first_name=f"Contact {index}",
                password="!",
            )
            for index in range(105)
        ]
        User.objects.bulk_create(contacts)
        contacts = list(
            User.objects.filter(username__startswith="bartercontact").order_by(
                "username"
            )
        )
        now = timezone.now()
        transactions = [
            BarterTransaction(
                requester=contact,
                listing_owner=self.owner,
                target_title=f"Target {index}",
                updated_at=now - timedelta(minutes=index + 1),
            )
            for index, contact in enumerate(contacts)
        ]
        BarterTransaction.objects.bulk_create(transactions)
        for index, exchange in enumerate(transactions):
            exchange.updated_at = now - timedelta(minutes=index + 1)
        BarterTransaction.objects.bulk_update(transactions, ["updated_at"])
        duplicate = BarterTransaction.objects.create(
            requester=contacts[0],
            listing_owner=self.owner,
            target_title="Older target",
        )
        BarterMessage.objects.create(
            transaction=transactions[0],
            sender=contacts[0],
            body="Oferta enviada",
        )
        BarterEvent.objects.create(
            transaction=duplicate,
            actor=contacts[0],
            actor_name=contacts[0].get_full_name(),
            action=BarterEvent.Action.COUNTEROFFER,
            to_status=BarterTransaction.Status.PENDING,
        )
        ListingMessage.objects.create(
            listing=None,
            listing_title="",
            sender=contacts[0],
            recipient=self.owner,
            body="Consulta general",
        )

        client = self.clients[self.owner.pk][0]
        with CaptureQueriesContext(connection) as captured:
            first_page = client.get(
                "/api/market/messages/conversation-list?limit=50&offset=0"
            )
        barter_group_query = next(
            query["sql"]
            for query in captured
            if "listings_bartertransaction" in query["sql"]
            and "GROUP BY" in query["sql"].upper()
        )
        self.assertIn("LIMIT 51", barter_group_query.upper())
        pages = [
            first_page,
            *[
                client.get(
                    f"/api/market/messages/conversation-list?limit=50&offset={offset}"
                )
                for offset in (50, 100)
            ],
        ]
        self.assertTrue(all(page.status_code == 200 for page in pages))
        rows = [row for page in pages for row in page.json()["items"]]
        self.assertEqual(len(rows), 105)
        self.assertEqual(
            {row["participant_id"] for row in rows},
            {contact.pk for contact in contacts},
        )
        activity_order = [
            (parse_datetime(row["last_activity_at"]), row["participant_id"])
            for row in rows
        ]
        inversions = [
            (index, previous, current)
            for index, (previous, current) in enumerate(
                zip(activity_order, activity_order[1:], strict=False)
            )
            if previous < current
        ]
        self.assertFalse(inversions, inversions[:5])
        self.assertEqual(rows[0]["participant_id"], contacts[0].pk)
        self.assertEqual(rows[0]["last_activity_kind"], "listing")
        self.assertEqual(rows[0]["unread_count"], 3)
        self.assertEqual(
            [page.json()["has_more"] for page in pages], [True, True, False]
        )

    def test_counteroffer_is_audited_and_requires_bilateral_confirmation(self):
        for listing in (self.target, self.counter):
            listing.fulfillment_mode = Listing.FulfillmentMode.ONE_TIME
            listing.save(update_fields=["fulfillment_mode"])
        response = self.post(
            self.requester,
            f"/api/market/barters/{self.target.pk}",
            {"offered_listing_id": self.offer.pk},
        )
        self.assertEqual(response.status_code, 201, response.content)
        exchange_id = response.json()["id"]
        self.assertEqual(
            [event["action"] for event in response.json()["events"]],
            ["offer_created"],
        )
        response = self.post(
            self.owner,
            f"/api/market/barters/{exchange_id}/offers",
            {"offered_listing_id": self.counter.pk},
        )
        self.assertEqual(response.status_code, 200, response.content)
        offers = response.json()["offers"]
        self.assertEqual(
            [offer["status"] for offer in offers], ["superseded", "pending"]
        )
        self.assertEqual(
            [event["action"] for event in response.json()["events"]],
            ["offer_created", "counteroffer"],
        )
        response = self.post(
            self.requester, f"/api/market/barters/{exchange_id}/actions/accept"
        )
        self.assertEqual(response.json()["status"], "accepted")
        self.assertEqual(response.json()["events"][-1]["action"], "accepted")
        self.assertTrue(BarterTransaction.objects.get(pk=exchange_id).listings_reserved)
        for listing in (self.target, self.counter):
            listing.refresh_from_db()
            self.assertEqual(
                listing.transaction_state, Listing.TransactionState.RESERVED
            )
        self.offer.refresh_from_db()
        self.assertEqual(
            self.offer.transaction_state, Listing.TransactionState.AVAILABLE
        )
        response = self.post(
            self.requester, f"/api/market/barters/{exchange_id}/actions/confirm"
        )
        self.assertEqual(response.json()["status"], "accepted")
        self.assertTrue(response.json()["requester_confirmed"])
        self.assertEqual(
            response.json()["events"][-1]["action"], "completion_confirmed"
        )
        self.assertEqual(
            self.post(
                self.requester,
                f"/api/market/barters/{exchange_id}/actions/confirm",
            ).status_code,
            400,
        )
        response = self.post(
            self.owner, f"/api/market/barters/{exchange_id}/actions/confirm"
        )
        self.assertEqual(response.json()["status"], "completed")
        events = response.json()["events"]
        self.assertEqual(events[-1]["to_status"], "completed")
        self.assertEqual(events[-1]["actor_id"], self.owner.pk)
        self.assertFalse(
            BarterTransaction.objects.get(pk=exchange_id).listings_reserved
        )
        for listing in (self.target, self.counter):
            listing.refresh_from_db()
            self.assertEqual(listing.transaction_state, Listing.TransactionState.SOLD)
        self.offer.refresh_from_db()
        self.assertEqual(
            self.offer.transaction_state, Listing.TransactionState.AVAILABLE
        )
        self.assertEqual(
            BarterEvent.objects.filter(transaction_id=exchange_id).count(), 5
        )
        self.assertEqual(
            BarterTransaction.objects.get(pk=exchange_id).offers.count(), 2
        )

    def test_only_participants_act_and_cannot_offer_another_members_listing(self):
        created = self.post(
            self.requester,
            f"/api/market/barters/{self.target.pk}",
            {"offered_listing_id": self.offer.pk},
        )
        exchange_id = created.json()["id"]
        self.assertEqual(
            self.clients[self.other.pk][0].get("/api/market/barters").json(), []
        )
        response = self.post(
            self.other, f"/api/market/barters/{exchange_id}/actions/cancel"
        )
        self.assertEqual(response.status_code, 404)
        response = self.post(
            self.owner,
            f"/api/market/barters/{exchange_id}/offers",
            {"offered_listing_id": self.offer.pk},
        )
        self.assertEqual(response.status_code, 400)
        response = self.post(
            self.other, f"/api/market/barters/{exchange_id}/messages", {"body": "hello"}
        )
        self.assertEqual(response.status_code, 404)
        cancelled = self.post(
            self.owner, f"/api/market/barters/{exchange_id}/actions/cancel"
        )
        self.assertEqual(cancelled.status_code, 200)
        self.assertEqual(cancelled.json()["events"][-1]["action"], "cancelled")
        self.assertEqual(cancelled.json()["events"][-1]["actor_id"], self.owner.pk)

    def test_rejection_is_attributed_and_records_the_status_transition(self):
        created = self.post(
            self.requester,
            f"/api/market/barters/{self.target.pk}",
            {"offered_listing_id": self.offer.pk},
        )
        exchange_id = created.json()["id"]
        rejected = self.post(
            self.owner, f"/api/market/barters/{exchange_id}/actions/reject"
        )
        self.assertEqual(rejected.status_code, 200)
        self.assertEqual(rejected.json()["status"], "rejected")
        event = rejected.json()["events"][-1]
        self.assertEqual(event["action"], "rejected")
        self.assertEqual(event["from_status"], "pending")
        self.assertEqual(event["to_status"], "rejected")
        self.assertEqual(event["actor_id"], self.owner.pk)

    def test_cash_only_target_and_own_listing_are_refused(self):
        cash = Listing.objects.create(
            owner=self.owner,
            title="Cash",
            category="home",
            mode="pesos",
            price=1,
            availability="now",
        )
        self.assertEqual(
            self.post(
                self.requester,
                f"/api/market/barters/{cash.pk}",
                {"offered_listing_id": self.offer.pk},
            ).status_code,
            400,
        )
        self.assertEqual(
            self.post(
                self.owner,
                f"/api/market/barters/{self.target.pk}",
                {"offered_listing_id": self.counter.pk},
            ).status_code,
            400,
        )

    def test_offer_picker_returns_only_the_members_published_listing_titles(self):
        Listing.objects.create(
            owner=self.requester,
            title="Hidden",
            category="home",
            mode="trueque",
            availability="now",
            is_published=False,
        )
        response = self.clients[self.requester.pk][0].get("/api/market/barter-listings")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response["Cache-Control"], "private, no-store")
        self.assertEqual(response.json(), [{"id": self.offer.pk, "title": "Guitar"}])

    @override_settings(LIMEN_BARTER_MESSAGES_PER_HOUR=1)
    def test_barter_messages_have_a_configurable_hourly_limit(self):
        created = self.post(
            self.requester,
            f"/api/market/barters/{self.target.pk}",
            {"offered_listing_id": self.offer.pk},
        )
        exchange_id = created.json()["id"]
        url = f"/api/market/barters/{exchange_id}/messages"
        first = self.post(self.requester, url, {"body": "First message"})
        second = self.post(self.requester, url, {"body": "Second message"})
        self.assertEqual(first.status_code, 201, first.content)
        self.assertEqual(second.status_code, 429)


@skipUnless(
    connection.vendor == "postgresql",
    "row-lock concurrency is PostgreSQL-specific",
)
class BarterReservationConcurrencyTests(TransactionTestCase):
    def setUp(self):
        self.owner = User.objects.create_user("barter-owner", "owner@example.test")
        self.requesters = [
            User.objects.create_user(f"barter-requester-{i}", f"r{i}@example.test")
            for i in range(2)
        ]
        self.target = Listing.objects.create(
            owner=self.owner,
            title="One-time tool",
            category="home",
            mode=Listing.Mode.TRUEQUE,
            availability=Listing.Availability.NOW,
            fulfillment_mode=Listing.FulfillmentMode.ONE_TIME,
        )
        self.offers = [
            Listing.objects.create(
                owner=requester,
                title=f"Counter item {i}",
                category="home",
                mode=Listing.Mode.TRUEQUE,
                availability=Listing.Availability.NOW,
                fulfillment_mode=Listing.FulfillmentMode.ONE_TIME,
            )
            for i, requester in enumerate(self.requesters)
        ]
        owner_client = Client()
        force_sign_in(owner_client, self.owner)
        self.owner_session = owner_client.cookies["sessionid"].value
        self.exchange_ids = []
        for requester, offered in zip(self.requesters, self.offers, strict=True):
            client = Client()
            force_sign_in(client, requester)
            response = client.post(
                f"/api/market/barters/{self.target.pk}",
                data=json.dumps({"offered_listing_id": offered.pk}),
                content_type="application/json",
            )
            self.assertEqual(response.status_code, 201, response.content)
            self.exchange_ids.append(response.json()["id"])

    def test_parallel_acceptance_reserves_a_one_time_listing_once(self):
        barrier = Barrier(len(self.exchange_ids))

        def accept(exchange_id):
            close_old_connections()
            try:
                client = Client()
                client.cookies["sessionid"] = self.owner_session
                barrier.wait(timeout=5)
                response = client.post(
                    f"/api/market/barters/{exchange_id}/actions/accept",
                    data="{}",
                    content_type="application/json",
                )
                return response.status_code, response.json()
            finally:
                close_old_connections()

        with ThreadPoolExecutor(max_workers=len(self.exchange_ids)) as pool:
            results = list(pool.map(accept, self.exchange_ids))

        self.assertCountEqual([status for status, _ in results], [200, 400])
        conflict = next(body for status, body in results if status == 400)
        self.assertEqual(conflict["detail"], "barter_listing_unavailable")
        accepted = BarterTransaction.objects.get(
            target_listing=self.target,
            status=BarterTransaction.Status.ACCEPTED,
        )
        pending = BarterTransaction.objects.get(
            target_listing=self.target,
            status=BarterTransaction.Status.PENDING,
        )
        accepted_offer = accepted.offers.get(status=BarterOffer.Status.ACCEPTED)
        self.target.refresh_from_db()
        accepted_offer.offered_listing.refresh_from_db()
        self.assertEqual(
            self.target.transaction_state, Listing.TransactionState.RESERVED
        )
        self.assertEqual(
            accepted_offer.offered_listing.transaction_state,
            Listing.TransactionState.RESERVED,
        )
        self.assertEqual(pending.offers.get().status, BarterOffer.Status.PENDING)
        rejected_offer = pending.offers.get().offered_listing
        rejected_offer.refresh_from_db()
        self.assertEqual(
            rejected_offer.transaction_state, Listing.TransactionState.AVAILABLE
        )


class MemberBlockTests(TestCase):
    def setUp(self):
        self.owner = User.objects.create_user(
            "block-owner", "block-owner@example.test", "x"
        )
        self.member = User.objects.create_user(
            "block-member", "block-member@example.test", "x"
        )
        self.owner_client = Client()
        self.member_client = Client()
        force_sign_in(self.owner_client, self.owner)
        force_sign_in(self.member_client, self.member)
        self.listing = Listing.objects.create(
            owner=self.owner,
            title="Tool to exchange",
            category="home",
            mode=Listing.Mode.TRUEQUE,
            availability=Listing.Availability.NOW,
        )
        self.member_listing = Listing.objects.create(
            owner=self.member,
            title="Member offer",
            category="home",
            mode=Listing.Mode.TRUEQUE,
            availability=Listing.Availability.NOW,
        )
        self.need = MarketNeed.objects.create(
            owner=self.owner,
            title="Need food",
            category="food",
            expires_at=timezone.now() + timedelta(days=2),
        )
        self.capacity = MemberCapacity.objects.create(
            owner=self.member, title="Can supply food", category="food"
        )

    def test_member_manages_only_their_own_reversible_blocks(self):
        url = f"/api/market/blocks/{self.member.pk}"
        anonymous = Client()
        self.assertEqual(anonymous.get("/api/market/blocks").status_code, 401)
        self.assertEqual(
            self.owner_client.put(f"/api/market/blocks/{self.owner.pk}").status_code,
            400,
        )
        self.assertEqual(
            self.owner_client.put("/api/market/blocks/999999").status_code, 404
        )
        self.assertEqual(self.owner_client.put(url).json(), {"blocked": True})
        self.assertEqual(self.owner_client.put(url).json(), {"blocked": True})
        page = self.owner_client.get("/api/market/blocks")
        self.assertEqual(page.headers["Cache-Control"], "private, no-store")
        self.assertEqual(
            [item["blocked_id"] for item in page.json()["items"]], [self.member.pk]
        )
        self.assertEqual(
            self.member_client.get(f"/api/market/blocks/{self.owner.pk}").json(),
            {"blocked": False},
        )
        self.assertEqual(
            self.member_client.get("/api/market/blocks").json()["items"], []
        )
        self.assertEqual(self.owner_client.delete(url).json(), {"blocked": False})
        self.assertEqual(self.owner_client.delete(url).json(), {"blocked": False})

    def test_blocks_stop_contact_and_matching_until_the_member_unblocks(self):
        self.assertEqual(matching.notify_need(self.need), 1)
        self.assertTrue(
            OpportunityNotice.objects.filter(
                need=self.need, recipient=self.member
            ).exists()
        )

        self.assertEqual(
            self.owner_client.put(f"/api/market/blocks/{self.member.pk}").status_code,
            200,
        )
        self.assertFalse(
            OpportunityNotice.objects.filter(
                need=self.need, recipient=self.member
            ).exists()
        )
        offered_for_need = Listing.objects.create(
            owner=self.member,
            title="Food offer",
            category="food",
            mode=Listing.Mode.PESOS,
            price="100",
            availability=Listing.Availability.NOW,
        )
        self.assertEqual(matching.notify_listing(offered_for_need), 0)
        self.assertEqual(matching.notify_need(self.need), 0)
        self.assertEqual(
            self.member_client.post(
                f"/api/market/messages/{self.listing.pk}",
                data=json.dumps({"body": "Contact"}),
                content_type="application/json",
            ).status_code,
            404,
        )
        self.assertEqual(
            self.member_client.post(
                f"/api/market/barters/{self.listing.pk}",
                data=json.dumps({"offered_listing_id": self.member_listing.pk}),
                content_type="application/json",
            ).status_code,
            404,
        )

        self.owner_client.delete(f"/api/market/blocks/{self.member.pk}")
        self.assertEqual(matching.notify_need(self.need), 1)
        self.assertEqual(matching.notify_listing(offered_for_need), 1)
        self.member_client.get("/api/market/opportunities")
        reply = self.member_client.post(
            f"/api/market/needs/{self.need.pk}/messages",
            data=json.dumps({"body": "I can help"}),
            content_type="application/json",
        )
        self.assertEqual(reply.status_code, 201, reply.content)


class MessageReportTests(TestCase):
    def setUp(self):
        self.sender = User.objects.create_user(
            "msg-sender", "sender@example.test", "x", first_name="Sender"
        )
        self.recipient = User.objects.create_user(
            "msg-recipient", "recipient@example.test", "x", first_name="Recipient"
        )
        self.admin = User.objects.create_superuser(
            "msg-admin", "msg-admin@example.test", password="x"
        )
        self.listing = Listing.objects.create(owner=self.sender, title="Listing")
        self.message = ListingMessage.objects.create(
            listing=self.listing,
            listing_title=self.listing.title,
            sender=self.sender,
            recipient=self.recipient,
            body="Private message content",
        )
        self.exchange = BarterTransaction.objects.create(
            target_listing=self.listing,
            target_title=self.listing.title,
            requester=self.recipient,
            listing_owner=self.sender,
        )
        self.barter_message = BarterMessage.objects.create(
            transaction=self.exchange, sender=self.recipient, body="Barter content"
        )
        self.need = MarketNeed.objects.create(
            owner=self.sender,
            title="Need",
            category="food",
            expires_at=timezone.now() + timedelta(days=1),
        )
        self.opportunity_message = OpportunityMessage.objects.create(
            need=self.need,
            sender=self.recipient,
            recipient=self.sender,
            body="Opportunity content",
        )
        OpportunityNotice.objects.create(need=self.need, recipient=self.recipient)
        self.clients = {}
        for user in (self.sender, self.recipient, self.admin):
            client = Client(enforce_csrf_checks=True)
            force_sign_in(client, user)
            client.get("/api/auth/csrf")
            self.clients[user.pk] = (client, client.cookies["csrftoken"].value)

    def post(self, user, path, data):
        client, token = self.clients[user.pk]
        return client.post(
            path,
            data=json.dumps(data),
            content_type="application/json",
            HTTP_X_CSRFTOKEN=token,
        )

    def test_participant_can_report_and_admin_can_hide_or_restore_message(self):
        url = f"/api/market/messages/{self.message.pk}/reports"
        response = self.post(self.recipient, url, {"reason": "privacy"})
        self.assertEqual(response.status_code, 201, response.content)
        self.assertEqual(
            self.post(self.recipient, url, {"reason": "privacy"}).status_code, 409
        )
        anonymous = Client()
        self.assertEqual(
            anonymous.get("/api/market/message-reports/admin").status_code, 401
        )
        admin_client, _ = self.clients[self.admin.pk]
        queue = admin_client.get("/api/market/message-reports/admin")
        self.assertEqual(queue.status_code, 200, queue.content)
        self.assertEqual(queue.headers["Cache-Control"], "private, no-store")
        self.assertEqual(
            queue.json()["items"][0]["message_body"], "Private message content"
        )
        report_id = response.json()["id"]
        self.assertEqual(
            self.post(
                self.admin,
                f"/api/market/message-reports/{report_id}/admin",
                {"action": "hide"},
            ).status_code,
            200,
        )
        self.message.refresh_from_db()
        self.assertTrue(self.message.is_hidden)
        self.assertEqual(admin_client.get("/api/market/messages").json(), [])
        self.assertEqual(
            self.post(
                self.admin,
                f"/api/market/message-reports/{report_id}/admin",
                {"action": "restore"},
            ).status_code,
            200,
        )
        self.message.refresh_from_db()
        self.assertFalse(self.message.is_hidden)

    def test_nonparticipant_cannot_report_and_member_cannot_moderate(self):
        outsider = User.objects.create_user(
            "msg-outsider", "outsider@example.test", "x"
        )
        client = Client()
        force_sign_in(client, outsider)
        self.assertEqual(
            client.post(
                f"/api/market/messages/{self.message.pk}/reports",
                {"reason": "spam"},
                content_type="application/json",
            ).status_code,
            404,
        )
        response = self.post(
            self.recipient,
            f"/api/market/messages/{self.message.pk}/reports",
            {"reason": "spam"},
        )
        self.assertEqual(response.status_code, 201)
        self.assertEqual(
            self.post(
                self.recipient,
                f"/api/market/message-reports/{response.json()['id']}/admin",
                {"action": "hide"},
            ).status_code,
            401,
        )

    def test_barter_and_opportunity_messages_use_the_same_private_moderation(self):
        barter = self.post(
            self.sender,
            f"/api/market/barters/messages/{self.barter_message.pk}/reports",
            {"reason": "spam", "details": "Barter report"},
        )
        opportunity = self.post(
            self.sender,
            f"/api/market/opportunity-messages/{self.opportunity_message.pk}/reports",
            {"reason": "privacy"},
        )
        self.assertEqual(barter.status_code, 201, barter.content)
        self.assertEqual(barter.json()["target_type"], "barter")
        self.assertEqual(opportunity.status_code, 201, opportunity.content)
        self.assertEqual(opportunity.json()["target_type"], "opportunity")

        admin, _ = self.clients[self.admin.pk]
        queue = admin.get("/api/market/message-reports/admin")
        self.assertEqual(queue.status_code, 200, queue.content)
        reports = {item["target_type"]: item for item in queue.json()["items"]}
        self.assertEqual(reports["barter"]["message_body"], "Barter content")
        self.assertEqual(reports["opportunity"]["message_body"], "Opportunity content")

        for report in (barter.json(), opportunity.json()):
            response = self.post(
                self.admin,
                f"/api/market/message-reports/{report['id']}/admin",
                {"action": "hide"},
            )
            self.assertEqual(response.status_code, 200, response.content)
        self.barter_message.refresh_from_db()
        self.opportunity_message.refresh_from_db()
        self.assertTrue(self.barter_message.is_hidden)
        self.assertTrue(self.opportunity_message.is_hidden)
        requester_client, _ = self.clients[self.recipient.pk]
        barter_inbox = requester_client.get("/api/market/barters")
        self.assertEqual(barter_inbox.headers["Cache-Control"], "private, no-store")
        self.assertEqual(barter_inbox.json()[0]["messages"], [])
        self.assertEqual(
            requester_client.get(f"/api/market/needs/{self.need.pk}/messages").json(),
            [],
        )

    def test_member_report_history_merges_listing_and_private_message_reports(self):
        message_report = self.post(
            self.recipient,
            f"/api/market/messages/{self.message.pk}/reports",
            {"reason": "other"},
        )
        listing = Listing.objects.create(owner=self.sender, title="Second listing")
        listing_report = self.post(
            self.recipient,
            f"/api/market/listings/{listing.pk}/reports",
            {"reason": "privacy"},
        )
        self.assertEqual(message_report.status_code, 201)
        self.assertEqual(listing_report.status_code, 201)

        client, _ = self.clients[self.recipient.pk]
        first = client.get("/api/market/my-reports?limit=1").json()
        second = client.get("/api/market/my-reports?limit=1&offset=1").json()
        self.assertEqual(first["next_offset"], 1)
        self.assertIsNone(second["next_offset"])
        items = first["items"] + second["items"]
        self.assertEqual(
            {item["target_type"] for item in items}, {"listing", "message"}
        )
        message_item = next(item for item in items if item["target_type"] == "message")
        self.assertEqual(message_item["message_type"], "listing")
        self.assertNotIn("message_body", message_item)


class ListingReportTests(TestCase):
    def setUp(self):
        self.owner = User.objects.create_user(
            "report-owner", "owner-report@example.test", "x", first_name="Owner"
        )
        self.reporter = User.objects.create_user(
            "reporter", "reporter@example.test", "x", first_name="Reporter"
        )
        self.admin = User.objects.create_superuser(
            "moderator", "moderator@example.test", password="x"
        )
        self.listing = Listing.objects.create(
            owner=self.owner,
            title="Questionable listing",
            category="home",
            mode="trueque",
            availability="now",
        )
        self.clients = {}
        for user in (self.owner, self.reporter, self.admin):
            client = Client(enforce_csrf_checks=True)
            force_sign_in(client, user)
            client.get("/api/auth/csrf")
            self.clients[user.pk] = (client, client.cookies["csrftoken"].value)

    def post(self, user, path, data):
        client, token = self.clients[user.pk]
        return client.post(
            path,
            data=json.dumps(data),
            content_type="application/json",
            HTTP_X_CSRFTOKEN=token,
        )

    def test_member_can_report_once_and_cannot_report_own_or_hidden_listing(self):
        url = f"/api/market/listings/{self.listing.pk}/reports"
        payload = {"reason": "privacy", "details": "This reveals an address."}
        response = self.post(self.reporter, url, payload)
        self.assertEqual(response.status_code, 201, response.content)
        self.assertEqual(response.json()["status"], "open")
        self.assertEqual(self.post(self.reporter, url, payload).status_code, 409)
        self.assertEqual(self.post(self.owner, url, payload).status_code, 400)
        Listing.objects.filter(pk=self.listing.pk).update(is_published=False)
        self.assertEqual(self.post(self.reporter, url, payload).status_code, 404)

    def test_members_can_only_read_their_own_paginated_report_status(self):
        second = Listing.objects.create(
            owner=self.owner,
            title="Another listing",
            category="home",
            mode="trueque",
            availability="now",
        )
        third = Listing.objects.create(
            owner=self.admin,
            title="Admin listing",
            category="home",
            mode="trueque",
            availability="now",
        )
        first_report = self.post(
            self.reporter,
            f"/api/market/listings/{self.listing.pk}/reports",
            {"reason": "privacy", "details": "My own details."},
        ).json()
        second_report = self.post(
            self.reporter,
            f"/api/market/listings/{second.pk}/reports",
            {"reason": "spam"},
        ).json()
        self.post(
            self.owner,
            f"/api/market/listings/{third.pk}/reports",
            {"reason": "other"},
        )

        own = self.clients[self.reporter.pk][0]
        anonymous = Client()
        self.assertEqual(anonymous.get("/api/market/my-reports").status_code, 401)
        page_response = own.get("/api/market/my-reports?limit=1")
        self.assertEqual(page_response.headers["Cache-Control"], "private, no-store")
        page = page_response.json()
        self.assertEqual(page["next_offset"], 1)
        self.assertEqual(len(page["items"]), 1)
        self.assertEqual(page["items"][0]["id"], second_report["id"])
        self.assertNotIn("reporter_id", page["items"][0])
        self.assertNotIn("listing_owner_name", page["items"][0])
        self.assertNotIn("reviews", page["items"][0])
        self.assertNotIn("lng", page["items"][0])

        second_page = own.get("/api/market/my-reports?limit=1&offset=1").json()
        self.assertIsNone(second_page["next_offset"])
        self.assertEqual(second_page["items"][0]["id"], first_report["id"])

        self.post(
            self.admin,
            f"/api/market/reports/{first_report['id']}/admin",
            {"action": "dismiss"},
        )
        updated = own.get("/api/market/my-reports?limit=1&offset=1").json()
        self.assertEqual(updated["items"][0]["status"], "dismissed")
        self.assertIsNotNone(updated["items"][0]["reviewed_at"])

    @override_settings(LIMEN_LISTING_REPORTS_PER_DAY=1)
    def test_report_submissions_are_rate_limited_per_member(self):
        other = Listing.objects.create(
            owner=self.owner,
            title="Second listing",
            category="home",
            mode="trueque",
            availability="now",
        )
        one = self.post(
            self.reporter,
            f"/api/market/listings/{self.listing.pk}/reports",
            {"reason": "spam"},
        )
        two = self.post(
            self.reporter,
            f"/api/market/listings/{other.pk}/reports",
            {"reason": "spam"},
        )
        self.assertEqual(one.status_code, 201)
        self.assertEqual(two.status_code, 429)

    def test_only_superusers_review_and_hide_or_dismiss_reports(self):
        created = self.post(
            self.reporter,
            f"/api/market/listings/{self.listing.pk}/reports",
            {"reason": "misleading", "details": "Claim doesn't match the photo."},
        )
        report_id = created.json()["id"]
        self.assertEqual(
            self.clients[self.reporter.pk][0]
            .get("/api/market/reports/admin")
            .status_code,
            401,
        )
        client, token = self.clients[self.admin.pk]
        queue = client.get("/api/market/reports/admin")
        self.assertEqual(queue.status_code, 200)
        self.assertEqual(queue["Cache-Control"], "private, no-store")
        self.assertEqual(
            queue.json()["items"][0]["listing_title"], "Questionable listing"
        )
        reviewed = self.post(
            self.admin,
            f"/api/market/reports/{report_id}/admin",
            {"action": "hide"},
        )
        self.assertEqual(reviewed.json()["status"], "actioned")
        self.assertEqual(reviewed.json()["reviewer"], "moderator")
        self.listing.refresh_from_db()
        self.assertFalse(self.listing.is_published)
        report = ListingReport.objects.get(pk=report_id)
        self.assertIsNotNone(report.reviewed_at)
        self.assertTrue(report.listing_hidden_by_report)
        restored = self.post(
            self.admin,
            f"/api/market/reports/{report_id}/admin",
            {"action": "restore"},
        )
        self.assertEqual(restored.json()["status"], "restored")
        self.assertEqual(
            [review["action"] for review in restored.json()["reviews"]],
            ["hide", "restore"],
        )
        self.listing.refresh_from_db()
        self.assertTrue(self.listing.is_published)

    def test_report_can_be_dismissed_and_invalid_actions_are_rejected(self):
        created = self.post(
            self.reporter,
            f"/api/market/listings/{self.listing.pk}/reports",
            {"reason": "other"},
        )
        report_id = created.json()["id"]
        invalid = self.post(
            self.admin,
            f"/api/market/reports/{report_id}/admin",
            {"action": "delete"},
        )
        self.assertEqual(invalid.status_code, 400)
        dismissed = self.post(
            self.admin,
            f"/api/market/reports/{report_id}/admin",
            {"action": "dismiss"},
        )
        self.assertEqual(dismissed.json()["status"], "dismissed")
        self.assertEqual(
            self.post(
                self.admin,
                f"/api/market/reports/{report_id}/admin",
                {"action": "hide"},
            ).status_code,
            400,
        )

    def test_restore_does_not_republish_a_listing_hidden_before_review(self):
        Listing.objects.filter(pk=self.listing.pk).update(is_published=False)
        ListingReport.objects.create(
            listing=self.listing,
            listing_id_snapshot=self.listing.pk,
            listing_title=self.listing.title,
            listing_owner_name="Owner",
            reporter=self.reporter,
            reason=ListingReport.Reason.SPAM,
        )
        report = ListingReport.objects.get()
        hidden = self.post(
            self.admin,
            f"/api/market/reports/{report.pk}/admin",
            {"action": "hide"},
        )
        self.assertFalse(hidden.json()["listing_hidden_by_report"])
        self.assertEqual(
            self.post(
                self.admin,
                f"/api/market/reports/{report.pk}/admin",
                {"action": "restore"},
            ).status_code,
            400,
        )
        self.listing.refresh_from_db()
        self.assertFalse(self.listing.is_published)

    def test_moderation_queue_has_server_pagination(self):
        ListingReport.objects.bulk_create(
            [
                ListingReport(
                    listing_id_snapshot=10000 + index,
                    listing_title=f"Report {index}",
                    listing_owner_name="Owner",
                    reporter=self.reporter,
                    reason=ListingReport.Reason.OTHER,
                )
                for index in range(51)
            ]
        )
        client, _ = self.clients[self.admin.pk]
        first = client.get("/api/market/reports/admin?limit=50")
        second = client.get("/api/market/reports/admin?limit=50&offset=50")
        self.assertEqual(len(first.json()["items"]), 50)
        self.assertEqual(first.json()["next_offset"], 50)
        self.assertEqual(len(second.json()["items"]), 1)
        self.assertIsNone(second.json()["next_offset"])


class OpportunityNoticeCleanupTests(TestCase):
    def setUp(self):
        self.owner = User.objects.create_user("need-owner", "need@example.test")
        self.recipient = User.objects.create_user(
            "notice-recipient", "recipient@example.test"
        )

    def create_notice(self, *, status, expires_at, delivered=False):
        need = MarketNeed.objects.create(
            owner=self.owner,
            title=f"Need {MarketNeed.objects.count()}",
            category="food",
            status=status,
            expires_at=expires_at,
        )
        return OpportunityNotice.objects.create(
            recipient=self.recipient,
            need=need,
            delivered_at=timezone.now() if delivered else None,
        )

    def test_dry_run_and_execute_preserve_delivered_and_active_notices(self):
        now = timezone.now()
        closed = self.create_notice(
            status=MarketNeed.Status.CLOSED, expires_at=now + timedelta(days=1)
        )
        expired = self.create_notice(
            status=MarketNeed.Status.OPEN, expires_at=now - timedelta(seconds=1)
        )
        active = self.create_notice(
            status=MarketNeed.Status.OPEN, expires_at=now + timedelta(days=1)
        )
        delivered = self.create_notice(
            status=MarketNeed.Status.OPEN,
            expires_at=now - timedelta(seconds=1),
            delivered=True,
        )

        output = io.StringIO()
        call_command("cleanup_opportunity_notices", stdout=output)

        self.assertIn("Found 2 undelivered notices", output.getvalue())
        self.assertIn("Dry run: no notices deleted", output.getvalue())
        self.assertEqual(OpportunityNotice.objects.count(), 4)

        output = io.StringIO()
        call_command("cleanup_opportunity_notices", "--execute", stdout=output)

        self.assertIn("Deleted 2 undelivered notices", output.getvalue())
        self.assertFalse(OpportunityNotice.objects.filter(pk=closed.pk).exists())
        self.assertFalse(OpportunityNotice.objects.filter(pk=expired.pk).exists())
        self.assertTrue(OpportunityNotice.objects.filter(pk=active.pk).exists())
        self.assertTrue(OpportunityNotice.objects.filter(pk=delivered.pk).exists())
