import 'package:flutter/material.dart';

import '../theme/tokens.dart';

/// The canonical Limen text field.
///
/// Wraps Material's [TextField] but drives every visual from
/// `component.field.*` rather than the ambient InputDecorationTheme, so a
/// field looks the same wherever it is used and moves when the tokens move.
class LimenField extends StatelessWidget {
  const LimenField({
    super.key,
    this.controller,
    this.label,
    this.hint,
    this.helper,
    this.error,
    this.prefix,
    this.suffix,
    this.keyboardType,
    this.textInputAction,
    this.maxLines = 1,
    this.maxLength,
    this.autofocus = false,
    this.enabled = true,
    this.onChanged,
    this.onSubmitted,
  });

  final TextEditingController? controller;
  final String? label;
  final String? hint;
  final String? helper;
  final String? error;
  final Widget? prefix;
  final Widget? suffix;
  final TextInputType? keyboardType;
  final TextInputAction? textInputAction;
  final int maxLines;

  /// Shows a live counter when set — the wizard's title and description both
  /// specify one in the design.
  final int? maxLength;

  final bool autofocus;
  final bool enabled;
  final ValueChanged<String>? onChanged;
  final ValueChanged<String>? onSubmitted;

  @override
  Widget build(BuildContext context) {
    final colors = LimenComponentColors.of(context);
    final radius = BorderRadius.circular(LimenComponentSizing.fieldRadius);

    OutlineInputBorder border(Color color, double width) => OutlineInputBorder(
      borderRadius: radius,
      borderSide: BorderSide(color: color, width: width),
    );

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: LimenComponentSizing.fieldGap,
      children: [
        if (label != null)
          Text(
            label!,
            style: LimenType.labelMedium.copyWith(color: colors.fieldLabel),
          ),
        TextField(
          controller: controller,
          enabled: enabled,
          autofocus: autofocus,
          keyboardType: keyboardType,
          textInputAction: textInputAction,
          maxLines: maxLines,
          maxLength: maxLength,
          onChanged: onChanged,
          onSubmitted: onSubmitted,
          style: LimenComponentType.field.copyWith(
            color: colors.fieldForeground,
          ),
          decoration: InputDecoration(
            isDense: true,
            filled: true,
            fillColor: colors.fieldBackground,
            hintText: hint,
            hintStyle: LimenComponentType.field.copyWith(
              color: colors.fieldPlaceholder,
            ),
            prefixIcon: prefix,
            suffixIcon: suffix,
            counterStyle: LimenType.labelSmall.copyWith(
              color: colors.fieldHelper,
            ),
            constraints: BoxConstraints(
              minHeight: LimenComponentSizing.fieldMinHeight,
            ),
            contentPadding: EdgeInsets.symmetric(
              horizontal: LimenComponentSizing.fieldPaddingInline,
              vertical: LimenComponentSizing.fieldPaddingBlock,
            ),
            enabledBorder: border(
              colors.fieldOutline,
              LimenComponentSizing.fieldOutlineWidth,
            ),
            focusedBorder: border(
              colors.fieldOutlineFocus,
              LimenComponentSizing.fieldOutlineWidthFocus,
            ),
            errorBorder: border(
              colors.fieldOutlineError,
              LimenComponentSizing.fieldOutlineWidth,
            ),
            focusedErrorBorder: border(
              colors.fieldOutlineError,
              LimenComponentSizing.fieldOutlineWidthFocus,
            ),
            disabledBorder: border(
              colors.fieldOutline,
              LimenComponentSizing.fieldOutlineWidth,
            ),
            // Rendered below rather than by InputDecoration so the helper and
            // error share one slot and one style.
            errorStyle: const TextStyle(fontSize: 0, height: 0),
            errorText: error == null ? null : '',
          ),
        ),
        if (error != null || helper != null)
          Text(
            error ?? helper!,
            style: LimenType.labelSmall.copyWith(
              color: error != null ? colors.fieldError : colors.fieldHelper,
            ),
          ),
      ],
    );
  }
}
