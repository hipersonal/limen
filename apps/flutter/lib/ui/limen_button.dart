import 'package:flutter/material.dart';

import '../theme/tokens.dart';

/// Button variants, one per `component.button.*` colour pair in the token
/// source. Adding a variant means adding tokens, not literals here.
enum LimenButtonVariant { primary, tertiary, text }

/// The canonical Limen button.
///
/// Every dimension, colour and text style comes from the component token tier
/// (`packages/ui/tokens/component/button.json`). Nothing in this file is a
/// literal — if a value looks missing, add the token at source and rebuild.
class LimenButton extends StatelessWidget {
  const LimenButton({
    super.key,
    required this.label,
    this.onPressed,
    this.variant = LimenButtonVariant.primary,
    this.icon,
    this.trailingIcon,
    this.expand = false,
    this.busy = false,
  });

  final String label;
  final VoidCallback? onPressed;
  final LimenButtonVariant variant;
  final IconData? icon;
  final IconData? trailingIcon;

  /// Fill the available width. The wizard and onboarding CTAs are full-width;
  /// inline actions are not.
  final bool expand;

  /// Shows a spinner in place of the leading icon and blocks input.
  final bool busy;

  @override
  Widget build(BuildContext context) {
    final colors = LimenComponentColors.of(context);
    final (background, foreground) = switch (variant) {
      LimenButtonVariant.primary => (
        colors.buttonPrimaryBackground,
        colors.buttonPrimaryForeground,
      ),
      LimenButtonVariant.tertiary => (
        colors.buttonTertiaryBackground,
        colors.buttonTertiaryForeground,
      ),
      LimenButtonVariant.text => (
        colors.buttonTextBackground,
        colors.buttonTextForeground,
      ),
    };

    final enabled = onPressed != null && !busy;

    final child = Row(
      mainAxisSize: expand ? MainAxisSize.max : MainAxisSize.min,
      mainAxisAlignment: MainAxisAlignment.center,
      // `component.button.i` is the icon/label gap.
      spacing: LimenComponentSizing.buttonI,
      children: [
        if (busy)
          SizedBox(
            width: LimenComponentType.button.fontSize,
            height: LimenComponentType.button.fontSize,
            child: CircularProgressIndicator(
              strokeWidth: LimenBorder.thin,
              color: foreground,
            ),
          )
        else if (icon != null)
          Icon(
            icon,
            size: LimenComponentType.button.fontSize,
            color: foreground,
          ),
        Flexible(
          child: Text(
            label,
            overflow: TextOverflow.ellipsis,
            style: LimenComponentType.button.copyWith(color: foreground),
          ),
        ),
        if (trailingIcon != null)
          Icon(
            trailingIcon,
            size: LimenComponentType.button.fontSize,
            color: foreground,
          ),
      ],
    );

    return Opacity(
      // Disabled styling is not tokenised, and inventing a token for it here
      // would be worse than the platform default — Material's own disabled
      // opacity is the honest fallback until the token exists.
      opacity: enabled ? 1 : 0.38,
      child: Material(
        color: background,
        borderRadius: BorderRadius.circular(LimenComponentSizing.buttonRadius),
        child: InkWell(
          onTap: enabled ? onPressed : null,
          borderRadius: BorderRadius.circular(
            LimenComponentSizing.buttonRadius,
          ),
          child: Container(
            constraints: BoxConstraints(
              minHeight: LimenComponentSizing.buttonMinHeight,
            ),
            padding: EdgeInsets.symmetric(
              horizontal: LimenComponentSizing.buttonPaddingInline,
              vertical: LimenComponentSizing.buttonPaddingBlock,
            ),
            alignment: Alignment.center,
            child: child,
          ),
        ),
      ),
    );
  }
}
