import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../config/env.dart';
import '../../l10n/app_localizations.dart';
import '../../state/server_connection.dart';
import '../../theme/tokens.dart';
import '../../ui/ui.dart';

/// First screen anyone ever sees: which Limen server to use.
///
/// Limen is a network of independently operated neighbourhood marketplaces
/// rather than one service, so the app cannot assume where it belongs. This
/// screen is where that gets decided — see state/server_connection.dart.
///
/// A pinned build ([lockedServerUrlProvider]) never reaches the address
/// field; it only ever shows the retry state, because its server was chosen
/// at build time.
class ConnectScreen extends ConsumerStatefulWidget {
  const ConnectScreen({super.key});

  @override
  ConsumerState<ConnectScreen> createState() => _ConnectScreenState();
}

class _ConnectScreenState extends ConsumerState<ConnectScreen> {
  late final TextEditingController _controller = TextEditingController(
    // Pre-filled for development against a local or tailnet server. It is a
    // starting point, not a decision — see Env.defaultServerUrl.
    text: Env.defaultServerUrl,
  );
  ServerConnectFailure? _failure;
  bool _busy = false;

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    setState(() {
      _busy = true;
      _failure = null;
    });
    final failure = await ref
        .read(serverConnectionProvider.notifier)
        .connect(_controller.text);
    if (!mounted) return;
    // On success the router redirects; nothing to do here but stop spinning.
    setState(() {
      _busy = false;
      _failure = failure;
    });
  }

  Future<void> _retryLocked() async {
    setState(() => _busy = true);
    await ref.read(serverConnectionProvider.notifier).retryLocked();
    if (mounted) setState(() => _busy = false);
  }

  @override
  Widget build(BuildContext context) {
    final l = L.of(context);
    final theme = Theme.of(context);
    final locked = ref.watch(serverConnectionProvider).locked;

    return Scaffold(
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: EdgeInsets.all(LimenSpacing.s6),
            child: ConstrainedBox(
              // Reading measure: the form should not stretch on a tablet.
              constraints: const BoxConstraints(maxWidth: 420),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                mainAxisSize: MainAxisSize.min,
                spacing: LimenSpacing.s4,
                children: [
                  Icon(
                    Icons.storefront_outlined,
                    size: LimenComponentSizing.avatarSizeMd,
                    color: theme.colorScheme.primary,
                  ),
                  Text(
                    locked ? l.navBrand : l.serverConnectTitle,
                    style: LimenType.headingLarge.copyWith(
                      color: theme.colorScheme.onSurface,
                    ),
                    textAlign: TextAlign.center,
                  ),
                  Text(
                    locked ? l.serverLockedUnreachable : l.serverConnectIntro,
                    style: LimenType.bodyMedium.copyWith(
                      color: theme.colorScheme.onSurfaceVariant,
                    ),
                    textAlign: TextAlign.center,
                  ),

                  if (locked)
                    LimenButton(
                      label: l.serverConnectRetry,
                      expand: true,
                      busy: _busy,
                      onPressed: _retryLocked,
                    )
                  else ...[
                    LimenField(
                      controller: _controller,
                      enabled: !_busy,
                      label: l.serverConnectLabel,
                      hint: l.serverConnectPlaceholder,
                      keyboardType: TextInputType.url,
                      textInputAction: TextInputAction.go,
                      onSubmitted: (_) => _busy ? null : _submit(),
                      // Inline, under the field: the error is about what was
                      // typed, so it belongs beside it rather than in a
                      // snackbar that vanishes before it is read.
                      error: _failure == null
                          ? null
                          : _messageFor(l, _failure!),
                    ),
                    LimenButton(
                      label: _busy
                          ? l.serverConnectConnecting
                          : l.serverConnectAction,
                      expand: true,
                      busy: _busy,
                      onPressed: _submit,
                    ),
                    const _SuggestedServers(),
                  ],
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

String _messageFor(L l, ServerConnectFailure failure) => switch (failure) {
  ServerConnectFailure.invalidUrl => l.serverErrorInvalidUrl,
  ServerConnectFailure.insecureUrl => l.serverErrorInsecureUrl,
  ServerConnectFailure.unreachable => l.serverErrorUnreachable,
  ServerConnectFailure.notALimenServer => l.serverErrorNotALimenServer,
  ServerConnectFailure.incompatibleVersion => l.serverErrorIncompatibleVersion,
};

/// Known public servers, offered as shortcuts under the address field.
///
/// Empty by design: discovery is a typed address today. This is the seam for
/// a curated list later — filling it in means implementing the provider, not
/// rewriting this screen. Whoever does that should note it makes a
/// decentralised network depend on a central registry, which is a product
/// decision as much as a technical one.
final serverDirectoryProvider = Provider<List<({String name, String url})>>(
  (ref) => const [],
);

class _SuggestedServers extends ConsumerWidget {
  const _SuggestedServers();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final servers = ref.watch(serverDirectoryProvider);
    if (servers.isEmpty) return const SizedBox.shrink();

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: LimenSpacing.s2,
      children: [
        for (final server in servers)
          LimenButton(
            label: server.name,
            variant: LimenButtonVariant.text,
            expand: true,
            onPressed: () =>
                ref.read(serverConnectionProvider.notifier).connect(server.url),
          ),
      ],
    );
  }
}
