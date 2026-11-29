import 'package:flutter/material.dart';

import '../theme/tokens.dart';

/// The canonical Limen card surface.
///
/// Outline, elevation, radius and padding all come from
/// `component.card.*`; a caller chooses content, never chrome.
class LimenCard extends StatelessWidget {
  const LimenCard({
    super.key,
    required this.child,
    this.onTap,
    this.padded = true,
  });

  final Widget child;
  final VoidCallback? onTap;

  /// Media-led cards bleed their image to the edge and pad inner sections
  /// themselves, so padding is opt-out.
  final bool padded;

  @override
  Widget build(BuildContext context) {
    final colors = LimenComponentColors.of(context);
    final radius = BorderRadius.circular(LimenComponentSizing.cardRadius);

    return DecoratedBox(
      decoration: BoxDecoration(
        color: colors.cardBackground,
        borderRadius: radius,
        border: Border.all(
          color: colors.cardOutline,
          width: LimenBorder.hairline,
        ),
        boxShadow: LimenComponentElevation.cardElevation,
      ),
      child: Material(
        type: MaterialType.transparency,
        child: InkWell(
          onTap: onTap,
          borderRadius: radius,
          child: Padding(
            padding: EdgeInsets.all(
              padded ? LimenComponentSizing.cardPadding : LimenSpacing.s0,
            ),
            child: child,
          ),
        ),
      ),
    );
  }
}
