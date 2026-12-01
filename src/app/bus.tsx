import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { DetailScreen } from '@/components/detail-screen';
import { ResourceState } from '@/components/ui';
import { colors, shadow } from '@/constants/app-theme';
import { useParentResource } from '@/hooks/use-parent-resource';
import { parentApi, type BusAssignment } from '@/services/api/parent-api';

export default function BusScreen() {
  const { data: bus, loading, error, reload } = useParentResource(parentApi.getBus);
  return <DetailScreen title="بيانات الحافلة">
    {loading || error || !bus ? <ResourceState loading={loading} error={error} onRetry={() => void reload()} empty={!loading && !error && !bus ? { icon: '🚌', title: 'لا توجد حافلة مرتبطة', body: 'ستظهر بيانات الحافلة بعد تعيينها لأحد الأبناء.' } : undefined} /> : <>
      <View style={styles.hero}><Text style={styles.bus}>🚌</Text><Text style={styles.number}>{bus.number}</Text><Text style={styles.plate}>لوحة رقم {bus.plate}</Text><View style={[styles.active, !bus.activeTrip && styles.inactive]}><View style={[styles.dot, !bus.activeTrip && styles.inactiveDot]} /><Text style={styles.activeText}>{bus.activeTrip ? `في رحلة ${bus.activeTrip.direction === 'go' ? 'ذهاب' : 'عودة'} نشطة الآن` : 'لا توجد رحلة نشطة الآن'}</Text></View></View>
      <Text style={styles.section}>السائق</Text><Person name={bus.driverName ?? 'غير محدد'} role="السائق" phone={bus.driverPhone} />
      {bus.assignments.map((assignment) => <Assignment assignment={assignment} key={`${assignment.supervisorId}-${assignment.direction}`} />)}
    </>}
  </DetailScreen>;
}

function Assignment({ assignment }: { assignment: BusAssignment }) { return <><Text style={styles.section}>مشرف رحلة {assignment.direction === 'go' ? 'الذهاب' : 'العودة'}</Text><Person name={assignment.supervisorName} role="المشرف المسؤول" phone={assignment.supervisorPhone} /></>; }
function Person({ name, role, phone }: { name: string; role: string; phone: string | null }) { return <View style={styles.person}><View style={styles.avatar}><Text style={styles.avatarText}>👤</Text></View><View style={styles.personText}><Text style={styles.personName}>{name}</Text><Text style={styles.role}>{role}</Text></View>{phone ? <Pressable accessibilityLabel={`اتصال بـ ${name}`} onPress={() => Linking.openURL(`tel:${phone.replace(/\s/g, '')}`)} style={styles.phone}><Text style={styles.phoneText}>☎</Text></Pressable> : null}</View>; }
const styles = StyleSheet.create({
  hero: { alignItems: 'center', backgroundColor: colors.primaryDark, borderRadius: 26, padding: 24, ...shadow }, bus: { fontSize: 52 }, number: { color: '#FFF', fontSize: 21, fontWeight: '900', marginTop: 7 }, plate: { color: '#BFDCD7', fontSize: 14, marginTop: 4 }, active: { flexDirection: 'row-reverse', alignItems: 'center', backgroundColor: 'rgba(255,255,255,.12)', paddingHorizontal: 11, paddingVertical: 6, borderRadius: 14, marginTop: 13, gap: 6 }, inactive: { opacity: 0.8 }, dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#59D7A8' }, inactiveDot: { backgroundColor: '#C6D4D1' }, activeText: { color: '#E7FFF7', fontSize: 12 }, section: { color: colors.text, fontSize: 15, fontWeight: '900', textAlign: 'right' }, person: { flexDirection: 'row-reverse', alignItems: 'center', backgroundColor: colors.surface, padding: 14, borderRadius: 19, borderWidth: 1, borderColor: colors.border }, avatar: { width: 47, height: 47, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background }, avatarText: { fontSize: 23 }, personText: { flex: 1, alignItems: 'flex-end', marginHorizontal: 11 }, personName: { color: colors.text, fontSize: 16, fontWeight: '800' }, role: { color: colors.muted, fontSize: 12, marginTop: 3 }, phone: { width: 40, height: 40, borderRadius: 14, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }, phoneText: { color: colors.primary, fontSize: 18 },
});
