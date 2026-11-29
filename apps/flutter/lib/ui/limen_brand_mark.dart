import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';

import '../theme/tokens.dart';

/// An uploaded logo, already fetched and type-sniffed.
///
/// The bytes rather than a URL, because the server does not say in the public
/// payload whether the asset is a PNG or an SVG and the two need different
/// widgets — see state/brand_logo.dart, which does the sniffing.
@immutable
class LimenBrandLogo {
  const LimenBrandLogo({required this.bytes, required this.isSvg});

  final Uint8List bytes;
  final bool isSvg;
}

/// The deployment's mark.
///
/// Sibling of apps/web/src/components/brand-mark.tsx, and the same two cases
/// in the same order:
///
///   logo uploaded — the image is what you see; the name becomes the mark's
///                   accessible name, and the image is excluded from the
///                   semantics tree so it is not announced twice.
///   name only     — the name IS the mark, set in the display face at
///                   `component.header-logo.*`.
///
/// The web has a third case — neither name nor logo — which falls back to the
/// built-in wordmark. This has no equivalent: a connected server always sends
/// a name (the API falls back to `LIMEN_SERVER_NAME` when the operator leaves
/// the field blank), and nothing shows a mark before a server is connected.
/// A caller with no server to name passes the app's own copy instead, so the
/// decision stays at the call site where the copy library is in scope.
///
/// Takes the logo as bytes rather than fetching: a component that fetches
/// cannot be put in a test or a specimen, which is the same reason the web
/// version takes its branding as props.
class LimenBrandMark extends StatelessWidget {
  const LimenBrandMark({super.key, required this.name, this.logo, this.color});

  /// The deployment's name. Always rendered — as the mark itself, or as the
  /// logo's accessible name.
  final String name;

  /// The operator's uploaded logo, or null when they uploaded none.
  final LimenBrandLogo? logo;

  /// Overrides the wordmark's colour. Defaults to `onSurface`, matching the
  /// web mark inheriting the surrounding text colour.
  final Color? color;

  /// The mark's optical height: the wordmark's own font size, so a logo and a
  /// name are interchangeable without the surrounding layout shifting. The
  /// web ties the two together the same way — `h-7` against
  /// `display.small`'s 28px.
  ///
  /// Non-null by construction: the token build only emits a TextStyle once a
  /// font size has parsed (see textStyle() in build-dart-tokens.mjs).
  static double get _height => LimenComponentType.headerLogo.fontSize!;

  /// How wide a logo may get before it is scaled down, as a multiple of
  /// [_height]. The asset comes from the connected server, so its dimensions
  /// are as untrusted as anything else it sends; without a cap, one very wide
  /// upload would push the rest of a phone layout off screen. Eight is past
  /// any real wordmark and well short of a problem.
  static const double _maxAspect = 8;

  @override
  Widget build(BuildContext context) {
    final mark = logo == null ? _wordmark(context) : _logo(logo!);
    // One header node carrying the deployment's name, whichever case drew it.
    return Semantics(header: true, label: name, child: mark);
  }

  Widget _wordmark(BuildContext context) => Text(
    name,
    maxLines: 1,
    softWrap: false,
    overflow: TextOverflow.ellipsis,
    style: LimenComponentType.headerLogo.copyWith(
      color: color ?? Theme.of(context).colorScheme.onSurface,
    ),
  );

  Widget _logo(LimenBrandLogo logo) => ExcludeSemantics(
    child: ConstrainedBox(
      constraints: BoxConstraints(
        maxHeight: _height,
        maxWidth: _height * _maxAspect,
      ),
      child: logo.isSvg
          ? SvgPicture.memory(logo.bytes, height: _height, fit: BoxFit.contain)
          : Image.memory(
              logo.bytes,
              height: _height,
              fit: BoxFit.contain,
              // The bytes are already decoded and bounded; a failure here
              // means a corrupt upload, and an empty box beside the rest of
              // the chrome reads better than Flutter's error placeholder.
              errorBuilder: (_, _, _) => const SizedBox.shrink(),
            ),
    ),
  );
}
