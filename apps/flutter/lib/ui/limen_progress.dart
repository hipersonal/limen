import 'package:flutter/material.dart';

import '../theme/tokens.dart';

/// Step progress for the publish wizard and onboarding.
///
/// Segmented rather than continuous: both flows are discrete steps, and a
/// segment count communicates "how much is left" better than a bar does.
class LimenStepProgress extends StatelessWidget {
  const LimenStepProgress({
    super.key,
    required this.step,
    required this.total,
    this.semanticLabel,
  });

  /// Zero-based index of the current step.
  final int step;
  final int total;
  final String? semanticLabel;

  @override
  Widget build(BuildContext context) {
    final colors = LimenComponentColors.of(context);
    return Semantics(
      label: semanticLabel,
      value: '${step + 1}/$total',
      child: Row(
        spacing: LimenComponentSizing.progressGap,
        children: [
          for (var i = 0; i < total; i++)
            Expanded(
              child: AnimatedContainer(
                duration: LimenMotion.durationFast,
                curve: LimenMotion.easingStandard,
                height: LimenComponentSizing.progressHeight,
                decoration: BoxDecoration(
                  color: i <= step
                      ? colors.progressIndicator
                      : colors.progressTrack,
                  borderRadius: BorderRadius.circular(
                    LimenComponentSizing.progressRadius,
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}
