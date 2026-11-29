import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../data/categories.dart';
import '../../data/demo_user.dart';
import '../../l10n/app_localizations.dart';
import '../../router.dart';
import '../../theme/tokens.dart';
import '../../ui/ui.dart';

/// The categories the drawer offers as shortcuts, in the order the design
/// puts them — not the taxonomy's own order, and not all of it.
///
/// Matched by slug against [kCategories] so the two cannot drift: a slug that
/// leaves the taxonomy drops out of this list rather than rendering a blank
/// row. The same list, in the same order, as `SHORTCUT_SLUGS` in
/// apps/web/src/components/user-nav-drawer.tsx.
const _shortcutSlugs = ['services', 'food', 'goods', 'home', 'jobs'];

/// The navigation drawer.
///
/// Mirrors the web's account drawer
/// (apps/web/src/components/user-nav-drawer.tsx) entry for entry: who you
/// are, the publish call to action, category shortcuts, then settings and
/// sign-out. Both are hardcoded today, and both are meant to stop being so:
/// LMN-50 makes this structure a document the server owns and an operator
/// edits, rendered by one canonical component on both clients. Until then
/// this file is the Flutter half of a duplicated list, which is why its
/// contents are written to be easy to delete — a flat list of rows, no
/// routing logic, nothing a server-driven version would need to keep.
///
/// Rows are emoji rather than icons because the taxonomy fixture carries
/// emoji and nothing else ([CategoryConfig.emoji]), which is also what the
/// categories block on the home screen renders. LMN-50 lists the shared icon
/// allowlist the two clients would need as an open question; inventing a
/// Flutter-only icon map here would be one more thing for it to undo.
class AppNavDrawer extends StatelessWidget {
  const AppNavDrawer({super.key});

  @override
  Widget build(BuildContext context) {
    final l = L.of(context);
    final colors = LimenComponentColors.of(context);
    final scheme = Theme.of(context).colorScheme;

    final shortcuts = [
      for (final slug in _shortcutSlugs)
        ...kCategories.where((category) => category.slug == slug),
    ];

    return Drawer(
      backgroundColor: colors.sheetBackground,
      child: SafeArea(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Padding(
              padding: EdgeInsets.all(LimenComponentSizing.sheetPaddingInline),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                spacing: LimenSpacing.s4,
                children: [
                  Row(
                    spacing: LimenSpacing.s3,
                    children: [
                      LimenAvatar(
                        initials: kDemoUser.initials,
                        size: LimenAvatarSize.md,
                      ),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              l.navDrawerGreeting(kDemoUser.name),
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: LimenType.headingSmall,
                            ),
                            Text(
                              kDemoUser.subtitle(l),
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: LimenType.bodySmall.copyWith(
                                color: scheme.onSurfaceVariant,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                  LimenButton(
                    label: l.navPublish,
                    // The one row in this drawer that already has somewhere
                    // to go. Closing first, so the drawer is not left open
                    // behind the wizard and waiting on the way back.
                    onPressed: () {
                      Navigator.of(context).pop();
                      context.go(Routes.publish);
                    },
                    trailingIcon: Icons.rocket_launch_outlined,
                    expand: true,
                  ),
                ],
              ),
            ),
            Expanded(
              child: ListView(
                padding: EdgeInsets.symmetric(
                  horizontal: LimenComponentSizing.sheetPaddingInline,
                ),
                children: [
                  for (final category in shortcuts)
                    _DrawerRow(
                      leading: Text(category.emoji),
                      label: category.label(l),
                    ),
                  _DrawerRow(
                    leading: const Icon(Icons.more_horiz),
                    label: l.navDrawerOthers,
                  ),
                ],
              ),
            ),
            Divider(color: scheme.outlineVariant, height: LimenBorder.hairline),
            Padding(
              padding: EdgeInsets.symmetric(
                horizontal: LimenComponentSizing.sheetPaddingInline,
                vertical: LimenComponentSizing.sheetPaddingBlock,
              ),
              child: Column(
                children: [
                  _DrawerRow(
                    leading: const Icon(Icons.settings_outlined),
                    label: l.navDrawerSettings,
                  ),
                  _DrawerRow(
                    leading: const Icon(Icons.logout),
                    label: l.navDrawerLogout,
                    // The one row that undoes something. Coloured from the
                    // scheme's error role rather than a component token: it
                    // is prose semantics, not a destructive button.
                    tone: scheme.error,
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

/// One drawer row. Deliberately plain — see the note on [AppNavDrawer] about
/// how little of this should survive LMN-50.
class _DrawerRow extends StatelessWidget {
  const _DrawerRow({required this.leading, required this.label, this.tone});

  final Widget leading;
  final String label;
  final Color? tone;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final color = tone ?? scheme.onSurface;

    return Material(
      type: MaterialType.transparency,
      child: InkWell(
        // No destination yet: the consumer app's routes for categories,
        // settings and sign-out do not exist. A row that navigates nowhere
        // stays tappable rather than disabled, because the design is being
        // reviewed for layout and the rows have to look live.
        onTap: () {},
        borderRadius: BorderRadius.circular(LimenRadius.md),
        child: Padding(
          padding: EdgeInsets.symmetric(
            horizontal: LimenSpacing.s3,
            vertical: LimenSpacing.s3,
          ),
          child: Row(
            spacing: LimenSpacing.s3,
            children: [
              IconTheme.merge(
                data: IconThemeData(
                  color: color,
                  size: LimenType.bodyMedium.fontSize,
                ),
                child: leading,
              ),
              Expanded(
                child: Text(
                  label,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: LimenType.bodyMedium.copyWith(color: color),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
