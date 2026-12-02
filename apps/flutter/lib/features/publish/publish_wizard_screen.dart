import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../data/categories.dart';
import '../../state/app_state.dart';
import '../../l10n/app_localizations.dart';
import '../../router.dart';
import '../../theme/tokens.dart';
import '../../ui/ui.dart';
import 'listings_repository.dart';
import 'publish_draft.dart';
import 'publish_photos.dart';

/// Whether a publish request is in flight, so the button can't fire twice.
class _Publishing extends Notifier<bool> {
  @override
  bool build() => false;

  void set(bool value) => state = value;
}

final _publishingProvider = NotifierProvider<_Publishing, bool>(
  _Publishing.new,
);

/// Nueva publicación — the three-step wizard (design option 1d / 1j).
///
/// Qué → Cómo → Dónde, with a live preview on the last step. One screen with
/// a step index rather than three routes: the draft is a single object and
/// back/forward must not lose it, which route-per-step makes harder for no
/// gain — the flow is linear and never deep-linked into.
///
/// Composition only: every visual comes from lib/ui components, which in turn
/// read the component token tier. No colour, radius or padding is set here.
class PublishWizardScreen extends ConsumerWidget {
  const PublishWizardScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L.of(context);
    final scheme = Theme.of(context).colorScheme;
    final step = ref.watch(publishStepProvider);
    final draft = ref.watch(publishDraftProvider);
    final steps = ref.read(publishStepProvider.notifier);
    final last = step == PublishStep.total - 1;
    final publishing = ref.watch(_publishingProvider);

