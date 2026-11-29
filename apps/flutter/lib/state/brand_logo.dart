import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../api/dio_provider.dart';
import '../ui/limen_brand_mark.dart';
import 'server_connection.dart';

/// Largest logo this client will hold in memory.
///
/// Mirrors `MAX_ASSET_BYTES` in apps/api/server/branding.py, which is where
/// the limit is actually enforced. Checked again here because a server that
/// ignores its own limit — or is not running this version of Limen at all —
/// is otherwise free to hand every phone a very large image.
const _maxLogoBytes = 512 * 1024;

const _pngSignature = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];

/// The connected deployment's logo, fetched and type-sniffed, or null when
/// the operator uploaded none.
///
/// Why this exists at all: `GET /api/server` gives a client `logo_url` and
/// nothing else — `PublicBrandingOut` carries no content type, unlike the
/// operator-facing `BrandAssetOut` — while the server accepts both PNG and
/// SVG, which need different widgets. So the bytes are fetched once and the
/// format read off them.
///
/// Sniffing rather than reading the response's `Content-Type` is the same
/// choice apps/api/server/branding.py makes on the way in, for the same
/// reason: the bytes are the only part a misconfigured or hostile server
/// cannot misdescribe.
///
/// Caching comes from Riverpod plus the URL itself. The API versions the path
/// by content hash (`?v=…`), so the value is stable until the operator
/// uploads a different logo, and this provider is rebuilt when — and only
/// when — the connection changes. A failure resolves to null rather than
/// throwing: a deployment whose logo will not load should fall back to its
/// name, not break the screen it was going to appear on.
final brandLogoProvider = FutureProvider<LimenBrandLogo?>((ref) async {
  final url = ref.watch(activeServerProvider)?.branding.logoUrl;
  if (url == null) return null;

  final dio = ref.watch(dioProvider);
  try {
    final response = await dio.getUri<List<int>>(
      url,
      options: Options(
        responseType: ResponseType.bytes,
        // dioProvider asks for JSON by default, which is wrong for an image.
        headers: const {'Accept': 'image/svg+xml, image/png'},
      ),
    );
    if (response.statusCode != 200) return null;

    final data = response.data;
    if (data == null || data.isEmpty || data.length > _maxLogoBytes) {
      return null;
    }

    final bytes = Uint8List.fromList(data);
    final isSvg = _isSvg(bytes);
    if (!isSvg && !_isPng(bytes)) return null;
    return LimenBrandLogo(bytes: bytes, isSvg: isSvg);
  } catch (_) {
    return null;
  }
});

bool _isPng(Uint8List bytes) {
  if (bytes.length < _pngSignature.length) return false;
  for (var i = 0; i < _pngSignature.length; i++) {
    if (bytes[i] != _pngSignature[i]) return false;
  }
  return true;
}

/// An SVG opens with `<`, possibly behind a byte-order mark or whitespace —
/// the same leading bytes `sniff_content_type` strips server-side. Only the
/// first few are worth looking at; a document that has not started by then is
/// not one this client will render.
bool _isSvg(Uint8List bytes) {
  for (var i = 0; i < bytes.length && i < 16; i++) {
    switch (bytes[i]) {
      case 0xEF || 0xBB || 0xBF || 0x20 || 0x09 || 0x0D || 0x0A:
        continue;
      case 0x3C:
        return true;
      default:
        return false;
    }
  }
  return false;
}
