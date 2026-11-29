import 'package:flutter/material.dart';

import '../theme/tokens.dart';

/// The canonical Limen sheet surface: rounded top, drag handle, elevation.
///
/// Used by the map-first landing's feed sheet and by the camera-first publish
/// entry, so the two cannot drift apart.
class LimenSheetSurface extends StatelessWidget {
  const LimenSheetSurface({
    super.key,
    required this.child,
    this.showHandle = true,
  });

  final Widget child;
  final bool showHandle;

  @override
  Widget build(BuildContext context) {
    final colors = LimenComponentColors.of(context);
    return DecoratedBox(
      decoration: BoxDecoration(
        color: colors.sheetBackground,
        borderRadius: BorderRadius.vertical(
          top: Radius.circular(LimenComponentSizing.sheetRadius),
        ),
        boxShadow: LimenComponentElevation.sheetElevation,
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (showHandle)
            Padding(
              padding: EdgeInsets.symmetric(
                vertical: LimenComponentSizing.sheetPaddingBlock,
              ),
              child: LimenSheetHandle(color: colors.sheetHandle),
            ),
          Flexible(child: child),
        ],
      ),
    );
  }
}

/// The drag affordance, separated so a DraggableScrollableSheet can place it
/// inside its own scrollable rather than above it.
class LimenSheetHandle extends StatelessWidget {
  const LimenSheetHandle({super.key, this.color});

  final Color? color;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Container(
        width: LimenComponentSizing.sheetHandleWidth,
        height: LimenComponentSizing.sheetHandleHeight,
        decoration: BoxDecoration(
          color: color ?? LimenComponentColors.of(context).sheetHandle,
          borderRadius: BorderRadius.circular(
            LimenComponentSizing.sheetHandleHeight,
          ),
        ),
      ),
    );
  }
}
