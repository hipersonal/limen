import 'dart:ui' show lerpDouble;

import 'package:flutter/material.dart';

import '../theme/tokens.dart';
import 'limen_search_bar.dart';

/// One icon control in the header's action cluster.
class LimenHeaderAction {
  const LimenHeaderAction({
    required this.icon,
    required this.label,
    this.onPressed,
  });

  final IconData icon;

  /// Read out in place of the glyph, so every control is named. The header is
  /// all icons and no text: without this it is a row of unlabelled buttons.
  final String label;

  final VoidCallback? onPressed;
}

/// The application header bar.
///
/// Two rows — the mark and its controls, then the search bar — and one
/// dimension of movement. [collapse] runs 0 to 1, and at 1 the bar has given
/// the screen back to what is behind it:
///
/// * the bar's own background, hairline and shadow fade out;
/// * the second row folds to nothing and stops taking focus;
/// * the mark fades, leaving the menu pinned to one edge and the actions to
///   the other — the layout every map app settles on, because it is the one
///   that keeps the middle of the screen clear;
/// * each control fades its own surface in as the bar's fades out.
///
/// That last step is the point. A bar over a map cannot assume what is under
/// it: satellite, a dense city block, a park. An icon alone has no contrast
/// guarantee against arbitrary tiles, so rather than dimming the map behind a
/// scrim, each control brings a small surface with it and the map stays
/// legible everywhere else. The bar does not simply fade — it comes apart
/// into map chrome, and reassembles on the way back.
///
/// The widget is driven, not animated: [collapse] is a value a caller
/// supplies each frame, usually from a sheet's drag extent, so the bar tracks
/// the finger rather than playing a canned transition afterwards. A caller
/// that wants an animation drives it from one.
///
/// This is the mobile counterpart of the web topnav
/// (apps/web/src/components/site-header.tsx): same mark, same menu trigger,
/// same trailing cluster. Mobile drops the web's primary nav icons and its
/// theme and locale menus — those belong in the drawer on a phone — and adds
/// the collapsed state, which only the map-first landing has a use for.
class LimenAppHeader extends StatelessWidget {
  const LimenAppHeader({
    super.key,
    required this.brand,
    required this.menu,
    required this.actions,
    this.search,
    this.collapse = 0,
    this.topInset = 0,
  });

  /// The deployment's mark. A widget rather than a name, because what a
  /// server sends may be a logo, a wordmark or neither.
  final Widget brand;

  /// The drawer trigger. Separate from [actions] because it is pinned to the
  /// leading edge and stays there through the collapse.
  final LimenHeaderAction menu;

  /// The trailing cluster, in reading order.
  final List<LimenHeaderAction> actions;

  /// The second row. Null on screens with nothing to search.
  final Widget? search;

  /// 0 for the solid bar, 1 for free-floating controls.
  final double collapse;

  /// Height of the status bar. The bar's background runs up behind it while
  /// it is solid, which is what makes it read as a header rather than as a
  /// card near the top of the screen; its contents never do.
  final double topInset;

  /// How tall the bar is when it is whole, computed rather than measured.
  ///
  /// A caller that has to leave room for the header needs the number before
  /// the header is laid out — a sheet sized to stop beneath it, for one. The
  /// alternative is a measurement that arrives a frame late and lays out
  /// wrong once on every build. Every term is a token this widget reads in
  /// `build`, so the two cannot disagree.
  static double heightFor({required double topInset, bool hasSearch = true}) =>
      topInset +
      LimenComponentSizing.headerPaddingBlock * 2 +
      LimenComponentSizing.headerActionSize +
      (hasSearch
          ? LimenComponentSizing.headerRowGap + LimenSearchBar.height
          : 0) +
      LimenBorder.hairline;

