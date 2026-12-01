import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Screen } from '@/components/screen';
import { ResourceState } from '@/components/ui';
import { colors, shadow } from '@/constants/app-theme';
import { useParentResource } from '@/hooks/use-parent-resource';
import { parentApi, type Trip } from '@/services/api/parent-api';

const statusLabels = { scheduled: 'مجدولة', active: 'جارية', completed: 'مكتملة', cancelled: 'ملغاة' } as const;
const directionLabels = { go: 'ذهاب', return: 'عودة' } as const;

export default function TripsScreen() {
  const { data, loading, error, reload } = useParentResource(parentApi.getTrips);
  const [filter, setFilter] = useState('all');
  const children = useMemo(() => {
    const unique = new Map<string, string>();
    data?.forEach((trip) => trip.children.forEach((child) => unique.set(child.id, child.name)));
    return [...unique.entries()];
  }, [data]);
  const visible = data?.filter((trip) => filter === 'all' || trip.children.some((child) => child.id === filter)) ?? [];

  return <Screen title="الرحلات" subtitle="سجل الرحلات المحدث من السيرفر">
    {data?.length ? <View style={styles.filters}><FilterButton active={filter === 'all'} title="الكل" onPress={() => setFilter('all')} />{children.map(([id, name]) => <FilterButton key={id} active={filter === id} title={name.split(' ')[0] ?? name} onPress={() => setFilter(id)} />)}</View> : null}
    {loading || error || !visible.length ? <ResourceState loading={loading} error={error} onRetry={() => void reload()} empty={!loading && !error && !visible.length ? { icon: '🚌', title: 'لا توجد رحلات', body: filter === 'all' ? 'ستظهر الرحلات هنا عند إضافتها من المدرسة.' : 'لا توجد رحلات لهذا الطالب ضمن السجل الحالي.' } : undefined} /> : visible.map((trip) => <TripCard key={trip.id} trip={trip} />)}
  </Screen>;
}

function FilterButton({ active, title, onPress }: { active: boolean; title: string; onPress: () => void }) { return <Pressable onPress={onPress} style={[styles.filter, active && styles.filterActive]}><Text numberOfLines={1} style={[styles.filterText, active && styles.filterTextActive]}>{title}</Text></Pressable>; }

function TripCard({ trip }: { trip: Trip }) {
  const referenceDate = trip.startedAt ?? trip.scheduledAt;
  return <View style={styles.card}>
    <View style={styles.top}><View style={[styles.status, trip.status === 'active' && styles.live]}><Text style={[styles.statusText, trip.status === 'active' && styles.liveText]}>{statusLabels[trip.status]}</Text></View><View style={styles.heading}><Text style={styles.child}>{trip.children.map((child) => child.name).join('، ')}</Text><Text style={styles.date}>{formatDate(referenceDate)}</Text></View><View style={styles.direction}><Text style={styles.directionIcon}>{trip.direction === 'go' ? '↗' : '↙'}</Text></View></View>
    <View style={styles.rule} /><View style={styles.times}><TripStat label="الانطلاق" value={formatTime(trip.startedAt ?? trip.scheduledAt)} /><View style={styles.routeLine}><View style={styles.dot} /><View style={styles.line} /><Text style={styles.bus}>🚌</Text><View style={styles.line} /><View style={styles.dot} /></View><TripStat label="الوصول" value={trip.endedAt ? formatTime(trip.endedAt) : trip.status === 'active' ? 'قيد الرحلة' : '—'} /></View>
    <Text style={styles.busNumber}>{trip.busNumber} · {directionLabels[trip.direction]} · {trip.plate}</Text>
  </View>;
}

function formatDate(value: string | null) { return value ? new Intl.DateTimeFormat('ar-OM', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(value)) : 'موعد غير محدد'; }
function formatTime(value: string | null) { return value ? new Intl.DateTimeFormat('ar-OM', { hour: 'numeric', minute: '2-digit' }).format(new Date(value)) : '—'; }
function TripStat({ label, value }: { label: string; value: string }) { return <View style={styles.tripStat}><Text style={styles.timeValue}>{value}</Text><Text style={styles.timeLabel}>{label}</Text></View>; }

const styles = StyleSheet.create({
  filters: { flexDirection: 'row-reverse', backgroundColor: '#E8EFED', borderRadius: 16, padding: 4 }, filter: { flex: 1, minWidth: 0, alignItems: 'center', paddingVertical: 10, paddingHorizontal: 5, borderRadius: 13 }, filterActive: { backgroundColor: colors.surface, ...shadow }, filterText: { color: colors.muted, fontSize: 14, fontWeight: '700' }, filterTextActive: { color: colors.primaryDark },
  card: { backgroundColor: colors.surface, borderRadius: 22, padding: 17, borderWidth: 1, borderColor: colors.border, ...shadow }, top: { flexDirection: 'row', alignItems: 'center' }, heading: { flex: 1, alignItems: 'flex-end', marginHorizontal: 11 }, child: { color: colors.text, fontSize: 16, fontWeight: '800', textAlign: 'right' }, date: { color: colors.muted, fontSize: 12, marginTop: 4, textAlign: 'right' }, direction: { width: 44, height: 44, borderRadius: 15, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }, directionIcon: { color: colors.primary, fontSize: 20, fontWeight: '900' },
  status: { borderRadius: 13, paddingHorizontal: 9, paddingVertical: 5, backgroundColor: '#EEF1F0' }, statusText: { color: colors.muted, fontSize: 12, fontWeight: '800' }, live: { backgroundColor: colors.primarySoft }, liveText: { color: colors.primary }, rule: { height: 1, backgroundColor: colors.border, marginVertical: 15 }, times: { flexDirection: 'row-reverse', alignItems: 'center' }, tripStat: { alignItems: 'center' }, timeValue: { color: colors.text, fontSize: 14, fontWeight: '800' }, timeLabel: { color: colors.muted, fontSize: 11, marginTop: 3 }, routeLine: { flex: 1, flexDirection: 'row', alignItems: 'center', marginHorizontal: 10 }, dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.primary }, line: { flex: 1, height: 2, backgroundColor: colors.primarySoft }, bus: { fontSize: 17, marginHorizontal: 3 }, busNumber: { color: colors.muted, fontSize: 12, textAlign: 'center', marginTop: 12, writingDirection: 'rtl' },
});
