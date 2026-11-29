import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:limen/features/onboarding/onboarding_screen.dart';
import 'package:limen/features/onboarding/onboarding_state.dart';
import 'package:limen/l10n/app_localizations.dart';

Widget _app() => ProviderScope(
  child: MaterialApp(
    locale: const Locale('es'),
    supportedLocales: L.supportedLocales,
    localizationsDelegates: const [
      L.delegate,
      GlobalMaterialLocalizations.delegate,
      GlobalWidgetsLocalizations.delegate,
      GlobalCupertinoLocalizations.delegate,
    ],
    home: const OnboardingScreen(),
  ),
);

void main() {
  group('step gating', () {
    test('email needs a plausible address AND a full code', () {
      const data = OnboardingData();
      expect(data.canLeave(OnboardingStep.email), isFalse);
      expect(
        data
            .copyWith(email: 'roberto@ejemplo.com')
            .canLeave(OnboardingStep.email),
        isFalse,
        reason: 'the code is still missing',
      );
      expect(
        data
            .copyWith(email: 'not-an-email', otp: '123456')
            .canLeave(OnboardingStep.email),
        isFalse,
      );
      expect(
        data
            .copyWith(email: 'roberto@ejemplo.com', otp: '123456')
            .canLeave(OnboardingStep.email),
        isTrue,
      );
    });

    test('name needs a first name and accepted rules', () {
      const data = OnboardingData();
      expect(
        data.copyWith(firstName: 'Roberto').canLeave(OnboardingStep.name),
        isFalse,
      );
      expect(
        data
            .copyWith(firstName: 'Roberto', acceptedRules: true)
            .canLeave(OnboardingStep.name),
        isTrue,
      );
    });

    test('interests need at least three, as the design states', () {
      const data = OnboardingData();
      expect(
        data
            .copyWith(interests: {'food', 'tech'})
            .canLeave(OnboardingStep.interests),
        isFalse,
      );
      expect(
        data
            .copyWith(interests: {'food', 'tech', 'home'})
            .canLeave(OnboardingStep.interests),
        isTrue,
      );
    });

    test('the invite code is always skippable', () {
      expect(OnboardingStep.invite.skippable, isTrue);
      expect(
        const OnboardingData().canLeave(OnboardingStep.invite),
        isTrue,
        reason: 'entering without a code must always be possible',
      );
    });
  });

  group('flow', () {
    testWidgets('opens on the welcome step with no progress bar', (
      tester,
    ) async {
      await tester.pumpWidget(_app());
      await tester.pumpAndSettle();
      expect(find.text('Tu barrio, a mano'), findsOneWidget);
      expect(OnboardingStep.welcome.showsProgress, isFalse);
    });

    testWidgets('continues into the optional invite step', (tester) async {
      await tester.pumpWidget(_app());
      await tester.pumpAndSettle();

      await tester.tap(find.text('Continuar'));
      await tester.pumpAndSettle();
      expect(find.text('¿Tenés un código de invitación?'), findsOneWidget);
      // Skippable, so the secondary action is present.
      expect(find.text('Omitir'), findsOneWidget);
    });

    testWidgets('guest-first (1g) skips the form entirely', (tester) async {
      await tester.pumpWidget(_app());
      await tester.pumpAndSettle();

      await tester.tap(find.text('Ver primero el barrio'));
      await tester.pumpAndSettle();

      // Straight to the final screen — browse now, sign up later.
      expect(find.text('Empezar'), findsOneWidget);
      expect(find.text('Deslizá el mapa'), findsOneWidget);
    });
  });
}
