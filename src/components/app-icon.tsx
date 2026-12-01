import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors } from '@/constants/app-theme';

export function AppIcon({ symbol, tone = 'green', style }: { symbol: string; tone?: 'green' | 'blue' | 'orange' | 'red' | 'neutral'; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.icon, tones[tone], style]}><Text style={styles.symbol}>{symbol}</Text></View>;
}

const tones = StyleSheet.create({
  green: { backgroundColor: colors.primarySoft }, blue: { backgroundColor: '#E5EFFC' }, orange: { backgroundColor: '#FFF2D9' },
  red: { backgroundColor: '#FCE8E8' }, neutral: { backgroundColor: colors.background },
});

const styles = StyleSheet.create({
  icon: { width: 46, height: 46, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  symbol: { fontSize: 21 },
});
