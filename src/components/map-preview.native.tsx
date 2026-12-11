import { Platform, StyleSheet, Text, View } from 'react-native';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import { colors, shadow } from '@/constants/app-theme';
import { defaultMapCoordinate, type MapPreviewProps } from '@/components/map-preview.types';

const mapsEnabled = process.env.EXPO_PUBLIC_MAPS_ENABLED === 'true';

export function MapPreview({
  compact = false,
  latitude,
  longitude,
  markerTitle = 'موقع الحافلة',
  interactive = true,
  badgeLabel = 'مباشر',
}: MapPreviewProps) {
  const safeLatitude = typeof latitude === 'number' && Number.isFinite(latitude)
    ? latitude
    : defaultMapCoordinate.latitude;
  const safeLongitude = typeof longitude === 'number' && Number.isFinite(longitude)
    ? longitude
    : defaultMapCoordinate.longitude;

  if (!mapsEnabled) {
    return <MapUnavailable compact={compact} />;
  }

  return (
    <View style={[styles.frame, compact && styles.compact]}>
      <MapView
        initialRegion={{
          latitude: safeLatitude,
          longitude: safeLongitude,
          latitudeDelta: 0.025,
          longitudeDelta: 0.025,
        }}
        provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined}
        rotateEnabled={interactive}
        scrollEnabled={interactive}
        pitchEnabled={interactive}
        zoomEnabled={interactive}
        toolbarEnabled={interactive}
        loadingEnabled
        style={StyleSheet.absoluteFill}
      >
        <Marker coordinate={{ latitude: safeLatitude, longitude: safeLongitude }} title={markerTitle} />
      </MapView>
      <View pointerEvents="none" style={styles.livePill}>
        <View style={styles.liveDot} />
        <Text style={styles.liveText}>{badgeLabel}</Text>
      </View>
    </View>
  );
}

function MapUnavailable({ compact }: { compact: boolean }) {
  return (
    <View style={[styles.frame, compact && styles.compact, styles.unavailable]}>
      <Text style={styles.unavailableIcon}>⌖</Text>
      <Text style={styles.unavailableTitle}>تحديث الخرائط جاهز</Text>
      <Text style={styles.unavailableBody}>يتطلب تثبيت النسخة الجديدة بعد ربط Google Maps</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { height: 255, overflow: 'hidden', borderRadius: 24, backgroundColor: '#E8EFED', borderWidth: 1, borderColor: '#D6E2DF', alignItems: 'center', justifyContent: 'center' },
  compact: { height: 185 },
  unavailable: { paddingHorizontal: 24, gap: 6 },
  unavailableIcon: { color: colors.accent, fontSize: 34, fontWeight: '900' },
  unavailableTitle: { color: colors.primaryDark, fontSize: 17, fontWeight: '900', textAlign: 'center' },
  unavailableBody: { color: colors.muted, fontSize: 13, fontWeight: '600', lineHeight: 20, textAlign: 'center' },
  livePill: { position: 'absolute', top: 13, left: 13, backgroundColor: 'rgba(255,255,255,0.96)', borderRadius: 20, paddingHorizontal: 12, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 6, ...shadow },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.success },
  liveText: { color: colors.primaryDark, fontSize: 16, fontWeight: '800' },
});
