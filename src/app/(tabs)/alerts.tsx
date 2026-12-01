import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Screen } from '@/components/screen';
import { alerts } from '@/data/mock-data';
import { colors } from '@/constants/app-theme';

export default function AlertsScreen() {
  return <Screen title="التنبيهات" subtitle="آخر تحديثات رحلات أبنائك" action={<Pressable><Text style={styles.readAll}>قراءة الكل</Text></Pressable>}><Text style={styles.day}>اليوم</Text><View style={styles.list}>{alerts.slice(0, 2).map((alert) => <AlertRow key={alert.id} alert={alert} />)}</View><Text style={styles.day}>أمس</Text><View style={styles.list}>{alerts.slice(2).map((alert) => <AlertRow key={alert.id} alert={alert} />)}</View></Screen>;
}
function AlertRow({ alert }: { alert: (typeof alerts)[number] }) {
  return <View style={[styles.row, alert.unread && styles.unread]}><View style={[styles.icon, { backgroundColor: `${alert.color}18` }]}><Text style={[styles.iconText, { color: alert.color }]}>{alert.icon}</Text></View><View style={styles.text}><View style={styles.titleRow}>{alert.unread ? <View style={styles.dot} /> : null}<Text style={styles.title}>{alert.title}</Text></View><Text style={styles.body}>{alert.body}</Text><Text style={styles.time}>{alert.time}</Text></View></View>;
}
const styles = StyleSheet.create({
  readAll: { color: colors.primary, fontSize: 14, fontWeight: '700' }, day: { color: colors.muted, fontSize: 14, fontWeight: '700', textAlign: 'right', marginBottom: -8 }, list: { backgroundColor: colors.surface, borderRadius: 22, overflow: 'hidden', borderWidth: 1, borderColor: colors.border }, row: { flexDirection: 'row-reverse', alignItems: 'flex-start', padding: 16, borderBottomWidth: 1, borderBottomColor: colors.border }, unread: { backgroundColor: '#F8FCFB' }, icon: { width: 45, height: 45, borderRadius: 15, alignItems: 'center', justifyContent: 'center' }, iconText: { fontSize: 20, fontWeight: '900' }, text: { flex: 1, alignItems: 'flex-end', marginRight: 12 }, titleRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 7 }, dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.primary }, title: { color: colors.text, fontSize: 16, fontWeight: '800' }, body: { color: colors.muted, fontSize: 13, marginTop: 5, lineHeight: 18, textAlign: 'right', writingDirection: 'rtl' }, time: { color: '#9AABA8', fontSize: 12, marginTop: 7 },
});
