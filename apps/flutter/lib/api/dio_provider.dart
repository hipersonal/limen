import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../state/server_connection.dart';
import 'api_client.dart';

/// The configured [Dio] instance every request goes through.
///
/// The base URL comes from the connected server rather than the build, because
/// this app is published once and points at whichever Limen server the user
/// named. Watching the connection means Riverpod disposes and rebuilds this
/// client on a server change, invalidating everything downstream — which is
/// exactly the desired behaviour, since none of that data transfers.
///
/// Cross-cutting concerns belong here, not in the generated client — that file
/// is overwritten on every `npm run gen:api`.
///
/// Auth is deliberately absent. The API authenticates with a Django session
/// cookie plus CSRF, which works for `apps/web` only because Vite proxies
/// `/api` onto the same origin. Native builds have no useful cookie jar and a
/// Flutter web build is cross-origin, where `SESSION_COOKIE_SAMESITE = "Lax"`
/// drops the cookie. Bearer-token auth is an open backend decision; when it
/// lands, add the interceptor here.
final dioProvider = Provider<Dio>((ref) {
  final server = ref.watch(activeServerProvider);
  final dio = Dio(
    BaseOptions(
      // Empty while disconnected: the router keeps the app on the connect
      // screen until a server exists, so nothing should be requesting yet.
      baseUrl: server?.origin.toString() ?? '',
      connectTimeout: const Duration(seconds: 10),
      receiveTimeout: const Duration(seconds: 20),
      // Let the client decide how to treat non-2xx rather than throwing on
      // every 4xx — the API returns typed ErrorOut bodies worth reading.
      validateStatus: (status) => status != null && status < 500,
      headers: const {'Accept': 'application/json'},
    ),
  );

  if (kDebugMode) {
    dio.interceptors.add(
      LogInterceptor(requestBody: true, responseBody: false),
    );
  }

  ref.onDispose(dio.close);
  return dio;
});

/// Typed API surface generated from the OpenAPI schema.
final apiClientProvider = Provider<LimenApiClient>(
  (ref) => LimenApiClient(ref.watch(dioProvider)),
);
