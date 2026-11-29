import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../l10n/app_localizations.dart';
import '../../router.dart';
import '../../theme/tokens.dart';
import '../../ui/ui.dart';

/// Nueva publicación, camera-first entry (design option 1e / 1k).
///
/// Publicar opens the camera rather than a form: shoot, then one short sheet
/// with the two fields that matter. "Más detalles" routes into the full
/// wizard rather than duplicating it — 1e is an *entry* to 1d, not a rival
/// flow, which is why this screen owns no draft state of its own.
///
/// The viewfinder is a placeholder: there is no camera plugin and no upload
/// endpoint. Everything around it —
/// the shutter row, the sheet, the routing — is real, so wiring a camera
/// later replaces one widget.
class PublishCameraScreen extends StatelessWidget {
  const PublishCameraScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final l = L.of(context);
    final colors = LimenComponentColors.of(context);

    return Scaffold(
      body: Stack(
        children: [
          const Positioned.fill(child: _Viewfinder()),

          SafeArea(
            child: Padding(
              padding: EdgeInsets.all(LimenSpacing.s4),
              child: Align(
                alignment: Alignment.topLeft,
                child: IconButton.filledTonal(
                  onPressed: () => context.go(Routes.home),
                  icon: const Icon(Icons.close),
                  tooltip: l.publishClose,
                ),
              ),
            ),
          ),

          Align(
            alignment: Alignment.bottomCenter,
            child: LimenSheetSurface(
              child: Padding(
                padding: EdgeInsets.fromLTRB(
                  LimenComponentSizing.sheetPaddingInline,
                  LimenSpacing.s0,
                  LimenComponentSizing.sheetPaddingInline,
                  LimenComponentSizing.sheetGap,
                ),
                child: SafeArea(
                  top: false,
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    spacing: LimenSpacing.s4,
                    children: [
                      _ShutterRow(color: colors.buttonPrimaryBackground),
                      LimenField(
                        label: l.publishWhatTitleLabel,
                        hint: l.publishWhatTitleHint,
                      ),
                      LimenButton(
                        label: l.publishNext,
                        expand: true,
                        trailingIcon: Icons.arrow_forward,
                        // Straight into the wizard, which owns the draft.
                        onPressed: () => context.go(Routes.publish),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _Viewfinder extends StatelessWidget {
  const _Viewfinder();

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return ColoredBox(
      color: scheme.inverseSurface,
      child: Center(
        child: Icon(
          Icons.photo_camera_outlined,
          size: LimenComponentSizing.avatarSizeLg,
          color: scheme.onInverseSurface,
        ),
      ),
    );
  }
}

/// Gallery · shutter · flip, over the scrim.
class _ShutterRow extends StatelessWidget {
  const _ShutterRow({required this.color});

  final Color color;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceEvenly,
      children: [
        IconButton(
          onPressed: null,
          icon: Icon(
            Icons.photo_library_outlined,
            color: scheme.onSurfaceVariant,
          ),
        ),
        // Inert until a camera plugin lands; present so the layout is real.
        Container(
          width: LimenComponentSizing.avatarSizeLg,
          height: LimenComponentSizing.avatarSizeLg,
          decoration: BoxDecoration(
            color: color,
            borderRadius: BorderRadius.circular(
              LimenComponentSizing.avatarRadius,
            ),
          ),
        ),
        IconButton(
          onPressed: null,
          icon: Icon(
            Icons.flip_camera_ios_outlined,
            color: scheme.onSurfaceVariant,
          ),
        ),
      ],
    );
  }
}
