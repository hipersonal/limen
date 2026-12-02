"""Bound listing multipart requests before Django stores their file parts."""

import re

from django.core.files.uploadhandler import FileUploadHandler, StopUpload
from django.http import JsonResponse

from .images import MAX_IMAGES, MAX_UPLOAD_BYTES

MAX_LISTING_FILE_BYTES = MAX_IMAGES * MAX_UPLOAD_BYTES
# Permit up to 4 MiB for form fields, boundaries and multipart headers beyond
# the maximum six image payloads.
MAX_LISTING_REQUEST_BYTES = MAX_LISTING_FILE_BYTES + 4 * 1024 * 1024
_LISTING_EDIT_PATH = re.compile(r"^/api/listings/\d+/edit$")


def _is_listing_write(path: str) -> bool:
    return path == "/api/listings" or _LISTING_EDIT_PATH.fullmatch(path) is not None


def _too_large_response():
    return JsonResponse({"detail": "listing_upload_too_large"}, status=413)


class ListingUploadSizeLimitHandler(FileUploadHandler):
    """Stop multipart file parts before their combined size exceeds 60 MiB."""

    def __init__(self, request=None):
        super().__init__(request)
        self.total_file_bytes = 0

    def receive_data_chunk(self, raw_data, start):
        self.total_file_bytes += len(raw_data)
        if self.total_file_bytes > MAX_LISTING_FILE_BYTES:
            self.request._limen_listing_upload_too_large = True
            raise StopUpload(connection_reset=False)
        return raw_data

    def file_complete(self, file_size):
        return None


class ListingUploadLimitMiddleware:
    """Apply a total request cap only to listing create/edit multipart routes."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        if request.method == "POST" and _is_listing_write(request.path_info):
            try:
                content_length = int(request.META.get("CONTENT_LENGTH", ""))
            except (TypeError, ValueError):
                content_length = None
            if (
                content_length is not None
                and content_length > MAX_LISTING_REQUEST_BYTES
            ):
                request._limen_listing_upload_too_large = True
                return _too_large_response()
            request.upload_handlers.insert(
                0, ListingUploadSizeLimitHandler(request)
            )

        response = self.get_response(request)
        if getattr(request, "_limen_listing_upload_too_large", False):
            return _too_large_response()
        return response
