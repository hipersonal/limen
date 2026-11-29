import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:limen/state/app_state.dart';
import 'package:limen/theme/tokens.dart';

void main() {
  test('city selection starts from the configured default and can change', () {
    final container = ProviderContainer();
    addTearDown(container.dispose);

    expect(container.read(selectedCityProvider), 'example');

    container.read(selectedCityProvider.notifier).select('other');
    expect(container.read(selectedCityProvider), 'other');
  });

  test('theme mode follows the device by default', () {
    final container = ProviderContainer();
    addTearDown(container.dispose);

    expect(container.read(themeModeProvider), ThemeMode.system);
  });

  test(
    'generated tokens carry the Limen olive surfaces and indigo primary',
    () {
      // Guards the token pipeline: if `npm run build:tokens` stops emitting
      // Dart, or the palette shifts unintentionally, this fails rather than
      // silently drifting from the web app.
      expect(LimenColorsLight.surface, const Color(0xFFFDFDF8));
      expect(LimenColorsLight.onSurface, const Color(0xFF1C1C18));
      expect(LimenColorsLight.primary, const Color(0xFF3745ED));
      expect(LimenColorsDark.surface, const Color(0xFF11110E));
    },
  );
}
