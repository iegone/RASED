import type { PropsWithChildren, ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '@/constants/app-theme';

type ScreenProps = PropsWithChildren<{ title?: string; subtitle?: string; action?: ReactNode; scroll?: boolean }>;

export function Screen({ children, title, subtitle, action, scroll = true }: ScreenProps) {
  const content = <>{title ? <View style={styles.header}><View style={styles.headingText}><Text style={styles.title}>{title}</Text>{subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}</View>{action}</View> : null}{children}</>;
  return <SafeAreaView style={styles.safe} edges={['top']}>{scroll ? <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>{content}</ScrollView> : <View style={styles.content}>{content}</View>}</SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: 18, paddingTop: 12, paddingBottom: 42, gap: 20 },
  header: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 },
  headingText: { alignItems: 'flex-end', flex: 1 },
  title: { color: colors.text, fontSize: 28, lineHeight: 36, fontWeight: '900', textAlign: 'right', writingDirection: 'rtl' },
  subtitle: { color: colors.muted, fontSize: 15, marginTop: 5, textAlign: 'right', writingDirection: 'rtl' },
});