  @override
  Widget build(BuildContext context) {
    final t = collapse.clamp(0.0, 1.0);
    final solid = 1 - t;
    final colors = LimenComponentColors.of(context);

    return DecoratedBox(
      decoration: BoxDecoration(
        color: colors.headerBackground.withValues(alpha: solid),
        border: Border(
          bottom: BorderSide(
            color: colors.headerOutline.withValues(alpha: solid),
            width: LimenBorder.hairline,
          ),
        ),
        boxShadow: _fade(LimenComponentElevation.headerElevation, solid),
      ),
      child: Padding(
        padding: EdgeInsets.only(
          top: topInset + LimenComponentSizing.headerPaddingBlock,
          bottom: LimenComponentSizing.headerPaddingBlock,
          left: LimenComponentSizing.headerPaddingInline,
          right: LimenComponentSizing.headerPaddingInline,
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              // Opens up as the controls separate: four pixels between two
              // glyphs on one bar is a gap, and four pixels between two
              // circles is a notch in a single shape.
              spacing: lerpDouble(
                LimenComponentSizing.headerGap,
                LimenComponentSizing.headerActionGap,
                t,
              )!,
              children: [
                _HeaderActionButton(action: menu, surface: t),
                // Takes the slack between the two clusters. Fading rather
                // than shrinking it is deliberate: the controls must not
                // slide sideways as the bar collapses, or the thumb loses
                // the one it was reaching for.
                Expanded(
                  child: Opacity(
                    opacity: solid,
                    child: ExcludeSemantics(excluding: t > 0.5, child: brand),
                  ),
                ),
                for (final action in actions)
                  _HeaderActionButton(action: action, surface: t),
              ],
            ),
            if (search != null && t < 1)
              // Clipped rather than sized: the row keeps its full layout and
              // the clip eats it from the bottom, so the search bar does not
              // reflow its contents on the way out.
              ClipRect(
                child: Align(
                  alignment: AlignmentDirectional.topStart,
                  heightFactor: solid,
                  child: Opacity(
                    opacity: solid,
                    child: ExcludeFocus(
                      excluding: t > 0.5,
                      child: ExcludeSemantics(
                        excluding: t > 0.5,
                        child: Padding(
                          padding: EdgeInsets.only(
                            top: LimenComponentSizing.headerRowGap,
                          ),
                          child: search,
                        ),
                      ),
                    ),
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}

/// A header control, with the surface it needs once the bar no longer has one.
class _HeaderActionButton extends StatelessWidget {
  const _HeaderActionButton({required this.action, required this.surface});

  final LimenHeaderAction action;

  /// How much of this control's own background to show: 0 while the bar is
  /// solid, 1 once it is not.
  final double surface;

  @override
  Widget build(BuildContext context) {
    final colors = LimenComponentColors.of(context);
    final radius = BorderRadius.circular(
      LimenComponentSizing.headerActionRadius,
    );

    return DecoratedBox(
      decoration: BoxDecoration(
        color: colors.headerActionBackground.withValues(alpha: surface),
        borderRadius: radius,
        boxShadow: _fade(
          LimenComponentElevation.headerActionElevation,
          surface,
        ),
      ),
      child: SizedBox.square(
        dimension: LimenComponentSizing.headerActionSize,
        child: Material(
          type: MaterialType.transparency,
          child: InkWell(
            onTap: action.onPressed,
            borderRadius: radius,
            child: Tooltip(
              message: action.label,
              child: Semantics(
                button: true,
                label: action.label,
                child: Icon(
                  action.icon,
                  size: LimenComponentSizing.headerActionIconSize,
                  color: colors.headerActionForeground,
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Scales a shadow's opacity. A shadow cannot be tweened to "absent", so it
/// is faded through its own colour and left in place.
List<BoxShadow> _fade(List<BoxShadow> shadows, double opacity) {
  if (opacity >= 1) return shadows;
  if (opacity <= 0) return const <BoxShadow>[];
  return [
    for (final shadow in shadows)
      shadow.copyWith(
        color: shadow.color.withValues(alpha: shadow.color.a * opacity),
      ),
  ];
}
