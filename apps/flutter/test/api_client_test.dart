import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:limen/api/api_client.dart';

class _QueryCapture implements HttpClientAdapter {
  RequestOptions? request;

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    request = options;
    return ResponseBody.fromString(
      jsonEncode({
        'items': [],
        'total': 0,
        'limit': 24,
        'offset': 0,
        'next_offset': null,
      }),
      200,
      headers: {
        Headers.contentTypeHeader: [Headers.jsonContentType],
      },
    );
  }

  @override
  void close({bool force = false}) {}
}

void main() {
  test('searchListings sends a server-side kind filter', () async {
    final adapter = _QueryCapture();
    final dio = Dio(BaseOptions(baseUrl: 'https://limen.example'))
      ..httpClientAdapter = adapter;

    await LimenApiClient(dio).searchListings(
      city: 'mar-del-plata',
      kind: 'services',
      limit: 24,
    );

    expect(adapter.request!.path, '/api/market/listings');
    expect(adapter.request!.queryParameters['kind'], 'services');
    expect(adapter.request!.queryParameters['city'], 'mar-del-plata');
    expect(adapter.request!.queryParameters['limit'], 24);
  });
}
