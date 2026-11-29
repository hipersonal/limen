import 'dart:typed_data';

import 'package:crop_your_image/crop_your_image.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:image_picker/image_picker.dart';

import '../../l10n/app_localizations.dart';
import '../../theme/tokens.dart';
import '../../ui/ui.dart';
import 'publish_draft.dart';

/// The longest side a picked photo is shrunk to before cropping. Phone photos
/// run 12 MP and more; cropping and uploading that is slow for no visible gain
/// in a card, and the server caps the stored size at 1600 px anyway.
const _pickMaxSide = 2400.0;

/// The photo slots of step 1: the chosen photos (the first is the cover) and a
/// tile that adds another.
///
/// Each photo goes through the cropper before it joins the draft, so what is
/// shown here is what gets uploaded.
class PublishPhotoStrip extends ConsumerWidget {
  const PublishPhotoStrip({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L.of(context);
    final scheme = Theme.of(context).colorScheme;
    final photos = ref.watch(publishDraftProvider.select((d) => d.photos));
    final notifier = ref.read(publishDraftProvider.notifier);
    final canAdd = photos.length < PublishDraft.photosMax;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: LimenSpacing.s2,
      children: [
        Text(
          l.publishWhatPhotos,
          style: LimenType.labelMedium.copyWith(color: scheme.onSurfaceVariant),
        ),
        Text(
          l.publishWhatPhotosHint('${PublishDraft.photosMax}'),
          style: LimenType.bodySmall.copyWith(color: scheme.onSurfaceVariant),
        ),
        GridView.count(
          crossAxisCount: 3,
          mainAxisSpacing: LimenSpacing.s3,
          crossAxisSpacing: LimenSpacing.s3,
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          children: [
            for (var i = 0; i < photos.length; i++)
              _PhotoTile(
                bytes: photos[i],
                isCover: i == 0,
                index: i,
                onRemove: () => notifier.removePhoto(i),
                onMakeCover: i == 0 ? null : () => notifier.makeCover(i),
              ),
            if (canAdd)
              _AddTile(
                label: photos.isEmpty
                    ? l.publishWhatAddPhotos
                    : l.publishWhatAdd,
                onTap: () => _add(context, ref),
              ),
          ],
        ),
      ],
    );
  }

  /// Asks where the photo comes from, then walks each picked file through the
  /// cropper.
  Future<void> _add(BuildContext context, WidgetRef ref) async {
    final source = await showModalBottomSheet<ImageSource>(
      context: context,
      backgroundColor: Colors.transparent,
      builder: (context) => const _SourceSheet(),
    );
    if (source == null || !context.mounted) return;

    final picker = ImagePicker();
    final room =
        PublishDraft.photosMax - ref.read(publishDraftProvider).photos.length;
    final List<XFile> picked;
    if (source == ImageSource.camera) {
      final shot = await picker.pickImage(
        source: source,
        maxWidth: _pickMaxSide,
        maxHeight: _pickMaxSide,
        imageQuality: 90,
      );
      picked = [?shot];
    } else {
      picked = await picker.pickMultiImage(
        maxWidth: _pickMaxSide,
        maxHeight: _pickMaxSide,
        imageQuality: 90,
        limit: room < 2 ? null : room,
      );
    }

    for (final file in picked.take(room)) {
      if (!context.mounted) return;
      final bytes = await file.readAsBytes();
      if (!context.mounted) return;
      final cropped = await Navigator.of(context).push<Uint8List>(
        MaterialPageRoute(
          fullscreenDialog: true,
          builder: (_) => PublishCropScreen(image: bytes),
        ),
      );
      if (cropped != null) {
        ref.read(publishDraftProvider.notifier).addPhoto(cropped);
      }
    }
  }
}

class _PhotoTile extends StatelessWidget {
  const _PhotoTile({
    required this.bytes,
    required this.isCover,
    required this.index,
    required this.onRemove,
    required this.onMakeCover,
  });

  final Uint8List bytes;
  final bool isCover;
  final int index;
  final VoidCallback onRemove;
  final VoidCallback? onMakeCover;

