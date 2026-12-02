import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:limen/data/categories.dart';
import 'package:limen/features/listing/listing_category_badges.dart';
import 'package:limen/l10n/app_localizations.dart';

void main() {
  testWidgets(
    'shows configured labels and titles hidden categories',
    (tester) async {
      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            listingCategoriesProvider.overrideWith(
              (ref) async => const [
                CategoryConfig(slug: 'pets', emoji: '🐾', nameEs: 'Mascotas'),
                CategoryConfig(slug: 'food', emoji: '🍕', nameEs: 'Comida'),
                CategoryConfig(slug: 'home', emoji: '🏠', nameEs: 'Hogar'),
                CategoryConfig(slug: 'garden', emoji: '🌱', nameEs: 'Jardín'),
              ],
            ),
          ),
          child: MaterialApp(
            locale: const Locale('es'),
            supportedLocales: L.supportedLocales,
            localizationsDelegates: const [
              L.delegate,
              GlobalMaterialLocalizations.delegate,
              GlobalWidgetsLocalizations.delegate,
              GlobalCupertinoLocalizations.delegate,
            ],
            home: const Scaffold(
              body: ListingCategoryBadges(
                slugs: ['pets', 'food', 'home', 'garden'],
              ),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('Mascotas'), findsOneWidget);
      expect(find.text('Comida'), findsOneWidget);
      expect(find.text('Hogar'), findsOneWidget);
      expect(find.text('+1'), findsOneWidget);
      expect(find.byTooltip('Jardín'), findsOneWidget);
    },
  );

  testWidgets(
    'falls back to category slugs while the catalogue is unavailable',
    (tester) async {
      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            listingCategoriesProvider.overrideWith(
              (ref) async => throw Exception('offline'),
            ),
          ],
          child: MaterialApp(
            locale: const Locale('es'),
            supportedLocales: L.supportedLocales,
            localizationsDelegates: const [
              L.delegate,
              GlobalMaterialLocalizations.delegate,
              GlobalWidgetsLocalizations.delegate,
              GlobalCupertinoLocalizations.delegate,
            ],
            home: const Scaffold(
              body: ListingCategoryBadges(slugs: ['pets']),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('pets'), findsOneWidget);
    },
  );
}
