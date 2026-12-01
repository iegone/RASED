import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import { StyleSheet, Text, View } from 'react-native';
import { colors, shadow } from '@/constants/app-theme';
import { defaultMapCoordinate, type MapPreviewProps } from '@/components/map-preview.types';

export function MapPreview({
  compact = false,
  latitude = defaultMapCoordinate.latitude,
  longitude = defaultMapCoordinate.longitude,
  markerTitle = 'موقع الحافلة',
  interactive = true,
  badgeLabel = 'مباشر',
}: MapPreviewProps) {
  const coordinate = { latitude, longitude };

  return (
    <View style={[styles.frame, compact && styles.compact]}>
      <MapView
        provider={PROVIDER_GOOGLE}
        style={StyleSheet.absoluteFill}
        initialRegion={{ ...coordinate, latitudeDelta: 0.035, longitudeDelta: 0.035 }}
        scrollEnabled={interactive}
        zoomEnabled={interactive}
        rotateEnabled={false}
        pitchEnabled={false}
        toolbarEnabled={false}
      >
        <Marker coordinate={coordinate} title={markerTitle} description="آخر موقع مستلم من السيرفر">
          <View style={styles.busPin}><Text style={styles.bus}>🚌</Text></View>
        </Marker>
      </MapView>
      <View pointerEvents="none" style={styles.livePill}><View style={styles.liveDot} /><Text style={styles.liveText}>{badgeLabel}</Text></View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { height: 255, overflow: 'hidden', borderRadius: 24, backgroundColor: '#E8EFED', borderWidth: 1, borderColor: '#D6E2DF' },
  compact: { height: 185 },
  busPin: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.primary, borderWidth: 4, borderColor: '#FFF', alignItems: 'center', justifyContent: 'center', ...shadow },
  bus: { fontSize: 22 },
  livePill: { position: 'absolute', top: 13, left: 13, backgroundColor: 'rgba(255,255,255,0.96)', borderRadius: 20, paddingHorizontal: 12, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 6, ...shadow },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.success },
  liveText: { color: colors.primaryDark, fontSize: 16, fontWeight: '800' },
});
