import 'dart:typed_data';

import 'package:flutter_riverpod/flutter_riverpod.dart';

/// How a listing is exchanged. Mirrors the `ExchangeTone` union the web app
/// already uses, plus the "both" case the wizard's step 2 offers.
enum ExchangeMode { pesos, trueque, both }

/// Listing kinds supported by the API.
enum ListingKind { goods, services }

/// When the item can be collected.
enum Availability { now, today, week }

/// The in-progress listing.
///
/// Kept in one immutable object so back and forward never lose anything, and
/// so submitting is one call (`ListingsRepository.publish`).
class PublishDraft {
  const PublishDraft({
    this.title = '',
    this.kind = ListingKind.goods,
    this.categorySlug,
    this.tags = const {},
    this.mode = ExchangeMode.pesos,
    this.price = '',
    this.description = '',
    this.availability = Availability.today,
    this.pickup = '',
    this.serviceDetails = '',
    this.photos = const [],
  });

  final String title;
  final ListingKind kind;
  final String? categorySlug;
  final Set<String> tags;
  final ExchangeMode mode;
  final String price;
  final String description;
  final Availability availability;
  final String pickup;
  final String serviceDetails;

  /// Cropped photos, JPEG or PNG bytes, in display order; the first is the
  /// cover.
  final List<Uint8List> photos;

  /// How many photos a listing may carry (the server's cap).
  static const photosMax = 6;

  /// Longest a title may be, matching the counter in the design (`18 / 60`).
  static const titleMax = 60;
  static const descriptionMax = 400;
  static const serviceDetailsMax = 240;

  bool get acceptsTrueque =>
      mode == ExchangeMode.trueque || mode == ExchangeMode.both;
  bool get acceptsPesos =>
      mode == ExchangeMode.pesos || mode == ExchangeMode.both;

  /// Whether a given step has enough to move on. The wizard disables its
  /// primary action rather than letting someone reach a dead end at submit.
  bool canLeaveStep(int step) => switch (step) {
    0 => title.trim().isNotEmpty && categorySlug != null,
    1 => !acceptsPesos || price.trim().isNotEmpty,
    _ => true,
  };

  PublishDraft copyWith({
    String? title,
    ListingKind? kind,
    String? categorySlug,
    Set<String>? tags,
    ExchangeMode? mode,
    String? price,
    String? description,
    Availability? availability,
    String? pickup,
    String? serviceDetails,
    List<Uint8List>? photos,
  }) => PublishDraft(
    title: title ?? this.title,
    kind: kind ?? this.kind,
    categorySlug: categorySlug ?? this.categorySlug,
    tags: tags ?? this.tags,
    mode: mode ?? this.mode,
    price: price ?? this.price,
    description: description ?? this.description,
    availability: availability ?? this.availability,
    pickup: pickup ?? this.pickup,
    serviceDetails: serviceDetails ?? this.serviceDetails,
    photos: photos ?? this.photos,
  );
}

class PublishDraftNotifier extends Notifier<PublishDraft> {
  @override
  PublishDraft build() => const PublishDraft();

  void title(String value) => state = state.copyWith(title: value);
  void kind(ListingKind value) => state = state.copyWith(kind: value);
  void category(String slug) => state = state.copyWith(categorySlug: slug);
  void mode(ExchangeMode value) => state = state.copyWith(mode: value);
  void price(String value) => state = state.copyWith(price: value);
  void description(String value) => state = state.copyWith(description: value);
  void availability(Availability value) =>
      state = state.copyWith(availability: value);
  void pickup(String value) => state = state.copyWith(pickup: value);
  void serviceDetails(String value) =>
      state = state.copyWith(serviceDetails: value);

  void addPhoto(Uint8List bytes) {
    if (state.photos.length >= PublishDraft.photosMax) return;
    state = state.copyWith(photos: [...state.photos, bytes]);
  }

  void removePhoto(int index) {
    final next = [...state.photos]..removeAt(index);
    state = state.copyWith(photos: next);
  }

  /// Moves a photo to the front, where it becomes the cover.
  void makeCover(int index) {
    final next = [...state.photos];
    next.insert(0, next.removeAt(index));
    state = state.copyWith(photos: next);
  }

  void toggleTag(String tag) {
    final next = {...state.tags};
    next.contains(tag) ? next.remove(tag) : next.add(tag);
    state = state.copyWith(tags: next);
  }

  void reset() => state = const PublishDraft();
}

final publishDraftProvider =
    NotifierProvider<PublishDraftNotifier, PublishDraft>(
      PublishDraftNotifier.new,
    );

/// Which wizard step is showing.
class PublishStep extends Notifier<int> {
  @override
  int build() => 0;

  static const total = 3;

  void next() => state = (state + 1).clamp(0, total - 1);
  void back() => state = (state - 1).clamp(0, total - 1);
  void reset() => state = 0;
}

final publishStepProvider = NotifierProvider<PublishStep, int>(PublishStep.new);
