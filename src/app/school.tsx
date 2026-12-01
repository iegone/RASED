import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { DetailScreen } from '@/components/detail-screen';
import { MapPreview } from '@/components/map-preview';
import { ResourceState } from '@/components/ui';
import { colors, shadow } from '@/constants/app-theme';
import { useParentResource } from '@/hooks/use-parent-resource';
import { parentApi } from '@/services/api/parent-api';

export default function SchoolScreen() {
  const { data: school, loading, error, reload } = useParentResource(parentApi.getSchool);
  return <DetailScreen title="المدرسة">
    {loading || error || !school ? <ResourceState loading={loading} error={error} onRetry={() => void reload()} empty={!loading && !error && !school ? { icon: '🏫', title: 'لا توجد مدرسة مرتبطة', body: 'تواصل مع الإدارة لربط حسابك بالمدرسة.' } : undefined} /> : <>
      <View style={styles.hero}><View style={styles.logo}><Text style={styles.logoText}>🏫</Text></View><Text style={styles.name}>{school.name}</Text><Text style={styles.address}>{school.address}</Text></View>
      {school.latitude != null && school.longitude != null ? <MapPreview compact latitude={school.latitude} longitude={school.longitude} markerTitle={school.name} badgeLabel="موقع المدرسة" /> : null}
      <View style={styles.card}><Info label="بداية الدوام" value={formatTime(school.startTime)} /><Info label="نهاية الدوام" value={formatTime(school.endTime)} /><Info label="الهاتف" value={school.phone ?? 'غير متاح'} /></View>
      {school.phone ? <Pressable onPress={() => Linking.openURL(`tel:${school.phone?.replace(/\s/g, '')}`)} style={styles.call}><Text style={styles.callText}>اتصال بالمدرسة</Text><Text style={styles.callIcon}>☎</Text></Pressable> : null}
    </>}
  </DetailScreen>;
}

function formatTime(value: string | null) { if (!value) return 'غير محدد'; const [hour = '0', minute = '0'] = value.split(':'); const date = new Date(2000, 0, 1, Number(hour), Number(minute)); return new Intl.DateTimeFormat('ar-OM', { hour: 'numeric', minute: '2-digit' }).format(date); }
function Info({ label, value }: { label: string; value: string }) { return <View style={styles.info}><Text style={styles.value}>{value}</Text><Text style={styles.label}>{label}</Text></View>; }
const styles = StyleSheet.create({
  hero: { alignItems: 'center', backgroundColor: colors.surface, borderRadius: 24, padding: 22, ...shadow }, logo: { width: 76, height: 76, borderRadius: 24, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }, logoText: { fontSize: 38 }, name: { color: colors.text, fontSize: 19, fontWeight: '900', marginTop: 12 }, address: { color: colors.muted, fontSize: 13, marginTop: 5, textAlign: 'center' }, card: { backgroundColor: colors.surface, borderRadius: 20, paddingHorizontal: 16, borderWidth: 1, borderColor: colors.border }, info: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 15, borderBottomWidth: 1, borderBottomColor: colors.border }, value: { color: colors.text, fontSize: 14, fontWeight: '800' }, label: { color: colors.muted, fontSize: 14 }, call: { flexDirection: 'row-reverse', justifyContent: 'center', alignItems: 'center', gap: 9, padding: 15, borderRadius: 17, backgroundColor: colors.primary }, callText: { color: '#FFF', fontSize: 16, fontWeight: '900' }, callIcon: { color: '#FFF', fontSize: 18 },
});
