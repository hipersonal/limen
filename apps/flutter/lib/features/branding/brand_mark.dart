import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../state/brand_logo.dart';
import '../../state/server_connection.dart';
import '../../theme/tokens.dart';
import '../../ui/ui.dart';

/// The connected deployment's mark, resolved from the active connection.
///
/// The one place that answers "whose app is this": it reads the name and the
/// logo off [activeServerProvider] and [brandLogoProvider] so no screen has
/// to, which is how three surfaces — the map landing, server settings and a
/// pinned build's connect screen — cannot drift apart. [LimenBrandMark] under
/// it stays presentational.
///
/// Counterpart on the web: the `<BrandMark name=… logoUrl=… />` call in
/// components/site-header.tsx.
class BrandMark extends ConsumerWidget {
  const BrandMark({super.key, required this.fallbackName, this.color});

  /// Shown when no server is connected, where there is no deployment to name
  /// — a pinned build that has never reached its server, for instance. The
  /// caller passes it so the copy comes from the dictionary rather than from
  /// this widget.
  final String fallbackName;

  /// Forwarded to the wordmark. See [LimenBrandMark.color].
  final Color? color;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final server = ref.watch(activeServerProvider);
    final name = server?.name.isNotEmpty == true ? server!.name : fallbackName;

    // The name is correct from the first frame and the logo arrives after a
    // request, so the wordmark is what shows while that is in flight — and
    // what stays if it fails or there is no logo at all. Cross-fading the
    // swap keeps it from reading as a glitch.
    final logo = ref.watch(brandLogoProvider).value;

    return AnimatedSwitcher(
      duration: LimenMotion.durationFast,
      switchInCurve: LimenMotion.easingStandard,
      child: LimenBrandMark(
        // Keyed so the switcher treats name and logo as different children;
        // without it the fade never runs.
        key: ValueKey(logo == null),
        name: name,
        logo: logo,
        color: color,
      ),
    );
  }
}
