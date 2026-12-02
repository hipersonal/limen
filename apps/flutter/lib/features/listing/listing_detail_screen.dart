import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';

import '../../api/dio_provider.dart';
import '../../api/models.dart';
import '../../l10n/app_localizations.dart';
import '../../state/server_connection.dart';
import '../../theme/tokens.dart';
import '../../ui/ui.dart';
import 'listing_category_badges.dart';

/// Public listing detail. Member actions wait for a mobile authentication
/// contract; this screen intentionally only displays public listing fields.
class ListingDetailScreen extends ConsumerStatefulWidget {
  const ListingDetailScreen({super.key, required this.listingId});

  final int listingId;

  @override
  ConsumerState<ListingDetailScreen> createState() => _ListingDetailScreenState();
}

class _ListingDetailScreenState extends ConsumerState<ListingDetailScreen> {
  ListingOut? _listing;
  bool _loading = true;
  bool _failed = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _failed = false;
    });
    try {
      final listing = await ref.read(apiClientProvider).getListing(
            listingId: widget.listingId,
          );
      if (!mounted) return;
      setState(() {
        _listing = listing;
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _failed = true;
        _loading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = L.of(context);
    final scheme = Theme.of(context).colorScheme;
    final server = ref.watch(activeServerProvider);
    final listing = _listing;
    final serviceDetails = listing?.serviceDetails?.trim() ?? '';

    return Scaffold(
      appBar: AppBar(
        leading: IconButton(
          tooltip: MaterialLocalizations.of(context).backButtonTooltip,
          onPressed: () => Navigator.of(context).maybePop(),
          icon: const Icon(Icons.arrow_back),
        ),
        title: Text(listing?.title ?? l.publishTitle, maxLines: 1, overflow: TextOverflow.ellipsis),
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : _failed || listing == null
              ? Center(
                  child: Padding(
                    padding: EdgeInsets.all(LimenSpacing.s6),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      spacing: LimenSpacing.s3,
                      children: [
                        Text(l.serverConnectRetry, textAlign: TextAlign.center),
                        LimenButton(
                          label: l.serverConnectRetry,
                          variant: LimenButtonVariant.tertiary,
                          onPressed: _load,
                        ),
                      ],
                    ),
                  ),
                )
              : ListView(
                  padding: EdgeInsets.all(LimenSpacing.s4),
                  children: [
                    if (listing.images.isNotEmpty && server != null)
                      ClipRRect(
                        borderRadius: BorderRadius.circular(LimenComponentSizing.cardMediaRadius),
                        child: AspectRatio(
                          aspectRatio: 4 / 3,
                          child: Image.network(
                            server.origin.resolve(listing.images.first.url).toString(),
                            fit: BoxFit.cover,
                            errorBuilder: (_, _, _) => ColoredBox(
                              color: scheme.surfaceContainerHighest,
                              child: const Center(child: Icon(Icons.image_outlined)),
                            ),
                          ),
                        ),
                      ),
                    SizedBox(height: LimenSpacing.s4),
                    Text(listing.title, style: LimenType.headingLarge),
                    SizedBox(height: LimenSpacing.s1),
                    Text(l.listingPostedBy(listing.author), style: LimenType.bodyMedium.copyWith(color: scheme.onSurfaceVariant)),
                    SizedBox(height: LimenSpacing.s2),
                    ListingCategoryBadges(
                      slugs: listing.categories?.isNotEmpty == true
                          ? listing.categories!
                          : [listing.category],
                    ),
                    SizedBox(height: LimenSpacing.s3),
                    Wrap(
                      spacing: LimenSpacing.s2,
                      runSpacing: LimenSpacing.s2,
                      children: [
                        if (listing.price != null)
                          LimenChip(
                            label: NumberFormat.currency(
                              locale: Localizations.localeOf(context).toLanguageTag(),
                              symbol: '\$ ',
                              decimalDigits: 0,
                            ).format(double.tryParse(listing.price!) ?? 0),
                            tone: LimenChipTone.pesos,
                          ),
                        if (listing.mode != 'pesos')
                          LimenChip(label: l.exchangeTrueque, tone: LimenChipTone.trueque),
                      ],
                    ),
                    if (listing.description.isNotEmpty) ...[
                      SizedBox(height: LimenSpacing.s5),
                      LimenSectionHeader(title: l.publishHowDescription),
                      SizedBox(height: LimenSpacing.s2),
                      LimenCard(child: Text(listing.description, style: LimenType.bodyMedium)),
                    ],
                    SizedBox(height: LimenSpacing.s4),
                    LimenCard(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        spacing: LimenSpacing.s2,
                        children: [
                          Text('${l.publishWhereCity}: ${listing.city}', style: LimenType.headingSmall),
                          if (listing.kind == 'services' &&
                              serviceDetails.isNotEmpty)
                            Text(serviceDetails, style: LimenType.bodySmall)
                          else if (listing.pickup.isNotEmpty)
                            Text('${l.publishWherePickup}: ${listing.pickup}', style: LimenType.bodySmall),
                          Text(
                            '${l.publishWhereAvailability}: ${switch (listing.availability) {
                              'now' => l.publishWhereNow,
                              'today' => l.publishWhereToday,
                              _ => l.publishWhereWeek,
                            }}',
                            style: LimenType.bodySmall,
                          ),
                          if (listing.tags.isNotEmpty)
                            Wrap(
                              spacing: LimenSpacing.s2,
                              runSpacing: LimenSpacing.s2,
                              children: [for (final tag in listing.tags) LimenChip(label: tag, selected: false)],
                            ),
                        ],
                      ),
                    ),
                    SizedBox(height: LimenSpacing.s6),
                  ],
                ),
    );
  }
}
