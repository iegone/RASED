import { StyleSheet, Text, View } from 'react-native';
import { colors, shadow } from '@/constants/app-theme';
import { defaultMapCoordinate, type MapPreviewProps } from '@/components/map-preview.types';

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
  const key = process.env.EXPO_PUBLIC_GOOGLE_MAPS_WEB_KEY;
  const query = encodeURIComponent(`${safeLatitude},${safeLongitude}`);
  const source = key
    ? `https://www.google.com/maps/embed/v1/place?key=${encodeURIComponent(key)}&q=${query}&zoom=15`
    : `https://maps.google.com/maps?q=${query}&z=15&output=embed`;

  return (
    <View style={[styles.frame, compact && styles.compact]}>
      <iframe
        title={markerTitle}
        src={source}
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        style={{ width: '100%', height: '100%', border: 0, pointerEvents: interactive ? 'auto' : 'none' }}
      />
      <View pointerEvents="none" style={styles.livePill}><View style={styles.liveDot} /><Text style={styles.liveText}>{badgeLabel}</Text></View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { height: 255, overflow: 'hidden', borderRadius: 24, backgroundColor: '#E8EFED', borderWidth: 1, borderColor: '#D6E2DF' },
  compact: { height: 185 },
  livePill: { position: 'absolute', top: 13, left: 13, backgroundColor: 'rgba(255,255,255,0.96)', borderRadius: 20, paddingHorizontal: 12, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 6, ...shadow },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.success },
  liveText: { color: colors.primaryDark, fontSize: 16, fontWeight: '800' },
});
