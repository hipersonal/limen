import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../data/categories.dart';
import '../../l10n/app_localizations.dart';
import '../../router.dart';
import '../../theme/tokens.dart';
import '../../ui/ui.dart';
import 'onboarding_state.dart';

/// Onboarding — the full seven steps (design option 1f / 1l), with 1g's
/// guest-first pacing offered as a second action on the welcome step rather
/// than as a separate flow.
///
/// Bienvenida → código (opcional) → email + OTP → nombre → ubicación →
/// intereses → listo.
///
/// Composition only: chrome comes from lib/ui, values from the token tiers.
class OnboardingScreen extends ConsumerWidget {
  const OnboardingScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L.of(context);
    final scheme = Theme.of(context).colorScheme;
    final step = ref.watch(onboardingStepProvider);
    final data = ref.watch(onboardingProvider);
    final steps = ref.read(onboardingStepProvider.notifier);

    // The last step's CTA leaves onboarding; everything before it advances.
    final isDone = step == OnboardingStep.done;

    return Scaffold(
      body: SafeArea(
        child: Column(
          children: [
            if (step.showsProgress)
              Padding(
                padding: EdgeInsets.all(LimenSpacing.s4),
                child: Row(
                  spacing: LimenSpacing.s3,
                  children: [
                    IconButton(
                      onPressed: steps.back,
                      icon: const Icon(Icons.arrow_back),
                      tooltip: l.onboardingBack,
                    ),
                    Expanded(
                      child: LimenStepProgress(
                        // Progress covers the five collecting steps; the
                        // welcome and done screens bracket the flow.
                        step: step.index - 1,
                        total: OnboardingStep.values.length - 2,
                      ),
                    ),
                  ],
                ),
              ),

            Expanded(
              child: ListView(
                padding: EdgeInsets.all(LimenSpacing.s6),
                children: [
                  switch (step) {
                    OnboardingStep.welcome => const _Welcome(),
                    OnboardingStep.invite => const _Invite(),
                    OnboardingStep.email => const _Email(),
                    OnboardingStep.name => const _Name(),
                    OnboardingStep.location => const _Location(),
                    OnboardingStep.interests => const _Interests(),
                    OnboardingStep.done => const _Done(),
                  },
                ],
              ),
            ),

            Padding(
              padding: EdgeInsets.all(LimenSpacing.s6),
              child: Column(
                spacing: LimenSpacing.s2,
                children: [
                  LimenButton(
                    label: isDone
                        ? l.onboardingDoneStart
                        : l.onboardingContinue,
                    expand: true,
                    onPressed: data.canLeave(step)
                        ? () => isDone ? context.go(Routes.home) : steps.next()
                        : null,
                  ),
                  if (step.skippable)
                    LimenButton(
                      label: l.onboardingSkip,
                      variant: LimenButtonVariant.text,
                      expand: true,
                      onPressed: steps.next,
                    ),
                  if (step == OnboardingStep.welcome)
                    LimenButton(
                      label: l.onboardingWelcomeBrowse,
                      variant: LimenButtonVariant.text,
                      expand: true,
                      onPressed: steps.browseAsGuest,
                    ),
                  if (step == OnboardingStep.interests)
                    Text(
                      l.onboardingInterestsChosen('${data.interests.length}'),
                      style: LimenType.labelSmall.copyWith(
                        color: scheme.onSurfaceVariant,
                      ),
                    ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _Welcome extends StatelessWidget {
  const _Welcome();

  @override
  Widget build(BuildContext context) {
    final l = L.of(context);
    final scheme = Theme.of(context).colorScheme;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: LimenSpacing.s4,
      children: [
        Icon(
          Icons.storefront_outlined,
          size: LimenComponentSizing.avatarSizeLg,
          color: scheme.primary,
        ),
        Text(
          l.onboardingWelcomeTitle,
          style: LimenType.displaySmall.copyWith(color: scheme.onSurface),
        ),
        Text(
          l.onboardingWelcomeBody,
          style: LimenType.bodyLarge.copyWith(color: scheme.onSurfaceVariant),
        ),
      ],
    );
  }
}

class _Invite extends ConsumerWidget {
  const _Invite();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L.of(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: LimenSpacing.s5,
      children: [
        LimenSectionHeader(
          title: l.onboardingInviteTitle,
          subtitle: l.onboardingInviteBody,
        ),
        LimenField(
          label: l.onboardingInviteLabel,
          textInputAction: TextInputAction.next,
          onChanged: ref.read(onboardingProvider.notifier).inviteCode,
        ),
      ],
    );
  }
}

class _Email extends ConsumerWidget {
  const _Email();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L.of(context);
    final data = ref.watch(onboardingProvider);
    final notifier = ref.read(onboardingProvider.notifier);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: LimenSpacing.s5,
      children: [
        LimenSectionHeader(
          title: l.onboardingEmailTitle,
          subtitle: l.onboardingEmailBody,
        ),
        LimenField(
          label: l.onboardingEmailLabel,
          hint: l.onboardingEmailHint,
          keyboardType: TextInputType.emailAddress,
          onChanged: notifier.email,
        ),
        // The code step only appears once the address is plausible — asking
        // for a code before an email exists would be asking for nothing.
        if (data.emailLooksValid) ...[
          Text(l.onboardingEmailSent(data.email)),
          LimenField(
            label: l.onboardingEmailLabel,
            keyboardType: TextInputType.number,
            maxLength: OnboardingData.otpLength,
            onChanged: notifier.otp,
          ),
          LimenButton(
            label: l.onboardingEmailResend,
            variant: LimenButtonVariant.text,
            // Sending is blocked on EMAIL_BACKEND, so the control is present
            // but inert rather than pretending to work.
            onPressed: null,
          ),
        ],
      ],
    );
  }
}

class _Name extends ConsumerWidget {
  const _Name();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L.of(context);
    final scheme = Theme.of(context).colorScheme;
    final data = ref.watch(onboardingProvider);
    final notifier = ref.read(onboardingProvider.notifier);
    final initials = data.firstName.isEmpty
        ? '?'
        : data.firstName.characters.take(2).toString();

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: LimenSpacing.s5,
      children: [
        LimenSectionHeader(
          title: l.onboardingNameTitle,
          subtitle: l.onboardingNameBody,
        ),
        Center(
          child: LimenAvatar(initials: initials, size: LimenAvatarSize.lg),
        ),
        LimenField(label: l.onboardingNameFirst, onChanged: notifier.firstName),
        LimenField(label: l.onboardingNameLast, onChanged: notifier.lastName),
        Row(
          spacing: LimenSpacing.s3,
          children: [
            Switch(value: data.acceptedRules, onChanged: notifier.acceptRules),
            Expanded(
              child: Text(
                l.onboardingNameRules,
                style: LimenType.bodyMedium.copyWith(color: scheme.onSurface),
              ),
            ),
          ],
        ),
      ],
    );
  }
}

class _Location extends ConsumerWidget {
  const _Location();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L.of(context);
    final scheme = Theme.of(context).colorScheme;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: LimenSpacing.s5,
      children: [
        LimenSectionHeader(
          title: l.onboardingLocationTitle,
          subtitle: l.onboardingLocationBody,
        ),
        LimenCard(
          child: Row(
            spacing: LimenComponentSizing.cardGap,
            children: [
              Icon(Icons.my_location, color: scheme.primary),
              Expanded(
                child: Text(
                  l.publishWhereZoneValue,
                  style: LimenType.bodyMedium.copyWith(color: scheme.onSurface),
                ),
              ),
              LimenButton(
                label: l.onboardingLocationChange,
                variant: LimenButtonVariant.text,
                onPressed: () {},
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class _Interests extends ConsumerWidget {
  const _Interests();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L.of(context);
    final data = ref.watch(onboardingProvider);
    final notifier = ref.read(onboardingProvider.notifier);
    final locale = Localizations.localeOf(context).languageCode;
    final categories =
        ref.watch(listingCategoriesProvider).asData?.value ?? const [];

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: LimenSpacing.s5,
      children: [
        LimenSectionHeader(
          title: l.onboardingInterestsTitle,
          subtitle: l.onboardingInterestsBody,
        ),
        Wrap(
          spacing: LimenSpacing.s2,
          runSpacing: LimenSpacing.s2,
          children: [
            for (final category in categories.where((c) => c.slug != 'all'))
              LimenChip(
                label: category.label(l, locale),
                leading: Text(category.emoji),
                tone: LimenChipTone.pesos,
                selected: data.interests.contains(category.slug),
                onTap: () => notifier.toggleInterest(category.slug),
              ),
          ],
        ),
      ],
    );
  }
}

class _Done extends ConsumerWidget {
  const _Done();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L.of(context);
    final scheme = Theme.of(context).colorScheme;
    final data = ref.watch(onboardingProvider);

    Widget tip(IconData icon, String title, String body) => LimenCard(
      child: Row(
        spacing: LimenComponentSizing.cardGap,
        children: [
          Icon(icon, color: scheme.primary),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: LimenType.labelLarge.copyWith(color: scheme.onSurface),
                ),
                Text(
                  body,
                  style: LimenType.bodySmall.copyWith(
                    color: scheme.onSurfaceVariant,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: LimenSpacing.s5,
      children: [
        Icon(
          Icons.check_circle_outline,
          size: LimenComponentSizing.avatarSizeLg,
          color: scheme.primary,
        ),
        LimenSectionHeader(
          title: l.onboardingDoneTitle(
            data.firstName.isEmpty ? '' : data.firstName,
          ),
          subtitle: l.onboardingDoneBody,
        ),
        tip(
          Icons.swipe_outlined,
          l.onboardingDoneTipMapTitle,
          l.onboardingDoneTipMapBody,
        ),
        tip(
          Icons.swap_horiz,
          l.onboardingDoneTipTruequeTitle,
          l.onboardingDoneTipTruequeBody,
        ),
      ],
    );
  }
}
