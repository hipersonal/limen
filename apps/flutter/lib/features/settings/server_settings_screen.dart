import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/app_localizations.dart';
import '../../state/server_connection.dart';
import '../../theme/tokens.dart';
import '../../ui/ui.dart';
import '../branding/brand_mark.dart';

/// Which server this app is connected to, and how to leave it.
class ServerSettingsScreen extends ConsumerWidget {
  const ServerSettingsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L.of(context);
    final theme = Theme.of(context);
    final connectionState = ref.watch(serverConnectionProvider);
    final server = connectionState.connection;

    return Scaffold(
      appBar: AppBar(title: Text(l.serverSettingsTitle)),
      body: server == null
          ? const SizedBox.shrink()
          : ListView(
              padding: EdgeInsets.all(LimenSpacing.s4),
              children: [
                // The mark above the address, so "which server am I on" is
                // answered by the deployment's own identity first and by its
                // URL second. This is also the one screen where an operator
                // can check that the logo they uploaded actually reaches the
                // app.
                Align(
                  alignment: AlignmentDirectional.centerStart,
                  child: BrandMark(fallbackName: l.navBrand),
                ),
                SizedBox(height: LimenSpacing.s6),
                _Field(
                  label: l.serverSettingsConnectedTo,
                  value: server.name,
                  detail: server.origin.toString(),
                ),
                if (server.description.isNotEmpty) ...[
                  SizedBox(height: LimenSpacing.s4),
                  Text(
                    server.description,
                    style: LimenType.bodyMedium.copyWith(
                      color: theme.colorScheme.onSurfaceVariant,
                    ),
                  ),
                ],
                SizedBox(height: LimenSpacing.s6),
                // Surfaced deliberately: the connected server chooses the tile
                // host, so that host sees the map viewport of everyone using
                // this server. Naming it is the honest mitigation.
                _Field(
                  label: l.serverSettingsTileHost,
                  value: Uri.tryParse(server.tileUrl)?.host ?? server.tileUrl,
                ),

                if (!connectionState.locked) ...[
                  SizedBox(height: LimenSpacing.s8),
                  LimenButton(
                    label: l.serverSettingsDisconnect,
                    variant: LimenButtonVariant.text,
                    icon: Icons.logout,
                    onPressed: () => ref
                        .read(serverConnectionProvider.notifier)
                        .disconnect(),
                  ),
                  SizedBox(height: LimenSpacing.s2),
                  Text(
                    l.serverSettingsDisconnectHint,
                    style: LimenType.bodySmall.copyWith(
                      color: theme.colorScheme.onSurfaceVariant,
                    ),
                  ),
                ],
              ],
            ),
    );
  }
}

class _Field extends StatelessWidget {
  const _Field({required this.label, required this.value, this.detail});

  final String label;
  final String value;
  final String? detail;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: LimenSpacing.s1,
      children: [
        Text(
          label,
          style: LimenType.labelMedium.copyWith(
            color: theme.colorScheme.onSurfaceVariant,
          ),
        ),
        Text(
          value,
          style: LimenType.headingSmall.copyWith(
            color: theme.colorScheme.onSurface,
          ),
        ),
        if (detail != null)
          Text(
            detail!,
            style: LimenType.bodySmall.copyWith(
              color: theme.colorScheme.onSurfaceVariant,
            ),
          ),
      ],
    );
  }
}
