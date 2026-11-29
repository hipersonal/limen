import 'package:flutter/material.dart';

import '../theme/tokens.dart';

/// One option in a [LimenSegmented].
class LimenSegmentedOption<T> {
  const LimenSegmentedOption({required this.value, required this.label});

  final T value;
  final String label;
}

/// The canonical segmented control — the city switcher, and the wizard's
/// exchange-mode picker.
///
/// Replaces Material's [SegmentedButton], whose chrome comes from the Material
/// theme rather than from `component.segmented.*`.
class LimenSegmented<T> extends StatelessWidget {
  const LimenSegmented({
    super.key,
    required this.options,
    required this.value,
    required this.onChanged,
  });

  final List<LimenSegmentedOption<T>> options;
  final T value;
  final ValueChanged<T> onChanged;

  @override
  Widget build(BuildContext context) {
    final colors = LimenComponentColors.of(context);
    return Container(
      padding: EdgeInsets.all(LimenComponentSizing.segmentedPadding),
      decoration: BoxDecoration(
        color: colors.segmentedBackground,
        borderRadius: BorderRadius.circular(
          LimenComponentSizing.segmentedRadius,
        ),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        spacing: LimenComponentSizing.segmentedGap,
        children: [
          for (final option in options)
            _Option<T>(
              option: option,
              selected: option.value == value,
              onTap: () => onChanged(option.value),
              colors: colors,
            ),
        ],
      ),
    );
  }
}

class _Option<T> extends StatelessWidget {
  const _Option({
    required this.option,
    required this.selected,
    required this.onTap,
    required this.colors,
  });

  final LimenSegmentedOption<T> option;
  final bool selected;
  final VoidCallback onTap;
  final LimenComponentColors colors;

  @override
  Widget build(BuildContext context) {
    final radius = BorderRadius.circular(
      LimenComponentSizing.segmentedOptionRadius,
    );
    return Material(
      color: selected
          ? colors.segmentedOptionSelectedBackground
          : colors.segmentedOptionBackground,
      borderRadius: radius,
      child: InkWell(
        onTap: onTap,
        borderRadius: radius,
        child: Container(
          constraints: BoxConstraints(
            minHeight: LimenComponentSizing.segmentedOptionMinHeight,
          ),
          padding: EdgeInsets.symmetric(
            horizontal: LimenComponentSizing.segmentedOptionPaddingInline,
            vertical: LimenComponentSizing.segmentedOptionPaddingBlock,
          ),
          alignment: Alignment.center,
          child: Text(
            option.label,
            style: LimenComponentType.segmentedOption.copyWith(
              color: selected
                  ? colors.segmentedOptionSelectedForeground
                  : colors.segmentedOptionForeground,
            ),
          ),
        ),
      ),
    );
  }
}