  @override
  Widget build(BuildContext context) {
    final l = L.of(context);
    final scheme = Theme.of(context).colorScheme;
    final n = '${index + 1}';
    return ClipRRect(
      borderRadius: BorderRadius.circular(LimenComponentSizing.cardMediaRadius),
      child: Stack(
        fit: StackFit.expand,
        children: [
          Semantics(
            label: l.publishWhatPhotoAlt(n),
            image: true,
            child: Image.memory(
              bytes,
              fit: BoxFit.cover,
              gaplessPlayback: true,
            ),
          ),
          if (isCover)
            Positioned(
              left: LimenSpacing.s2,
              top: LimenSpacing.s2,
              child: LimenChip(
                label: l.publishWhatCover,
                tone: LimenChipTone.pesos,
              ),
            ),
          Positioned(
            right: LimenSpacing.s1,
            top: LimenSpacing.s1,
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                if (onMakeCover != null)
                  IconButton.filledTonal(
                    onPressed: onMakeCover,
                    icon: const Icon(Icons.star_outline),
                    tooltip: l.publishWhatMakeCover,
                    visualDensity: VisualDensity.compact,
                  ),
                IconButton.filledTonal(
                  onPressed: onRemove,
                  icon: const Icon(Icons.close),
                  tooltip: l.publishWhatRemovePhoto(n),
                  visualDensity: VisualDensity.compact,
                  style: IconButton.styleFrom(
                    backgroundColor: scheme.surfaceContainerHigh,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _AddTile extends StatelessWidget {
  const _AddTile({required this.label, required this.onTap});

  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final radius = BorderRadius.circular(LimenComponentSizing.cardMediaRadius);
    return Semantics(
      button: true,
      label: label,
      child: Material(
        color: scheme.surfaceContainerHigh,
        borderRadius: radius,
        child: InkWell(
          onTap: onTap,
          borderRadius: radius,
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            spacing: LimenSpacing.s1,
            children: [
              Icon(Icons.add_a_photo_outlined, color: scheme.onSurfaceVariant),
              ExcludeSemantics(
                child: Text(
                  label,
                  textAlign: TextAlign.center,
                  style: LimenType.labelSmall.copyWith(
                    color: scheme.onSurfaceVariant,
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Camera or library, as one short sheet.
class _SourceSheet extends StatelessWidget {
  const _SourceSheet();

  @override
  Widget build(BuildContext context) {
    final l = L.of(context);
    return LimenSheetSurface(
      child: SafeArea(
        child: Padding(
          padding: EdgeInsets.all(LimenComponentSizing.sheetPaddingInline),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            spacing: LimenComponentSizing.sheetGap,
            children: [
              LimenButton(
                label: l.publishWhatTakePhoto,
                icon: Icons.photo_camera_outlined,
                expand: true,
                onPressed: () => Navigator.of(context).pop(ImageSource.camera),
              ),
              LimenButton(
                label: l.publishWhatChooseFromLibrary,
                icon: Icons.photo_library_outlined,
                variant: LimenButtonVariant.tertiary,
                expand: true,
                onPressed: () => Navigator.of(context).pop(ImageSource.gallery),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

enum _Shape {
  wide(16 / 9),
  standard(4 / 3),
  square(1);

  const _Shape(this.ratio);
  final double ratio;
}

/// Frames one photo: drag and pinch to place it, pick a shape, confirm.
///
/// Pops with the cropped bytes, or with nothing if the person backs out.
/// `crop_your_image` does the work on the device, in Dart, so it behaves the
/// same on every platform the app runs on.
class PublishCropScreen extends StatefulWidget {
  const PublishCropScreen({super.key, required this.image});

  final Uint8List image;

  @override
  State<PublishCropScreen> createState() => _PublishCropScreenState();
}

class _PublishCropScreenState extends State<PublishCropScreen> {
  final _controller = CropController();
  _Shape _shape = _Shape.standard;
  bool _working = false;

  @override
  Widget build(BuildContext context) {
    final l = L.of(context);
    final scheme = Theme.of(context).colorScheme;

    return Scaffold(
      body: SafeArea(
        child: Column(
          children: [
            Padding(
              padding: EdgeInsets.all(LimenSpacing.s4),
              child: Row(
                spacing: LimenSpacing.s2,
                children: [
                  IconButton(
                    onPressed: _working
                        ? null
                        : () => Navigator.of(context).pop(),
                    icon: const Icon(Icons.close),
                    tooltip: l.publishCropSkip,
                  ),
                  Expanded(
                    child: Text(
                      l.publishCropTitle,
                      style: LimenType.headingSmall.copyWith(
                        color: scheme.onSurface,
                      ),
                    ),
                  ),
                ],
              ),
            ),
            Expanded(
              child: Crop(
                image: widget.image,
                controller: _controller,
                aspectRatio: _shape.ratio,
                interactive: true,
                fixCropRect: true,
                baseColor: scheme.surfaceContainerHigh,
                maskColor: scheme.scrim.withValues(alpha: 0.6),
                progressIndicator: const CircularProgressIndicator(),
                onCropped: (result) {
                  if (!mounted) return;
                  switch (result) {
                    case CropSuccess(:final croppedImage):
                      Navigator.of(context).pop(croppedImage);
                    case CropFailure():
                      setState(() => _working = false);
                      ScaffoldMessenger.of(context).showSnackBar(
                        SnackBar(content: Text(l.publishCropUnreadable)),
                      );
                  }
                },
              ),
            ),
            Padding(
              padding: EdgeInsets.all(LimenSpacing.s4),
              child: Column(
                spacing: LimenSpacing.s3,
                children: [
                  LimenSegmented<_Shape>(
                    value: _shape,
                    onChanged: (shape) {
                      setState(() => _shape = shape);
                      _controller.aspectRatio = shape.ratio;
                    },
                    options: [
                      LimenSegmentedOption(
                        value: _Shape.wide,
                        label: l.publishCropShapeWide,
                      ),
                      LimenSegmentedOption(
                        value: _Shape.standard,
                        label: l.publishCropShapeStandard,
                      ),
                      LimenSegmentedOption(
                        value: _Shape.square,
                        label: l.publishCropShapeSquare,
                      ),
                    ],
                  ),
                  LimenButton(
                    label: _working ? l.publishCropWorking : l.publishCropApply,
                    expand: true,
                    busy: _working,
                    onPressed: _working
                        ? null
                        : () {
                            setState(() => _working = true);
                            _controller.crop();
                          },
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