    return Scaffold(
      body: SafeArea(
        child: Column(
          children: [
            Padding(
              padding: EdgeInsets.all(LimenSpacing.s4),
              child: Column(
                spacing: LimenSpacing.s3,
                children: [
                  Row(
                    spacing: LimenSpacing.s2,
                    children: [
                      IconButton(
                        onPressed: () =>
                            step == 0 ? context.go(Routes.home) : steps.back(),
                        icon: Icon(step == 0 ? Icons.close : Icons.arrow_back),
                        tooltip: step == 0 ? l.publishClose : l.publishBack,
                      ),
                      Expanded(
                        child: Text(
                          l.publishTitle,
                          style: LimenType.headingSmall.copyWith(
                            color: scheme.onSurface,
                          ),
                        ),
                      ),
                      Text(
                        l.publishStep('${step + 1}', '${PublishStep.total}'),
                        style: LimenType.labelSmall.copyWith(
                          color: scheme.onSurfaceVariant,
                        ),
                      ),
                    ],
                  ),
                  LimenStepProgress(
                    step: step,
                    total: PublishStep.total,
                    semanticLabel: l.publishTitle,
                  ),
                ],
              ),
            ),

            Expanded(
              child: ListView(
                padding: EdgeInsets.symmetric(
                  horizontal: LimenSpacing.s4,
                  vertical: LimenSpacing.s2,
                ),
                children: [
                  switch (step) {
                    0 => const _StepWhat(),
                    1 => const _StepHow(),
                    _ => const _StepWhere(),
                  },
                ],
              ),
            ),

            Padding(
              padding: EdgeInsets.all(LimenSpacing.s4),
              child: Row(
                spacing: LimenSpacing.s3,
                children: [
                  if (step > 0)
                    LimenButton(
                      label: l.publishBack,
                      variant: LimenButtonVariant.text,
                      onPressed: steps.back,
                    ),
                  Expanded(
                    child: LimenButton(
                      label: last ? l.publishSubmit : l.publishNext,
                      expand: true,
                      trailingIcon: last ? null : Icons.arrow_forward,
                      busy: publishing,
                      onPressed: draft.canLeaveStep(step) && !publishing
                          ? () => last ? _submit(context, ref) : steps.next()
                          : null,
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

  /// Posts the listing and says how it went. Everything that needs the
  /// context or the router is read before the await, because the screen can
  /// be gone by the time the server answers.
  Future<void> _submit(BuildContext context, WidgetRef ref) async {
    final l = L.of(context);
    final messenger = ScaffoldMessenger.of(context);
    final router = GoRouter.of(context);
    final publishing = ref.read(_publishingProvider.notifier);

    publishing.set(true);
    final result = await ref
        .read(listingsRepositoryProvider)
        .publish(
          ref.read(publishDraftProvider),
          city: ref.read(selectedCityProvider),
        );
    publishing.set(false);

    switch (result) {
      case PublishOk():
        ref.read(publishDraftProvider.notifier).reset();
        ref.read(publishStepProvider.notifier).reset();
        router.go(Routes.home);
        messenger.showSnackBar(SnackBar(content: Text(l.publishDoneSnackbar)));
      case PublishNeedsAccount():
        messenger.showSnackBar(
          SnackBar(content: Text(l.publishErrorUnauthorized)),
        );
      case PublishRefused(:final code):
        messenger.showSnackBar(SnackBar(content: Text(_refusal(l, code))));
      case PublishUnreachable():
        messenger.showSnackBar(SnackBar(content: Text(l.publishErrorGeneric)));
    }
  }

  /// The server's error code as copy; unknown codes get the generic line.
  String _refusal(L l, String code) => switch (code) {
    'title_required' => l.publishErrorTitleRequired,
    'title_too_long' => l.publishErrorTitleTooLong,
    'invalid_category' => l.publishErrorInvalidCategory,
    'invalid_listing_kind' => l.publishErrorInvalidListingKind,
    'invalid_tag' => l.publishErrorInvalidTag,
    'too_many_tags' => l.publishErrorTooManyTags,
    'invalid_mode' => l.publishErrorInvalidMode,
    'price_required' => l.publishErrorPriceRequired,
    'invalid_price' => l.publishErrorInvalidPrice,
    'invalid_availability' => l.publishErrorInvalidAvailability,
    'description_too_long' => l.publishErrorDescriptionTooLong,
    'pickup_too_long' => l.publishErrorPickupTooLong,
    'unknown_city' => l.publishErrorUnknownCity,
    'invalid_location' => l.publishErrorInvalidLocation,
    'too_many_images' => l.publishErrorTooManyImages,
    'unsupported_type' => l.publishErrorUnsupportedType,
    'image_too_large' => l.publishErrorImageTooLarge,
    'empty_file' => l.publishErrorEmptyFile,
    _ => l.publishErrorGeneric,
  };
}

// ---------------------------------------------------------------------------
// Step 1 — Qué
// ---------------------------------------------------------------------------

class _StepWhat extends ConsumerWidget {
  const _StepWhat();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L.of(context);
    final draft = ref.watch(publishDraftProvider);
    final notifier = ref.read(publishDraftProvider.notifier);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: LimenSpacing.s5,
      children: [
        LimenSectionHeader(
          title: l.publishWhatTitle,
          subtitle: l.publishWhatSubtitle,
        ),
        LimenSegmented<ListingKind>(
          value: draft.kind,
          onChanged: notifier.kind,
          options: [
            LimenSegmentedOption(
              value: ListingKind.goods,
              label: l.publishWhatGoods,
            ),
            LimenSegmentedOption(
              value: ListingKind.services,
              label: l.publishWhatServices,
            ),
          ],
        ),
        const PublishPhotoStrip(),
        LimenField(
          label: l.publishWhatTitleLabel,
          hint: l.publishWhatTitleHint,
          maxLength: PublishDraft.titleMax,
          onChanged: notifier.title,
        ),
        _CategoryPicker(
          label: l.publishWhatCategory,
          selected: draft.categorySlug,
          onSelect: notifier.category,
        ),
      ],
    );
  }
}

class _CategoryPicker extends ConsumerWidget {
  const _CategoryPicker({
    required this.label,
    required this.selected,
    required this.onSelect,
  });

  final String label;
  final String? selected;
  final ValueChanged<String> onSelect;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L.of(context);
    final scheme = Theme.of(context).colorScheme;
    final locale = Localizations.localeOf(context).languageCode;
    final catalog = ref.watch(listingCategoriesProvider);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: LimenSpacing.s2,
      children: [
        Text(
          label,
          style: LimenType.labelMedium.copyWith(color: scheme.onSurfaceVariant),
        ),
        catalog.when(
          data: (categories) => Wrap(
            spacing: LimenSpacing.s2,
            runSpacing: LimenSpacing.s2,
            children: [
              for (final category in categories.where((c) => c.slug != 'all'))
                LimenChip(
                  label: category.label(l, locale),
                  leading: Text(category.emoji),
                  selected: selected == category.slug,
                  tone: LimenChipTone.pesos,
                  onTap: () => onSelect(category.slug),
                ),
            ],
          ),
          loading: () => const LinearProgressIndicator(),
          error: (error, stackTrace) => Text(l.publishErrorGeneric),
        ),
      ],
    );
  }
}

// ---------------------------------------------------------------------------
// Step 2 — Cómo
// ---------------------------------------------------------------------------

class _StepHow extends ConsumerWidget {
  const _StepHow();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L.of(context);
    final scheme = Theme.of(context).colorScheme;
    final draft = ref.watch(publishDraftProvider);
    final notifier = ref.read(publishDraftProvider.notifier);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: LimenSpacing.s5,
      children: [
        LimenSectionHeader(
          title: l.publishHowTitle,
          subtitle: l.publishHowSubtitle,
        ),
        LimenSegmented<ExchangeMode>(
          value: draft.mode,
          onChanged: notifier.mode,
          options: [
            LimenSegmentedOption(
              value: ExchangeMode.pesos,
              label: l.publishHowModePesos,
            ),
            LimenSegmentedOption(
              value: ExchangeMode.trueque,
              label: l.publishHowModeTrueque,
            ),
            LimenSegmentedOption(
              value: ExchangeMode.both,
              label: l.publishHowModeBoth,
            ),
          ],
        ),
        Text(switch (draft.mode) {
          ExchangeMode.pesos => l.publishHowModePesosHint,
          ExchangeMode.trueque => l.publishHowModeTruequeHint,
          ExchangeMode.both => l.publishHowModeBothHint,
        }, style: LimenType.bodySmall.copyWith(color: scheme.onSurfaceVariant)),

        // Price only exists when pesos are part of the exchange — showing a
        // disabled field for a pure trueque listing would be noise.
        if (draft.acceptsPesos)
          LimenField(
            label: l.publishHowPrice,
            hint: l.publishHowPriceHint,
            keyboardType: TextInputType.number,
            helper: l.publishHowPerUnit,
            prefix: Padding(
              padding: EdgeInsets.only(
                left: LimenComponentSizing.fieldPaddingInline,
              ),
              child: Text(
                r'$',
                style: LimenComponentType.field.copyWith(
                  color: scheme.onSurfaceVariant,
                ),
              ),
            ),
            onChanged: notifier.price,
          ),

        LimenField(
          label: l.publishHowDescription,
          hint: l.publishHowDescriptionHint,
          maxLines: 4,
          maxLength: PublishDraft.descriptionMax,
          onChanged: notifier.description,
        ),
      ],
    );
  }
}

// ---------------------------------------------------------------------------
// Step 3 — Dónde, with the live preview
// ---------------------------------------------------------------------------

class _StepWhere extends ConsumerWidget {
  const _StepWhere();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L.of(context);
    final scheme = Theme.of(context).colorScheme;
    final draft = ref.watch(publishDraftProvider);
    final notifier = ref.read(publishDraftProvider.notifier);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: LimenSpacing.s5,
      children: [
        LimenSectionHeader(
          title: l.publishWhereTitle,
          subtitle: l.publishWhereSubtitle,
        ),

        LimenCard(
          child: Row(
            spacing: LimenComponentSizing.cardGap,
            children: [
              Icon(Icons.place_outlined, color: scheme.primary),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      l.publishWhereZone,
                      style: LimenType.labelSmall.copyWith(
                        color: scheme.onSurfaceVariant,
                      ),
                    ),
                    Text(
                      l.publishWhereZoneValue,
                      style: LimenType.bodyMedium.copyWith(
                        color: scheme.onSurface,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),

        Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          spacing: LimenSpacing.s2,
          children: [
            Text(
              l.publishWhereAvailability,
              style: LimenType.labelMedium.copyWith(
                color: scheme.onSurfaceVariant,
              ),
            ),
            LimenSegmented<Availability>(
              value: draft.availability,
              onChanged: notifier.availability,
              options: [
                LimenSegmentedOption(
                  value: Availability.now,
                  label: l.publishWhereNow,
                ),
                LimenSegmentedOption(
                  value: Availability.today,
                  label: l.publishWhereToday,
                ),
                LimenSegmentedOption(
                  value: Availability.week,
                  label: l.publishWhereWeek,
                ),
              ],
            ),
          ],
        ),

        if (draft.kind == ListingKind.goods)
          LimenField(
            label: l.publishWherePickup,
            hint: l.publishWherePickupValue,
            onChanged: notifier.pickup,
          )
        else
          LimenField(
            label: l.publishWhereServiceDetails,
            hint: l.publishWhereServiceDetailsHint,
            maxLength: PublishDraft.serviceDetailsMax,
            maxLines: 3,
            onChanged: notifier.serviceDetails,
          ),

        Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          spacing: LimenSpacing.s2,
          children: [
            Text(
              l.publishWherePreview,
              style: LimenType.labelMedium.copyWith(
                color: scheme.onSurfaceVariant,
              ),
            ),
            _PreviewCard(draft: draft),
          ],
        ),
      ],
    );
  }
}

/// The listing as it will appear in the feed.
///
/// Built from the same [LimenCard] and [LimenChip] the feed uses, so the
/// preview cannot drift from the real card — which is the entire point of
/// showing one.
class _PreviewCard extends ConsumerWidget {
  const _PreviewCard({required this.draft});

  final PublishDraft draft;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L.of(context);
    final scheme = Theme.of(context).colorScheme;
    final category = ref.watch(listingCategoriesProvider).asData?.value
        ?.where((c) => c.slug == draft.categorySlug)
        .firstOrNull;

    return LimenCard(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: LimenComponentSizing.cardGap,
        children: [
          Container(
            width: LimenSpacing.s16,
            height: LimenSpacing.s16,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: scheme.surfaceContainerHigh,
              borderRadius: BorderRadius.circular(
                LimenComponentSizing.cardMediaRadius,
              ),
            ),
            clipBehavior: Clip.antiAlias,
            child: draft.photos.isEmpty
                ? Text(category?.emoji ?? '', style: LimenType.headingLarge)
                : Image.memory(
                    draft.photos.first,
                    width: LimenSpacing.s16,
                    height: LimenSpacing.s16,
                    fit: BoxFit.cover,
                  ),
          ),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              spacing: LimenSpacing.s1,
              children: [
                Text(
                  draft.title.isEmpty ? l.publishWhatTitleHint : draft.title,
                  style: LimenType.headingSmall.copyWith(
                    color: scheme.onSurface,
                  ),
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                ),
                Text(
                  l.publishWhereZoneValue,
                  style: LimenType.bodySmall.copyWith(
                    color: scheme.onSurfaceVariant,
                  ),
                ),
                if (draft.kind == ListingKind.services &&
                    draft.serviceDetails.trim().isNotEmpty)
                  Text(
                    draft.serviceDetails.trim(),
                    style: LimenType.bodySmall.copyWith(
                      color: scheme.onSurfaceVariant,
                    ),
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                  ),
                Wrap(
                  spacing: LimenSpacing.s2,
                  runSpacing: LimenSpacing.s1,
                  children: [
                    if (draft.acceptsPesos)
                      LimenChip(
                        label: draft.price.isEmpty
                            ? l.publishHowModePesos
                            : '\$${draft.price}',
                        tone: LimenChipTone.pesos,
                      ),
                    if (draft.acceptsTrueque)
                      LimenChip(
                        label: l.publishHowModeTrueque,
                        tone: LimenChipTone.trueque,
                      ),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
