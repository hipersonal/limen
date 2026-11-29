import 'package:flutter_riverpod/flutter_riverpod.dart';

/// The seven onboarding steps (design option 1f / 1l).
///
/// Ordered; the index doubles as the progress position. `invite` is always
/// skippable — the design is explicit that a code is optional and location
/// alone is enough to get in.
enum OnboardingStep { welcome, invite, email, name, location, interests, done }

extension OnboardingStepX on OnboardingStep {
  bool get skippable =>
      this == OnboardingStep.invite || this == OnboardingStep.interests;
  bool get showsProgress =>
      this != OnboardingStep.welcome && this != OnboardingStep.done;
}

/// What onboarding has collected so far.
///
/// Local only: creating the account needs bearer auth and an EMAIL_BACKEND for
/// the OTP, neither of which exists yet. The
/// shape is what a future `POST /register` would take.
class OnboardingData {
  const OnboardingData({
    this.inviteCode = '',
    this.email = '',
    this.otp = '',
    this.firstName = '',
    this.lastName = '',
    this.acceptedRules = false,
    this.interests = const {},
  });

  final String inviteCode;
  final String email;
  final String otp;
  final String firstName;
  final String lastName;
  final bool acceptedRules;
  final Set<String> interests;

  /// The design asks for at least three interests before continuing.
  static const minInterests = 3;
  static const otpLength = 6;

  bool get emailLooksValid =>
      RegExp(r'^[^@\s]+@[^@\s]+\.[^@\s]+$').hasMatch(email.trim());

  /// Whether the current step has what it needs. Drives the CTA's enabled
  /// state so nobody reaches a dead end.
  bool canLeave(OnboardingStep step) => switch (step) {
    OnboardingStep.email => emailLooksValid && otp.length == otpLength,
    OnboardingStep.name => firstName.trim().isNotEmpty && acceptedRules,
    OnboardingStep.interests => interests.length >= minInterests,
    _ => true,
  };

  OnboardingData copyWith({
    String? inviteCode,
    String? email,
    String? otp,
    String? firstName,
    String? lastName,
    bool? acceptedRules,
    Set<String>? interests,
  }) => OnboardingData(
    inviteCode: inviteCode ?? this.inviteCode,
    email: email ?? this.email,
    otp: otp ?? this.otp,
    firstName: firstName ?? this.firstName,
    lastName: lastName ?? this.lastName,
    acceptedRules: acceptedRules ?? this.acceptedRules,
    interests: interests ?? this.interests,
  );
}

class OnboardingNotifier extends Notifier<OnboardingData> {
  @override
  OnboardingData build() => const OnboardingData();

  void inviteCode(String v) => state = state.copyWith(inviteCode: v);
  void email(String v) => state = state.copyWith(email: v);
  void otp(String v) => state = state.copyWith(otp: v);
  void firstName(String v) => state = state.copyWith(firstName: v);
  void lastName(String v) => state = state.copyWith(lastName: v);
  void acceptRules(bool v) => state = state.copyWith(acceptedRules: v);

  void toggleInterest(String slug) {
    final next = {...state.interests};
    next.contains(slug) ? next.remove(slug) : next.add(slug);
    state = state.copyWith(interests: next);
  }
}

final onboardingProvider = NotifierProvider<OnboardingNotifier, OnboardingData>(
  OnboardingNotifier.new,
);

class OnboardingStepNotifier extends Notifier<OnboardingStep> {
  @override
  OnboardingStep build() => OnboardingStep.welcome;

  void next() {
    final i = state.index;
    if (i < OnboardingStep.values.length - 1) {
      state = OnboardingStep.values[i + 1];
    }
  }

  void back() {
    final i = state.index;
    if (i > 0) state = OnboardingStep.values[i - 1];
  }

  /// 1g — "ver primero": browse as a guest and sign up later. Jumps straight
  /// past the form rather than being a separate flow.
  void browseAsGuest() => state = OnboardingStep.done;
}

final onboardingStepProvider =
    NotifierProvider<OnboardingStepNotifier, OnboardingStep>(
      OnboardingStepNotifier.new,
    );
