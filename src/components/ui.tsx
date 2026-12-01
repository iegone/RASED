import type { PropsWithChildren, ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import { colors, shadow } from '@/constants/app-theme';
import { AppIcon } from '@/components/app-icon';

export function SectionTitle({ children, action }: PropsWithChildren<{ action?: ReactNode }>) {
  return <View style={styles.sectionTitle}><Text style={styles.sectionText}>{children}</Text>{action}</View>;
}

export function MenuCard({ icon, title, subtitle, onPress, badge }: { icon: string; title: string; subtitle?: string; onPress?: (event: GestureResponderEvent) => void; badge?: string }) {
  return <Pressable onPress={onPress} style={({ pressed }) => [styles.menuCard, pressed && styles.pressed]}>
    <AppIcon symbol={icon} />
    <View style={styles.menuText}><Text style={styles.menuTitle}>{title}</Text>{subtitle ? <Text style={styles.menuSubtitle}>{subtitle}</Text> : null}</View>
    {badge ? <Text style={styles.badge}>{badge}</Text> : null}<Text style={styles.chevron}>‹</Text>
  </Pressable>;
}

export function EmptyState({ icon, title, body }: { icon: string; title: string; body: string }) {
  return <View style={styles.empty}><Text style={styles.emptyIcon}>{icon}</Text><Text style={styles.emptyTitle}>{title}</Text><Text style={styles.emptyBody}>{body}</Text></View>;
}

export function ResourceState({ loading, error, onRetry, empty }: { loading: boolean; error: string | null; onRetry: () => void; empty?: { icon: string; title: string; body: string } }) {
  if (loading) return <View style={styles.resource}><ActivityIndicator size="large" color={colors.primary} /><Text style={styles.resourceText}>جاري تحميل البيانات...</Text></View>;
  if (error) return <View style={styles.resource}><Text style={styles.resourceIcon}>!</Text><Text style={styles.emptyTitle}>تعذر تحميل البيانات</Text><Text style={styles.emptyBody}>{error}</Text><Pressable onPress={onRetry} style={styles.retry}><Text style={styles.retryText}>إعادة المحاولة</Text></Pressable></View>;
  if (empty) return <EmptyState {...empty} />;
  return null;
}

const styles = StyleSheet.create({
  sectionTitle: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between' },
  sectionText: { color: colors.text, fontSize: 18, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
  menuCard: { backgroundColor: colors.surface, borderRadius: 19, padding: 14, flexDirection: 'row-reverse', alignItems: 'center', borderWidth: 1, borderColor: colors.border, ...shadow },
  pressed: { opacity: 0.7 }, menuText: { flex: 1, alignItems: 'flex-end', marginHorizontal: 12 },
  menuTitle: { color: colors.text, fontSize: 16, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
  menuSubtitle: { color: colors.muted, fontSize: 13, marginTop: 4, textAlign: 'right', writingDirection: 'rtl' },
  chevron: { color: '#A6B2B0', fontSize: 27 }, badge: { color: colors.primaryDark, fontSize: 13, fontWeight: '800', backgroundColor: colors.primarySoft, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 12 },
  empty: { backgroundColor: colors.surface, borderRadius: 24, padding: 28, alignItems: 'center', borderWidth: 1, borderColor: colors.border },
  emptyIcon: { fontSize: 40 }, emptyTitle: { color: colors.text, fontSize: 17, fontWeight: '800', marginTop: 10 }, emptyBody: { color: colors.muted, fontSize: 14, textAlign: 'center', marginTop: 6, lineHeight: 19, writingDirection: 'rtl' },
  resource: { minHeight: 220, backgroundColor: colors.surface, borderRadius: 24, padding: 28, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border },
  resourceIcon: { width: 42, height: 42, lineHeight: 42, borderRadius: 21, overflow: 'hidden', textAlign: 'center', color: colors.danger, backgroundColor: colors.dangerSoft, fontSize: 23, fontWeight: '900' },
  resourceText: { color: colors.muted, fontSize: 14, marginTop: 12 }, retry: { marginTop: 16, backgroundColor: colors.primary, paddingHorizontal: 20, paddingVertical: 11, borderRadius: 14 }, retryText: { color: '#FFF', fontSize: 14, fontWeight: '800' },
});
