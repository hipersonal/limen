import io

from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import Client, TestCase
from PIL import Image

from accounts.testing import force_sign_in

from . import images
from .models import Listing, ListingImage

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
        Image.new("RGB", (40, 20), "green").save(buffer, format="JPEG", exif=exif)
        out = images.process(buffer.getvalue())
        self.assertEqual((out.width, out.height), (20, 40))

    def test_flattens_transparency_onto_white(self):
        buffer = io.BytesIO()
        Image.new("RGBA", (8, 8), (0, 0, 0, 0)).save(buffer, format="PNG")
        out = images.process(buffer.getvalue())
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
            "price_required": form(price=""),
            "invalid_price": form(price="abc"),
            "invalid_availability": form(availability="never"),
            "description_too_long": form(description="x" * 401),
            "pickup_too_long": form(pickup="x" * 121),
            "unknown_city": form(city="atlantis"),
            "invalid_location": form(lng="10"),
        }
        for code, data in cases.items():
            with self.subTest(code):
                response = self.post(data)
                self.assertEqual(response.status_code, 400, response.content)
                self.assertEqual(response.json(), {"detail": code})
        self.assertEqual(Listing.objects.count(), 0)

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

    def test_the_feed_does_not_load_photo_bytes(self):
        with self.assertNumQueries(2):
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
