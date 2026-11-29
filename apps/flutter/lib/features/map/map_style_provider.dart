import 'dart:convert';

import 'package:flutter/services.dart' show rootBundle;
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../config/env.dart';
import '../../state/server_connection.dart';

/// Which generated MapLibre style to load for the active brightness.
///
/// Both files come from `npm run gen:map` — the web app's `buildMapStyle()`
/// resolved against the Limen tokens. Flutter has no CSS custom properties, so
/// the styles are baked per scheme rather than read live the way web does.
///
/// The tile source is then patched in from the connected server. The bundled
/// asset carries the build-time default literally, which would otherwise pin
/// every deployment to whatever tile host this app was compiled against —
/// wrong for a client that ships once and connects anywhere. A server running
/// its own tiles (the reason OpenFreeMap was chosen: self-hostable, keyless)
/// gets them used.
final mapStyleProvider = FutureProvider.family<String, Brightness>((
  ref,
  brightness,
) async {
  // Read before the await: watching a provider after an async gap is invalid
  // inside a FutureProvider, and leaves this future pending forever — which
  // shows up as a map stuck on its loading spinner.
  final tileUrl = ref.watch(activeServerProvider)?.tileUrl ?? Env.tileUrl;

  final name = brightness == Brightness.dark ? 'dark' : 'light';
  final raw = await rootBundle.loadString('assets/map/map-style-$name.json');

  try {
    final style = jsonDecode(raw) as Map<String, dynamic>;
    final source = (style['sources'] as Map<String, dynamic>?)?['ofm'];
    if (source is Map<String, dynamic>) {
      source['url'] = tileUrl;
      return jsonEncode(style);
    }
  } catch (_) {
    // A generated asset that will not parse is a build problem, not a runtime
    // one. Hand MapLibre the original and let it report.
  }
  return raw;
});
