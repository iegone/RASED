import { StyleSheet, Text, View } from 'react-native';
import { colors } from '@/constants/app-theme';
import type { MapPreviewProps } from '@/components/map-preview.types';

export function MapPreview({ compact = false }: MapPreviewProps) {
  return <View style={[styles.map, compact && styles.compact]}>
    <View style={[styles.road, styles.roadOne]} /><View style={[styles.road, styles.roadTwo]} /><View style={[styles.road, styles.roadThree]} />
    <View style={[styles.block, { top: 18, left: 24, width: 85 }]} /><View style={[styles.block, { top: 36, right: 20, width: 105 }]} /><View style={[styles.block, { bottom: 20, left: 34, width: 125 }]} />
    <View style={[styles.route, { width: 104, left: '38%', top: '48%', transform: [{ rotate: '-18deg' }] }]} /><View style={[styles.route, { width: 75, left: '25%', top: '63%', transform: [{ rotate: '28deg' }] }]} />
    <View style={styles.schoolPin}><Text style={styles.pinEmoji}>🏫</Text></View><View style={styles.busPin}><Text style={styles.busEmoji}>🚌</Text></View><View style={styles.homePin}><Text style={styles.pinEmoji}>⌂</Text></View>
    <View style={styles.livePill}><View style={styles.liveDot} /><Text style={styles.liveText}>مباشر</Text></View>
  </View>;
}

const styles = StyleSheet.create({
  map: { height: 255, overflow: 'hidden', borderRadius: 24, backgroundColor: '#E8EFED', position: 'relative', borderWidth: 1, borderColor: '#D6E2DF' }, compact: { height: 185 },
  road: { position: 'absolute', height: 18, backgroundColor: '#FFFFFF', borderColor: '#DDE6E4', borderTopWidth: 1, borderBottomWidth: 1 },
  roadOne: { width: '130%', top: '44%', left: '-12%', transform: [{ rotate: '-18deg' }] }, roadTwo: { width: '115%', top: '60%', left: '-8%', transform: [{ rotate: '26deg' }] }, roadThree: { width: '90%', top: '20%', left: '28%', transform: [{ rotate: '68deg' }] },
  block: { position: 'absolute', height: 48, borderRadius: 10, backgroundColor: '#D6E3DF', opacity: 0.75 }, route: { position: 'absolute', height: 5, borderRadius: 10, backgroundColor: colors.primary },
  busPin: { position: 'absolute', left: '43%', top: '43%', width: 46, height: 46, borderRadius: 23, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', borderWidth: 4, borderColor: '#FFFFFF' }, busEmoji: { fontSize: 21 },
  schoolPin: { position: 'absolute', right: 25, top: 44, width: 38, height: 38, borderRadius: 19, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }, homePin: { position: 'absolute', left: 27, bottom: 28, width: 38, height: 38, borderRadius: 19, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }, pinEmoji: { fontSize: 20, color: colors.primaryDark, fontWeight: '900' },
  livePill: { position: 'absolute', top: 13, left: 13, backgroundColor: 'rgba(255,255,255,0.94)', borderRadius: 20, paddingHorizontal: 12, paddingVertical: 7, flexDirection: 'row', alignItems: 'center', gap: 6 }, liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.success }, liveText: { color: colors.primaryDark, fontSize: 14, fontWeight: '700' },
});
