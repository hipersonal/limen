import 'package:flutter/material.dart';

import '../theme/tokens.dart';

/// A titled section: heading plus optional supporting line.
///
/// Every screen in the publish and onboarding flows opens with one, so the
/// pairing is a component rather than two Texts repeated per screen.
class LimenSectionHeader extends StatelessWidget {
  const LimenSectionHeader({
    super.key,
    required this.title,
    this.subtitle,
    this.trailing,
  });

  final String title;
  final String? subtitle;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: LimenSpacing.s3,
      children: [
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            spacing: LimenSpacing.s1,
            children: [
              Text(
                title,
                style: LimenType.headingMedium.copyWith(
                  color: scheme.onSurface,
                ),
              ),
              if (subtitle != null)
                Text(
                  subtitle!,
                  style: LimenType.bodyMedium.copyWith(
                    color: scheme.onSurfaceVariant,
                  ),
                ),
            ],
          ),
        ),
        ?trailing,
      ],
    );
  }
}
