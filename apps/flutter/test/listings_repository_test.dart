import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:limen/features/publish/listings_repository.dart';
import 'package:limen/features/publish/publish_draft.dart';

/// Answers every request with a canned response and keeps what was sent.
class _Canned implements HttpClientAdapter {
  _Canned(this.status, this.body, {this.fail = false});

  final int status;
  final Object? body;
  final bool fail;
  RequestOptions? seen;

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    seen = options;
    if (fail) {
      throw DioException.connectionError(
        requestOptions: options,
        reason: 'offline',
      );
    }
    return ResponseBody.fromString(
      jsonEncode(body),
      status,
      headers: {
        Headers.contentTypeHeader: [Headers.jsonContentType],
      },
    );
  }

  @override
  void close({bool force = false}) {}
}

PublishDraft _draft() => PublishDraft(
  title: ' Pan ',
  categorySlug: 'food',
  tags: const {'bread'},
  price: '1800',
  description: 'Fresh',
  pickup: 'Mon to Sat',
  photos: [
    Uint8List.fromList([1, 2, 3]),
    Uint8List.fromList([4, 5]),
  ],
);

ListingsRepository _repo(_Canned adapter) {
  final dio = Dio(
    BaseOptions(
      baseUrl: 'https://limen.example',
      validateStatus: (status) => status != null && status < 500,
    ),
  )..httpClientAdapter = adapter;
  return ListingsRepository(dio);
}

void main() {
  group('publish draft photos', () {
    Uint8List photo(int n) => Uint8List.fromList([n]);

    test('adds in order and stops at the server limit', () {
      final container = ProviderContainer();
      addTearDown(container.dispose);
      final notifier = container.read(publishDraftProvider.notifier);
      for (var i = 0; i < PublishDraft.photosMax + 2; i++) {
        notifier.addPhoto(photo(i));
      }
      final photos = container.read(publishDraftProvider).photos;
      expect(photos, hasLength(PublishDraft.photosMax));
      expect(photos.map((p) => p.first), [0, 1, 2, 3, 4, 5]);
    });

    test('removes a photo, and makes another the cover', () {
      final container = ProviderContainer();
      addTearDown(container.dispose);
      final notifier = container.read(publishDraftProvider.notifier)
        ..addPhoto(photo(1))
        ..addPhoto(photo(2))
        ..addPhoto(photo(3));

      notifier.makeCover(2);
      expect(container.read(publishDraftProvider).photos.map((p) => p.first), [
        3,
        1,
        2,
      ]);

      notifier.removePhoto(0);
      expect(container.read(publishDraftProvider).photos.map((p) => p.first), [
        1,
        2,
      ]);
    });

    test('reset clears them', () {
      final container = ProviderContainer();
      addTearDown(container.dispose);
      final notifier = container.read(publishDraftProvider.notifier)
        ..addPhoto(photo(1));
      notifier.reset();
      expect(container.read(publishDraftProvider).photos, isEmpty);
    });
  });

  group('ListingsRepository.publish', () {
    test('201 is success and carries the id', () async {
      final adapter = _Canned(201, {'id': 7, 'title': 'Pan'});
      final result = await _repo(adapter).publish(_draft(), city: 'example');
      expect(result, isA<PublishOk>().having((r) => r.id, 'id', 7));
    });

    test('sends the fields and one file per photo, in order', () async {
      final adapter = _Canned(201, {'id': 1});
      await _repo(adapter).publish(_draft(), city: 'example');
      final form = adapter.seen!.data as FormData;
      final fields = {for (final f in form.fields) f.key: f.value};
      expect(fields['title'], 'Pan');
      expect(fields['kind'], 'goods');
      expect(fields['category'], 'food');
      expect(fields['mode'], 'pesos');
      expect(fields['availability'], 'today');
      expect(fields['service_details'], '');
      expect(fields['city'], 'example');
      expect(form.fields.where((f) => f.key == 'tags').map((f) => f.value), [
        'bread',
      ]);
      expect(form.files.map((f) => f.key), ['photos', 'photos']);
      expect(form.files.map((f) => f.value.filename), [
        'photo-1.jpg',
        'photo-2.jpg',
      ]);
      expect(adapter.seen!.path, '/api/listings');
    });

    test('sends service kind and arrangement details', () async {
      final adapter = _Canned(201, {'id': 1});
      await _repo(adapter).publish(
        _draft().copyWith(
          kind: ListingKind.services,
          serviceDetails: 'At-home repairs by appointment',
        ),
        city: 'example',
      );
      final fields = {
        for (final f in (adapter.seen!.data as FormData).fields) f.key: f.value,
      };
      expect(fields['kind'], 'services');
      expect(fields['service_details'], 'At-home repairs by appointment');
    });

    test('401 and 403 mean there is no account to publish with', () async {
      for (final status in [401, 403]) {
        final result = await _repo(
          _Canned(status, {'detail': 'Unauthorized'}),
        ).publish(_draft(), city: 'example');
        expect(result, isA<PublishNeedsAccount>(), reason: '$status');
      }
    });

    test('400 passes the server code through', () async {
      final result = await _repo(
        _Canned(400, {'detail': 'price_required'}),
      ).publish(_draft(), city: 'example');
      expect(
        result,
        isA<PublishRefused>().having((r) => r.code, 'code', 'price_required'),
      );
    });

    test('an unreachable server and a 5xx are both "unreachable"', () async {
      final offline = await _repo(
        _Canned(0, null, fail: true),
      ).publish(_draft(), city: 'example');
      expect(offline, isA<PublishUnreachable>());
      final broken = await _repo(
        _Canned(500, {'detail': 'boom'}),
      ).publish(_draft(), city: 'example');
      expect(broken, isA<PublishUnreachable>());
    });
  });
}
