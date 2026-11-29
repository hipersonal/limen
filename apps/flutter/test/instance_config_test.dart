import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';

/// The build-time instance layer (LMN-13).
///
/// A deployment sets its identity by *adding* three files, each shipped here as
/// a tracked `.example`. Nothing in a Dart test can run Gradle or Xcode, so
/// what these tests guard is the contract between the hook and its examples:
/// that every key a deployment is told to set is a key something actually
/// reads, and that the neutral defaults agree across the two platforms.
///
/// That is the drift worth catching. A key added to one side and forgotten on
/// the other fails silently — the build succeeds and ships the wrong identity.
void main() {
  final root = Directory.current.path;
  String read(String relative) => File('$root/$relative').readAsStringSync();

  /// `KEY = value` / `KEY=value`, ignoring comments and blank lines.
  Map<String, String> parseKeyValues(String source, String comment) {
    final out = <String, String>{};
    for (final raw in const LineSplitter().convert(source)) {
      final line = raw.trim();
      if (line.isEmpty || line.startsWith(comment)) continue;
      final split = line.indexOf('=');
      if (split <= 0) continue;
      out[line.substring(0, split).trim()] = line.substring(split + 1).trim();
    }
    return out;
  }

  group('instance layer', () {
    test('every example key is one the build actually reads', () {
      // Dart: --dart-define-from-file=instance.json
      final json =
          jsonDecode(read('instance.json.example')) as Map<String, dynamic>;
      final env = read('lib/config/env.dart');
      for (final key in json.keys) {
        expect(
          env,
          contains("'$key'"),
          reason: 'instance.json.example sets $key, which env.dart never reads',
        );
      }

      // Android: android/instance.properties
      final properties = parseKeyValues(
        read('android/instance.properties.example'),
        '#',
      );
      final gradle = read('android/app/build.gradle.kts');
      for (final key in properties.keys) {
        expect(
          gradle,
          contains('instanceProperty("$key"'),
          reason: 'instance.properties.example sets $key, which the build '
              'script never reads',
        );
      }

      // iOS: ios/Flutter/Instance.xcconfig
      final xcconfig = parseKeyValues(
        read('ios/Flutter/Instance.xcconfig.example'),
        '//',
      );
      final debug = read('ios/Flutter/Debug.xcconfig');
      final release = read('ios/Flutter/Release.xcconfig');
      for (final key in xcconfig.keys) {
        expect(
          debug,
          contains('$key ='),
          reason: 'Instance.xcconfig.example sets $key, which Debug.xcconfig '
              'declares no default for',
        );
        expect(release, contains('$key ='));
      }
    });

    test('the neutral defaults agree across platforms', () {
      final gradle = read('android/app/build.gradle.kts');
      final release = parseKeyValues(read('ios/Flutter/Release.xcconfig'), '//');
      final debug = parseKeyValues(read('ios/Flutter/Debug.xcconfig'), '//');

      expect(gradle, contains('instanceProperty("applicationId", "org.limen.app")'));
      expect(gradle, contains('instanceProperty("appName", "Limen")'));
      expect(release['LIMEN_BUNDLE_ID'], 'org.limen.app');
      expect(release['LIMEN_APP_NAME'], 'Limen');
      // Debug and Release must not drift apart: a deployment overrides both
      // from one file, so a default that differs would only show in one
      // configuration.
      expect(debug['LIMEN_BUNDLE_ID'], release['LIMEN_BUNDLE_ID']);
      expect(debug['LIMEN_APP_NAME'], release['LIMEN_APP_NAME']);
    });

    test('the hook is wired, not just declared', () {
      // Android's label must come from the placeholder the build script sets,
      // or appName would be read and then ignored.
      expect(
        read('android/app/src/main/AndroidManifest.xml'),
        contains(r'android:label="${appName}"'),
      );
      // Same for iOS: the plist and the project must reference the variables
      // rather than literals.
      expect(
        read('ios/Runner/Info.plist'),
        contains(r'<string>$(LIMEN_APP_NAME)</string>'),
      );
      final pbxproj = read('ios/Runner.xcodeproj/project.pbxproj');
      expect(pbxproj, contains(r'PRODUCT_BUNDLE_IDENTIFIER = $(LIMEN_BUNDLE_ID);'));
      expect(pbxproj, isNot(contains('PRODUCT_BUNDLE_IDENTIFIER = org.limen.app')));

      // The optional include must come after the defaults, or it could never
      // override them.
      for (final name in const ['Debug', 'Release']) {
        final source = read('ios/Flutter/$name.xcconfig');
        expect(
          source.indexOf('#include? "Instance.xcconfig"'),
          greaterThan(source.indexOf('LIMEN_BUNDLE_ID =')),
          reason: '$name.xcconfig includes the instance file before its own '
              'defaults, so the defaults would win',
        );
      }
    });

    test('the files a deployment adds are not tracked here', () {
      for (final path in const [
        'android/instance.properties',
        'ios/Flutter/Instance.xcconfig',
        'instance.json',
      ]) {
        expect(
          File('$root/$path').existsSync(),
          isFalse,
          reason: '$path is a deployment\'s own file and must not ship in Limen',
        );
      }
    });
  });
}
