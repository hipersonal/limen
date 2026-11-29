import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../theme/tokens.dart';
import 'package:maplibre_gl/maplibre_gl.dart';

import '../../data/cities.dart';
import 'map_style_provider.dart';

/// MapLibre view rendering OpenFreeMap tiles with the generated Limen style.
///
/// The style follows the active [Brightness]: both JSON files are produced by
/// `npm run gen:map` from the same `buildMapStyle()` the web app calls, so the
/// two platforms cannot drift.
class MapView extends ConsumerWidget {
  const MapView({super.key, required this.city});

  final CityConfig city;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final brightness = Theme.of(context).brightness;
    final style = ref.watch(mapStyleProvider(brightness));

    return style.when(
      loading: () => const Center(child: CircularProgressIndicator()),
      error: (error, _) => _StyleError(error: error),
      data: (styleJson) => MapLibreMap(
        // The style is passed as raw JSON rather than a URL — it is generated
        // from design tokens, so there is nothing to host.
        styleString: styleJson,
        initialCameraPosition: CameraPosition(
          target: LatLng(city.lat, city.lng),
          zoom: city.zoom,
        ),
        // OpenFreeMap requires OSM attribution; keep the control visible.
        attributionButtonPosition: AttributionButtonPosition.bottomRight,
        logoEnabled: false,
        compassEnabled: false,
        myLocationEnabled: false,
        // Pan and zoom only. Rotate and tilt default to on, and both ride the
        // same two-finger gesture as pinch-zoom, so they fire by accident —
        // and with the compass hidden there is no control to put the map back
        // upright. Turning them off makes a pinch mean zoom and nothing else.
        rotateGesturesEnabled: false,
        tiltGesturesEnabled: false,
        scrollGesturesEnabled: true,
        zoomGesturesEnabled: true,
      ),
    );
  }
}

class _StyleError extends StatelessWidget {
  const _StyleError({required this.error});

  final Object error;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return ColoredBox(
      color: scheme.surfaceContainer,
      child: Center(
        child: Padding(
          padding: EdgeInsets.all(LimenSpacing.s6),
          child: Text(
            'Map style failed to load.\n$error\n\n'
            'Run: npm run gen:map --workspace @workspace/flutter',
            textAlign: TextAlign.center,
            style: LimenType.bodySmall.copyWith(color: scheme.onSurfaceVariant),
          ),
        ),
      ),
    );
  }
}
