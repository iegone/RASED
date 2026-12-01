import { StyleSheet, Text, View } from 'react-native';
import { Screen } from '@/components/screen';
import { ResourceState } from '@/components/ui';
import { colors, shadow } from '@/constants/app-theme';
import { useParentResource } from '@/hooks/use-parent-resource';
import { parentApi, type Child } from '@/services/api/parent-api';

const statusLabels: Record<string, string> = { home: 'في المنزل', waiting: 'بانتظار الحافلة', on_bus: 'داخل الحافلة', boarded: 'داخل الحافلة', at_school: 'في المدرسة', dropped: 'تم الوصول بأمان' };

export default function ChildrenScreen() {
  const { data, loading, error, reload } = useParentResource(parentApi.getChildren);
  return <Screen title="الأبناء" subtitle="بيانات مباشرة من حساب المدرسة">
    {loading || error || !data?.length ? <ResourceState loading={loading} error={error} onRetry={() => void reload()} empty={!loading && !error && !data?.length ? { icon: '👨‍👩‍👧‍👦', title: 'لا يوجد أبناء مسجلون', body: 'تواصل مع المدرسة لإضافة الأبناء إلى حسابك.' } : undefined} /> : data.map((child) => <ChildCard child={child} key={child.id} />)}
  </Screen>;
}

function ChildCard({ child }: { child: Child }) {
  const status = statusLabels[child.status] ?? child.status;
  const hasPickupLocation = child.homeLatitude != null && child.homeLongitude != null;
  return <View style={styles.card}><View style={styles.cardTop}><View style={styles.emoji}><Text style={styles.emojiText}>{child.emoji || '👤'}</Text></View><View style={styles.main}><Text style={styles.name}>{child.name}</Text><Text style={styles.grade}>{child.grade}{child.classroom ? ` · ${child.classroom}` : ''}</Text><View style={styles.status}><View style={styles.dot} /><Text style={styles.statusText}>{status}</Text></View></View></View><View style={styles.rule} /><View style={styles.details}><MiniStat label="الحافلة" value={child.bus ?? '—'} /><MiniStat label="رقم اللوحة" value={child.plate ?? '—'} /><MiniStat label="الفصل" value={child.classroom ?? '—'} /></View><View style={styles.location}><Text style={styles.locationText}>{hasPickupLocation ? 'نقطة الاستلام محفوظة بالحساب' : 'لم يتم تحديد نقطة الاستلام بعد'}</Text><Text style={styles.locationIcon}>⌖</Text></View></View>;
}
function MiniStat({ label, value }: { label: string; value: string }) { return <View style={styles.mini}><Text numberOfLines={1} style={styles.miniValue}>{value}</Text><Text style={styles.miniLabel}>{label}</Text></View>; }

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: 24, padding: 18, borderWidth: 1, borderColor: colors.border, ...shadow }, cardTop: { flexDirection: 'row-reverse', alignItems: 'center' }, emoji: { width: 70, height: 70, borderRadius: 22, backgroundColor: '#F2E9DC', alignItems: 'center', justifyContent: 'center' }, emojiText: { fontSize: 38 }, main: { flex: 1, alignItems: 'flex-end', marginRight: 14 }, name: { color: colors.text, fontSize: 19, fontWeight: '800' }, grade: { color: colors.muted, fontSize: 14, marginTop: 4 }, status: { flexDirection: 'row-reverse', alignItems: 'center', backgroundColor: colors.primarySoft, borderRadius: 16, paddingHorizontal: 10, paddingVertical: 5, marginTop: 8, gap: 5 }, dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.success }, statusText: { color: colors.primaryDark, fontSize: 13, fontWeight: '700' },
  rule: { height: 1, backgroundColor: colors.border, marginVertical: 16 }, details: { flexDirection: 'row-reverse' }, mini: { flex: 1, minWidth: 0, alignItems: 'center', paddingHorizontal: 3 }, miniValue: { color: colors.text, fontSize: 15, fontWeight: '900', maxWidth: '100%' }, miniLabel: { color: colors.muted, fontSize: 12, marginTop: 4 }, location: { flexDirection: 'row-reverse', alignItems: 'center', backgroundColor: colors.background, borderRadius: 14, padding: 11, marginTop: 16 }, locationText: { flex: 1, color: colors.muted, fontSize: 13, textAlign: 'right', writingDirection: 'rtl' }, locationIcon: { color: colors.primary, fontSize: 20, marginLeft: 9 },
});
