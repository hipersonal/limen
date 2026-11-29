import 'package:characters/characters.dart';

import '../l10n/app_localizations.dart';

/// Placeholder signed-in user for the navigation drawer.
///
/// FIXTURE — mirrors apps/web/src/data/demo-user.ts. The consumer app has no
/// auth backend yet (unlike /admin, which does), so this stands in until a
/// session is wired up, at which point it becomes a data-source swap rather
/// than a rewrite of the drawer.
class DemoUser {
  const DemoUser({required this.name});

  final String name;

  /// The status line under the greeting. Copy lives in the dictionaries, the
  /// same rule categories.dart follows.
  String subtitle(L l) => l.navDrawerSubtitle;

  /// Explicit rather than derived from a greeting sentence: the drawer shows
  /// "Hola, Roberto", and initials taken from that would read "HO".
  String get initials => name.characters.take(2).toString().toUpperCase();
}

const kDemoUser = DemoUser(name: 'Roberto');
