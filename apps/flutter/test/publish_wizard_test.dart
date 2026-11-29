import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:limen/features/publish/publish_draft.dart';
import 'package:limen/features/publish/publish_wizard_screen.dart';
import 'package:limen/l10n/app_localizations.dart';
import 'package:limen/ui/ui.dart';

Widget _app(Widget home) => ProviderScope(
  child: MaterialApp(
    locale: const Locale('es'),
    supportedLocales: L.supportedLocales,
    localizationsDelegates: const [
      L.delegate,
      GlobalMaterialLocalizations.delegate,
      GlobalWidgetsLocalizations.delegate,
      GlobalCupertinoLocalizations.delegate,
    ],
    home: home,
  ),
);

void main() {
  group('draft gating', () {
    test('step 1 needs a title and a category', () {
      const empty = PublishDraft();
      expect(empty.canLeaveStep(0), isFalse);
      expect(
        empty.copyWith(title: 'Pan').canLeaveStep(0),
        isFalse,
        reason: 'title alone is not enough',
      );
      expect(
        empty.copyWith(title: 'Pan', categorySlug: 'food').canLeaveStep(0),
        isTrue,
      );
    });

    test('step 2 needs a price only when pesos are involved', () {
      const draft = PublishDraft(title: 'Pan', categorySlug: 'food');
      expect(draft.canLeaveStep(1), isFalse);
      expect(
        draft.copyWith(mode: ExchangeMode.trueque).canLeaveStep(1),
        isTrue,
        reason: 'a barter-only listing has no price to give',
      );
      expect(draft.copyWith(price: '1800').canLeaveStep(1), isTrue);
      expect(
        draft.copyWith(mode: ExchangeMode.both).canLeaveStep(1),
        isFalse,
        reason: 'both still involves pesos',
      );
    });

    test('exchange mode drives which chips a listing carries', () {
      const draft = PublishDraft();
      expect(draft.copyWith(mode: ExchangeMode.pesos).acceptsTrueque, isFalse);
      expect(draft.copyWith(mode: ExchangeMode.both).acceptsTrueque, isTrue);
      expect(draft.copyWith(mode: ExchangeMode.both).acceptsPesos, isTrue);
      expect(draft.copyWith(mode: ExchangeMode.trueque).acceptsPesos, isFalse);
    });
  });

  group('wizard', () {
    testWidgets('opens on step 1 with the primary action disabled', (
      tester,
    ) async {
      await tester.pumpWidget(_app(const PublishWizardScreen()));
      await tester.pumpAndSettle();

      expect(find.text('¿Qué publicás?'), findsOneWidget);
      expect(find.text('Paso 1 de 3'), findsOneWidget);

      // Nothing entered yet, so Siguiente must not advance.
      await tester.tap(find.text('Siguiente'));
      await tester.pumpAndSettle();
      expect(find.text('¿Qué publicás?'), findsOneWidget);
    });

    testWidgets('step 1 offers photos and shows the draft\'s photos', (
      tester,
    ) async {
      await tester.pumpWidget(_app(const PublishWizardScreen()));
      await tester.pumpAndSettle();

      // No photos yet: one tile invites adding, and says so in words.
      expect(find.text('Agregar fotos'), findsOneWidget);
      expect(find.byType(Image), findsNothing);
    });

    testWidgets('advances once the step is satisfied', (tester) async {
      await tester.pumpWidget(_app(const PublishWizardScreen()));
      await tester.pumpAndSettle();

      await tester.enterText(find.byType(TextField).first, 'Pan de masa madre');
      // The category picker sits below the fold in a test viewport.
      await tester.ensureVisible(find.text('Comida'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Comida'));
      await tester.pumpAndSettle();

      await tester.tap(find.text('Siguiente'));
      await tester.pumpAndSettle();
      expect(find.text('¿Cómo lo intercambiás?'), findsOneWidget);
      expect(find.text('Paso 2 de 3'), findsOneWidget);
    });

    testWidgets('the last step previews the draft through the real card', (
      tester,
    ) async {
      await tester.pumpWidget(_app(const PublishWizardScreen()));
      await tester.pumpAndSettle();

      await tester.enterText(find.byType(TextField).first, 'Pan de masa madre');
      await tester.ensureVisible(find.text('Comida'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Comida'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Siguiente'));
      await tester.pumpAndSettle();

      await tester.enterText(find.byType(TextField).first, '1800');
      await tester.pumpAndSettle();
      await tester.ensureVisible(find.text('Siguiente'));
      await tester.tap(find.text('Siguiente'));
      await tester.pumpAndSettle();

      expect(find.text('¿Dónde y cuándo?'), findsOneWidget);
      // The title typed on step 1 shows in the preview, and the price shows
      // as a pesos chip — both through the same components the feed uses.
      expect(find.text('Pan de masa madre'), findsWidgets);
      expect(find.text(r'$1800'), findsOneWidget);
      expect(find.byType(LimenCard), findsWidgets);
      expect(find.text('Publicar'), findsOneWidget);
    });
  });
}
