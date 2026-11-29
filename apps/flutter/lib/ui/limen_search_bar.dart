import 'package:flutter/material.dart';

import '../theme/tokens.dart';
import 'limen_button.dart';

/// The canonical Limen search bar.
///
/// A capsule carrying a leading glyph, the query field and the Explore
/// action — the same bar the web floats over its map
/// (`.limen-search` on the web), seated here in
/// the header's second row. One bar, two placements: `component.search.*`
/// holds the shape, and the `overlap` token that positions the web's floating
/// instance is placement rather than shape, so this does not read it.
///
/// Not built on [LimenField]. A field is a labelled form control with a
/// helper slot, an error slot and a rectangular outline; this is a capsule
/// with an action inside it and nothing below it. They share tokens at the
/// semantic tier and diverge at the component tier, which is exactly what
/// that tier is for.
class LimenSearchBar extends StatelessWidget {
  const LimenSearchBar({
    super.key,
    required this.hint,
    this.controller,
    this.focusNode,
    this.exploreLabel,
    this.onExplore,
    this.onSubmitted,
    this.elevated = true,
  });

  final String hint;
  final TextEditingController? controller;
  final FocusNode? focusNode;

  /// The Explore action. Both are needed or neither: a button with no label
  /// cannot be read out, and a label with no handler is a dead control.
  final String? exploreLabel;
  final VoidCallback? onExplore;

  final ValueChanged<String>? onSubmitted;

  /// Shadow under the capsule. On by default, because the bar's usual home is
  /// floating over a map. Off when it sits on a surface that already carries
  /// its own elevation, where a second shadow would read as a seam.
  final bool elevated;

  @override
  Widget build(BuildContext context) {
    final colors = LimenComponentColors.of(context);
    final showExplore = exploreLabel != null && onExplore != null;

    return DecoratedBox(
      decoration: BoxDecoration(
        color: colors.searchBackground,
        borderRadius: BorderRadius.circular(LimenComponentSizing.searchRadius),
        border: Border.all(
          color: colors.searchOutline,
          width: LimenBorder.hairline,
        ),
        boxShadow: elevated
            ? LimenComponentElevation.searchElevation
            : const <BoxShadow>[],
      ),
      child: Padding(
        padding: EdgeInsets.symmetric(
          horizontal: LimenComponentSizing.searchPaddingInline,
          vertical: LimenComponentSizing.searchPaddingBlock,
        ),
        // A definite height rather than one that falls out of whatever is
        // inside. What the bar contains changes — with and without the
        // Explore action, in a header row and floating over a map — and a
        // capsule that resized with its contents would move the things
        // around it. It is also what makes the header's own height
        // computable; see LimenAppHeader.heightFor.
        child: ConstrainedBox(
          constraints: BoxConstraints(minHeight: height),
          child: Row(
            spacing: LimenComponentSizing.searchGap,
            children: [
              Icon(
                Icons.search,
                size: LimenComponentSizing.searchIconSize,
                color: colors.searchIcon,
              ),
              Expanded(
                child: TextField(
                  controller: controller,
                  focusNode: focusNode,
                  textInputAction: TextInputAction.search,
                  onSubmitted: onSubmitted,
                  style: LimenComponentType.search.copyWith(
                    color: colors.searchForeground,
                  ),
                  decoration: InputDecoration(
                    isDense: true,
                    hintText: hint,
                    hintStyle: LimenComponentType.search.copyWith(
                      color: colors.searchPlaceholder,
                    ),
                    // The capsule above draws the whole chrome. Material's own
                    // border, fill and padding would sit inside it as a second
                    // control.
                    border: InputBorder.none,
                    enabledBorder: InputBorder.none,
                    focusedBorder: InputBorder.none,
                    filled: false,
                    contentPadding: EdgeInsets.zero,
                  ),
                ),
              ),
              if (showExplore)
                LimenButton(
                  label: exploreLabel!,
                  onPressed: onExplore,
                  trailingIcon: Icons.search,
                ),
            ],
          ),
        ),
      ),
    );
  }

  /// The height of the capsule, including its outline. Read by anything that
  /// has to leave room for one before it is laid out.
  static double get height =>
      LimenComponentSizing.searchMinHeight + LimenBorder.hairline * 2;
}
