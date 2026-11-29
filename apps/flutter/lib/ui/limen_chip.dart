import 'package:flutter/material.dart';

import '../theme/tokens.dart';

/// Chip tones, one per `component.chip.*` colour pair.
///
/// `pesos` and `trueque` are the product's two exchange modes — the tone is a
/// domain concept, which is why it is tokenised rather than passed as colour.
enum LimenChipTone { pesos, trueque, neutral }

/// The canonical Limen chip: exchange-tone badges, category and tag pills.
///
/// Selectable when [onTap] is given; a selected chip swaps to the tone colours
/// and an unselected one sits on the neutral pair.
class LimenChip extends StatelessWidget {
  const LimenChip({
    super.key,
    required this.label,
    this.tone = LimenChipTone.neutral,
    this.leading,
    this.selected = true,
    this.onTap,
  });

  final String label;
  final LimenChipTone tone;

  /// Emoji or icon shown before the label. Category glyphs are emoji in the
  /// shared category data, so this takes a widget rather than an IconData.
  final Widget? leading;

  final bool selected;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final colors = LimenComponentColors.of(context);
    final (background, foreground) = selected
        ? switch (tone) {
            LimenChipTone.pesos => (
              colors.chipPesosBackground,
              colors.chipPesosForeground,
            ),
            LimenChipTone.trueque => (
              colors.chipTruequeBackground,
              colors.chipTruequeForeground,
            ),
            LimenChipTone.neutral => (
              colors.chipNeutralBackground,
              colors.chipNeutralForeground,
            ),
          }
        : (colors.chipNeutralBackground, colors.chipNeutralForeground);

    final radius = BorderRadius.circular(LimenComponentSizing.chipRadius);

    final content = Container(
      constraints: BoxConstraints(
        minHeight: LimenComponentSizing.chipMinHeight,
      ),
      padding: EdgeInsets.symmetric(
        horizontal: LimenComponentSizing.chipPaddingInline,
        vertical: LimenComponentSizing.chipPaddingBlock,
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        spacing: LimenComponentSizing.chipGap,
        children: [
          ?leading,
          Flexible(
            child: Text(
              label,
              overflow: TextOverflow.ellipsis,
              style: LimenComponentType.chip.copyWith(color: foreground),
            ),
          ),
        ],
      ),
    );

    if (onTap == null) {
      return DecoratedBox(
        decoration: BoxDecoration(color: background, borderRadius: radius),
        child: content,
      );
    }
    return Material(
      color: background,
      borderRadius: radius,
      child: InkWell(onTap: onTap, borderRadius: radius, child: content),
    );
  }
}
