import json

from django.core.files.uploadhandler import StopUpload
from django.http import HttpResponse
from django.test import RequestFactory, SimpleTestCase

from .upload_limits import (
    MAX_LISTING_FILE_BYTES,
    MAX_LISTING_REQUEST_BYTES,
    ListingUploadLimitMiddleware,
    ListingUploadSizeLimitHandler,
)


class ListingUploadLimitMiddlewareTests(SimpleTestCase):
    def setUp(self):
        self.factory = RequestFactory()

    def test_rejects_declared_oversized_request_before_downstream(self):
        request = self.factory.generic(
            "POST", "/api/listings", data=b"x", content_type="application/octet-stream"
        )
        request.META["CONTENT_LENGTH"] = str(MAX_LISTING_REQUEST_BYTES + 1)

        def should_not_run(_request):
            self.fail("oversized request reached Django's view stack")

        response = ListingUploadLimitMiddleware(should_not_run)(request)

        self.assertEqual(response.status_code, 413)
        self.assertEqual(
            json.loads(response.content), {"detail": "listing_upload_too_large"}
        )

    def test_counts_file_bytes_when_content_length_is_missing(self):
        request = self.factory.generic(
            "POST",
            "/api/listings",
            data=b"",
            content_type="multipart/form-data; boundary=test",
        )
        request.META.pop("CONTENT_LENGTH", None)
        observed = {}

        def simulate_multipart_parser(parsed_request):
            handler = parsed_request.upload_handlers[0]
            self.assertIsInstance(handler, ListingUploadSizeLimitHandler)
            chunk = b"x" * handler.chunk_size
            observed["chunk_size"] = handler.chunk_size
            with self.assertRaises(StopUpload):
                while True:
                    handler.receive_data_chunk(chunk, 0)
            observed["bytes"] = handler.total_file_bytes
            return HttpResponse(status=400)

        response = ListingUploadLimitMiddleware(simulate_multipart_parser)(request)

        self.assertEqual(response.status_code, 413)
        self.assertEqual(
            json.loads(response.content), {"detail": "listing_upload_too_large"}
        )
        self.assertGreater(observed["bytes"], MAX_LISTING_FILE_BYTES)
        self.assertLessEqual(
            observed["bytes"], MAX_LISTING_FILE_BYTES + observed["chunk_size"]
        )

    def test_upload_handler_is_limited_to_listing_create_and_edit(self):
        for path in (
            "/api/listings",
            "/api/listings/123/edit",
        ):
            with self.subTest(path=path):
                request = self.factory.generic(
                    "POST",
                    path,
                    data=b"",
                    content_type="multipart/form-data; boundary=test",
                )
                request.META.pop("CONTENT_LENGTH", None)
                response = ListingUploadLimitMiddleware(
                    lambda _request: HttpResponse(status=204)
                )(request)
                self.assertEqual(response.status_code, 204)
                self.assertIsInstance(
                    request.upload_handlers[0], ListingUploadSizeLimitHandler
                )

        for path in ("/api/listings/123", "/api/locality/tiles"):
            with self.subTest(path=path):
                request = self.factory.generic(
                    "POST", path, data=b"", content_type="application/octet-stream"
                )
                response = ListingUploadLimitMiddleware(
                    lambda _request: HttpResponse(status=204)
                )(request)
                self.assertEqual(response.status_code, 204)
                self.assertFalse(
                    any(
                        isinstance(handler, ListingUploadSizeLimitHandler)
                        for handler in request.upload_handlers
                    )
                )
