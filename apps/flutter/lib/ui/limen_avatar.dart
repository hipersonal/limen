import 'package:flutter/material.dart';

import '../theme/tokens.dart';

enum LimenAvatarSize { sm, md, lg }

/// Initials avatar. Photography is not wired yet (no media pipeline yet), so this renders initials only and will
/// gain an image slot when uploads land.
class LimenAvatar extends StatelessWidget {
  const LimenAvatar({
    super.key,
    required this.initials,
    this.size = LimenAvatarSize.md,
  });

  final String initials;
  final LimenAvatarSize size;

  double get _diameter => switch (size) {
    LimenAvatarSize.sm => LimenComponentSizing.avatarSizeSm,
    LimenAvatarSize.md => LimenComponentSizing.avatarSizeMd,
    LimenAvatarSize.lg => LimenComponentSizing.avatarSizeLg,
  };

  @override
  Widget build(BuildContext context) {
    final colors = LimenComponentColors.of(context);
    return Container(
      width: _diameter,
      height: _diameter,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: colors.avatarBackground,
        borderRadius: BorderRadius.circular(LimenComponentSizing.avatarRadius),
      ),
      child: Text(
        initials.toUpperCase(),
        style: LimenComponentType.avatar.copyWith(
          color: colors.avatarForeground,
          // The large avatar carries proportionally larger initials; the ratio
          // keeps it tied to the token rather than a second magic number.
          fontSize: size == LimenAvatarSize.lg
              ? LimenComponentType.avatar.fontSize! * 2
              : null,
        ),
      ),
    );
  }
}
