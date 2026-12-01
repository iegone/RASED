import type { PropsWithChildren, ReactNode } from 'react';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '@/constants/app-theme';

export function DetailScreen({ children, title, subtitle, action }: PropsWithChildren<{ title: string; subtitle?: string; action?: ReactNode }>) {
  return <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
    <View style={styles.header}>
      <Pressable accessibilityRole="button" accessibilityLabel="رجوع" onPress={() => router.back()} style={styles.back}><Text style={styles.backText}>‹</Text></Pressable>
      <View style={styles.heading}><Text style={styles.title}>{title}</Text>{subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}</View>
      <View style={styles.action}>{action}</View>
    </View>
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>{children}</ScrollView>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: { minHeight: 66, paddingHorizontal: 18, flexDirection: 'row-reverse', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: colors.surface },
  heading: { flex: 1, alignItems: 'center' }, title: { color: colors.text, fontSize: 19, fontWeight: '800', writingDirection: 'rtl' },
  subtitle: { color: colors.muted, fontSize: 12, marginTop: 3, writingDirection: 'rtl' },
  back: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
  backText: { color: colors.text, fontSize: 32, lineHeight: 34, transform: [{ rotate: '180deg' }] }, action: { width: 42, alignItems: 'center' },
  content: { padding: 18, gap: 14, paddingBottom: 40 },
});
