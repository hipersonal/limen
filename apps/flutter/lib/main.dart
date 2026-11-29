import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'l10n/app_localizations.dart';
import 'router.dart';
import 'state/app_state.dart';
import 'state/server_connection.dart';

void main() {
  runApp(const ProviderScope(child: LimenApp()));
}

class LimenApp extends ConsumerWidget {
  const LimenApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final theme = ref.watch(appThemeProvider);
    final server = ref.watch(activeServerProvider);

    return MaterialApp.router(
      // The deployment names the window, the task switcher and the browser
      // tab — this app is one client for a network of independently operated
      // servers, so its title belongs to whichever one it is pointed at. The
      // dictionary's own name is the pre-connection fallback.
      onGenerateTitle: (context) => server != null && server.name.isNotEmpty
          ? server.name
          : L.of(context).navBrand,
      debugShowCheckedModeBanner: false,

      // Generated from packages/ui/tokens/** (see theme/tokens.dart), with
      // the connected deployment's brand colours overlaid — see
      // appThemeProvider and theme/brand_scheme.dart.
      theme: theme.light,
      darkTheme: theme.dark,
      themeMode: ref.watch(themeModeProvider),

      // Copy is generated from apps/web/src/i18n/{es,en}.json — see l10n.yaml.
      locale: ref.watch(localeProvider),
      supportedLocales: L.supportedLocales,
      localizationsDelegates: const [
        L.delegate,
        GlobalMaterialLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
      ],

      routerConfig: ref.watch(routerProvider),
    );
  }
}
