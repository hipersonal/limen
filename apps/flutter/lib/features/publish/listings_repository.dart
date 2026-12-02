import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../api/dio_provider.dart';
import 'publish_draft.dart';

/// What came back from a publish attempt.
///
/// A sealed result rather than exceptions: every outcome here is expected
/// (nobody is signed in, the server refused a field), and the screen switches
/// on it to pick the right line of copy.
sealed class PublishResult {
  const PublishResult();
}

class PublishOk extends PublishResult {
  const PublishOk(this.id);
  final int id;
}

/// 401 or 403: the request carried no usable session.
///
/// Expected today. The API authenticates with a session cookie plus CSRF, and
/// the app has no sign-in yet (see the note on [dioProvider]), so until token
/// auth lands the server will refuse every publish from here. The request is
/// still made, so the day that lands this works unchanged.
class PublishNeedsAccount extends PublishResult {
  const PublishNeedsAccount();
}

/// The server refused the listing; [code] is its `detail`, e.g.
/// `price_required` or `too_many_images`.
class PublishRefused extends PublishResult {
  const PublishRefused(this.code);
  final String code;
}

/// Nothing usable came back: offline, timed out, or a server error.
class PublishUnreachable extends PublishResult {
  const PublishUnreachable();
}

/// Posts a finished [PublishDraft] to `POST /api/listings`.
///
/// Hand-written rather than generated: the generated client has no multipart
/// support, and a listing is form fields plus photo files in one request (so a
/// failed upload never leaves half a listing behind).
class ListingsRepository {
  ListingsRepository(this._dio);

  final Dio _dio;

  Future<PublishResult> publish(
    PublishDraft draft, {
    required String city,
  }) async {
    final form = FormData();
    void field(String name, String value) =>
        form.fields.add(MapEntry(name, value));

    field('title', draft.title.trim());
    field('kind', draft.kind.name);
    field('category', draft.categorySlug ?? '');
    for (final tag in draft.tags) {
      field('tags', tag);
    }
    field('mode', draft.mode.name);
    field('price', draft.price.trim());
    field('description', draft.description.trim());
    field('availability', draft.availability.name);
    field('pickup', draft.pickup.trim());
    field('service_details', draft.serviceDetails.trim());
    field('city', city);
    for (var i = 0; i < draft.photos.length; i++) {
      form.files.add(
        MapEntry(
          'photos',
          MultipartFile.fromBytes(
            Uint8List.fromList(draft.photos[i]),
            filename: 'photo-${i + 1}.jpg',
          ),
        ),
      );
    }

    try {
      final response = await _dio.post<Object?>('/api/listings', data: form);
      final status = response.statusCode ?? 0;
      final body = response.data;
      if (status == 201 && body is Map && body['id'] is int) {
        return PublishOk(body['id'] as int);
      }
      if (status == 401 || status == 403) return const PublishNeedsAccount();
      if (status == 400 && body is Map && body['detail'] is String) {
        return PublishRefused(body['detail'] as String);
      }
      return const PublishUnreachable();
    } on DioException {
      return const PublishUnreachable();
    }
  }
}

final listingsRepositoryProvider = Provider<ListingsRepository>(
  (ref) => ListingsRepository(ref.watch(dioProvider)),
);
