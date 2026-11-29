import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import 'features/connect/connect_screen.dart';
import 'features/home/home_screen.dart';
import 'features/onboarding/onboarding_screen.dart';
import 'features/publish/publish_camera_screen.dart';
import 'features/publish/publish_wizard_screen.dart';
import 'features/settings/server_settings_screen.dart';
import 'state/server_connection.dart';
import 'theme/tokens.dart';
import 'ui/ui.dart';

/// Application routes.
///
/// Only `/connect`, `/` and `/settings/server` are implemented. The rest are
/// declared so navigation, deep links and the Publicar CTAs have real
/// destinations, but they render [_Blocked] until their backend prerequisite
/// exists. Declaring them beats leaving
/// them out: the blocker is visible in code rather than tracked elsewhere.
///
/// Nothing but `/connect` is reachable without a server, because every screen
/// below it renders data from one. The redirect enforces that in one place
/// rather than each screen checking for itself.
final routerProvider = Provider<GoRouter>((ref) {
  // Rebuilding the router on every state change would throw away navigation
  // state, so the redirect is re-run through a listenable instead.
  final refresh = _ConnectionRefresh(ref);
  ref.onDispose(refresh.dispose);

  return GoRouter(
    initialLocation: Routes.starting,
    refreshListenable: refresh,
    redirect: (context, state) {
      final status = ref.read(serverConnectionProvider).status;
      final location = state.matchedLocation;

      return switch (status) {
        // Stored connection still being read. Hold on the splash rather than
        // flashing the connect screen at someone who already has a server.
        ServerStatus.unknown =>
          location == Routes.starting ? null : Routes.starting,
        ServerStatus.disconnected =>
          location == Routes.connect ? null : Routes.connect,
        ServerStatus.connected =>
          location == Routes.starting || location == Routes.connect
              ? Routes.home
              : null,
      };
    },
    routes: [
      GoRoute(
        path: Routes.starting,
        name: 'starting',
        builder: (context, state) =>
            const Scaffold(body: Center(child: CircularProgressIndicator())),
      ),
      GoRoute(
        path: Routes.connect,
        name: 'connect',
        builder: (context, state) => const ConnectScreen(),
      ),
      GoRoute(
        path: Routes.serverSettings,
        name: 'serverSettings',
        builder: (context, state) => const ServerSettingsScreen(),
      ),
      GoRoute(
        path: Routes.home,
        name: 'home',
        builder: (context, state) => const HomeScreen(),
      ),
      GoRoute(
        path: Routes.publish,
        name: 'publish',
        // The wizard is built; only its submit is blocked (no POST /listings),
        // which the last step says out loud rather than failing silently.
        builder: (context, state) => const PublishWizardScreen(),
      ),
      GoRoute(
        path: Routes.publishCamera,
        name: 'publishCamera',
        builder: (context, state) => const PublishCameraScreen(),
      ),
      GoRoute(
        path: Routes.listing,
        name: 'listing',
        builder: (context, state) => _Blocked(
          screen: 'Listing detail — ${state.pathParameters['slug']}',
          blockedBy: 'No Listing model; GET /listings/{slug} does not exist.',
        ),
      ),
      GoRoute(
        path: Routes.onboarding,
        name: 'onboarding',
        // The seven steps are built; account creation is what is blocked
        // (bearer auth + EMAIL_BACKEND for the OTP), so the resend control is
        // inert rather than absent.
        builder: (context, state) => const OnboardingScreen(),
      ),
    ],
    errorBuilder: (context, state) =>
        _Blocked(screen: 'Not found', blockedBy: 'No route for ${state.uri}'),
  );
});

/// Route paths in one place so the CTAs and deep links agree.
abstract final class Routes {
  const Routes._();

  static const starting = '/starting';
  static const connect = '/connect';
  static const serverSettings = '/settings/server';
  static const home = '/';
  static const publish = '/publicar';
  static const publishCamera = '/publicar/camara';
  static const listing = '/listings/:slug';
  static const onboarding = '/onboarding';
}

/// Bridges the connection provider to go_router's refresh mechanism.
class _ConnectionRefresh extends ChangeNotifier {
  _ConnectionRefresh(Ref ref) {
    ref.listen(serverConnectionProvider, (previous, next) {
      if (previous?.status != next.status) notifyListeners();
    });
  }
}

/// Placeholder naming the screen and the exact reason it cannot be built yet.
class _Blocked extends StatelessWidget {
  const _Blocked({required this.screen, required this.blockedBy});

  final String screen;
  final String blockedBy;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Scaffold(
      appBar: AppBar(title: Text(screen)),
      body: Center(
        child: Padding(
          padding: EdgeInsets.all(LimenSpacing.s8),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            spacing: LimenSpacing.s4,
            children: [
              Icon(
                Icons.construction_outlined,
                size: LimenComponentSizing.avatarSizeMd,
                color: theme.colorScheme.onSurfaceVariant,
              ),
              Text(
                blockedBy,
                textAlign: TextAlign.center,
                style: LimenType.bodyMedium.copyWith(
                  color: theme.colorScheme.onSurfaceVariant,
                ),
              ),
              LimenButton(
                label: 'Back to map',
                variant: LimenButtonVariant.text,
                onPressed: () => context.go(Routes.home),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
