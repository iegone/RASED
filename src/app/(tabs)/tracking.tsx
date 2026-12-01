import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Screen } from '@/components/screen';
import { MapPreview } from '@/components/map-preview';
import { colors, shadow, softShadow } from '@/constants/app-theme';
import { currentTrip } from '@/data/mock-data';
import { useDashboard } from '@/hooks/use-dashboard';

export default function TrackingScreen() {
  const { data, error, reload } = useDashboard();
  const trip = data?.activeTrip;

  return <Screen title="تتبع الرحلة" subtitle={trip?.updatedAt ? 'الموقع متصل بالحافلة' : 'آخر موقع متاح'}>
    {error ? <Pressable onPress={() => void reload()} style={styles.error}><Text style={styles.errorText}>تعذر تحديث الموقع · اضغط للمحاولة</Text><Text style={styles.retry}>↻</Text></Pressable> : null}

    <View style={styles.mapCard}>
      <MapPreview latitude={trip?.latitude} longitude={trip?.longitude} />
      <View style={styles.mapStatus}><View style={styles.statusInfo}><View style={styles.statusDot} /><View><Text style={styles.statusTitle}>{trip ? 'الرحلة نشطة الآن' : currentTrip.status}</Text><Text style={styles.statusSub}>آخر تحديث من السيرفر</Text></View></View><View style={styles.eta}><Text style={styles.etaValue}>{currentTrip.eta}</Text><Text style={styles.etaLabel}>للوصول</Text></View></View>
    </View>

    <View style={styles.nextStop}>
      <View style={styles.nextIcon}><Text style={styles.nextIconText}>⌖</Text></View>
      <View style={styles.nextText}><Text style={styles.nextLabel}>المحطة القادمة</Text><Text style={styles.nextValue}>شارع المدارس · بوشر</Text></View>
      <Text style={styles.distance}>{currentTrip.distance}</Text>
    </View>

    <View style={styles.sectionHeader}><Text style={styles.sectionTitle}>تفاصيل الحافلة</Text><Pressable onPress={() => router.push('/bus')}><Text style={styles.sectionLink}>المزيد</Text></Pressable></View>
    <View style={styles.detailsGrid}>
      <Detail icon="🚌" label="رقم الحافلة" value={trip?.busNumber ?? currentTrip.busNumber} />
      <Detail icon="▣" label="رقم اللوحة" value={trip?.plate ?? currentTrip.plate} />
      <Detail icon="👨🏻" label="السائق" value={trip?.driver ?? currentTrip.driver} />
      <Detail icon="👩🏻" label="المشرفة" value={trip?.supervisor ?? currentTrip.supervisor} />
    </View>

    <View style={styles.sectionHeader}><Text style={styles.sectionTitle}>تقدم الرحلة</Text><Text style={styles.progress}>2 من 3</Text></View>
    <View style={styles.timelineCard}>
      <Timeline title="انطلقت الحافلة" detail="من المحطة الرئيسية" time="06:58 ص" done />
      <Timeline title="صعد يوسف للحافلة" detail="تم تأكيد الصعود بأمان" time="07:02 ص" done />
      <Timeline title="الوصول إلى المدرسة" detail="مدرسة النور الخاصة" time="متوقع 07:35 ص" last />
    </View>
  </Screen>;
}

function Detail({ icon, label, value }: { icon: string; label: string; value: string }) {
  return <View style={styles.detail}><View style={styles.detailIcon}><Text style={styles.detailEmoji}>{icon}</Text></View><Text numberOfLines={1} style={styles.detailValue}>{value}</Text><Text style={styles.detailLabel}>{label}</Text></View>;
}

function Timeline({ title, detail, time, done = false, last = false }: { title: string; detail: string; time: string; done?: boolean; last?: boolean }) {
  return <View style={styles.timelineRow}><View style={styles.timelineMarker}><View style={[styles.timelineDot, done && styles.timelineDone]}><Text style={styles.check}>{done ? '✓' : ''}</Text></View>{!last ? <View style={[styles.timelineLine, done && styles.timelineLineDone]} /> : null}</View><View style={styles.timelineText}><View style={styles.timelineTop}><Text style={styles.timelineTime}>{time}</Text><Text style={styles.timelineTitle}>{title}</Text></View><Text style={styles.timelineDetail}>{detail}</Text></View></View>;
}

const styles = StyleSheet.create({
  error: { backgroundColor: colors.dangerSoft, borderRadius: 16, padding: 13, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between' }, errorText: { color: colors.danger, fontSize: 13, fontWeight: '800' }, retry: { color: colors.danger, fontSize: 22 },
  mapCard: { backgroundColor: colors.surface, borderRadius: 26, overflow: 'hidden', borderWidth: 1, borderColor: colors.border, ...shadow },
  mapStatus: { minHeight: 78, paddingHorizontal: 15, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between' }, statusInfo: { flex: 1, flexDirection: 'row-reverse', alignItems: 'center', gap: 9 }, statusDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.success, shadowColor: colors.success, shadowOpacity: 0.35, shadowRadius: 6 }, statusTitle: { color: colors.text, fontSize: 16, fontWeight: '900', textAlign: 'right' }, statusSub: { color: colors.muted, fontSize: 12, marginTop: 3, textAlign: 'right' },
  eta: { minWidth: 76, alignItems: 'center', backgroundColor: colors.primarySoft, borderRadius: 16, paddingHorizontal: 11, paddingVertical: 9 }, etaValue: { color: colors.primaryDark, fontSize: 15, fontWeight: '900' }, etaLabel: { color: colors.primary, fontSize: 11, marginTop: 2 },
  nextStop: { flexDirection: 'row-reverse', alignItems: 'center', backgroundColor: colors.surface, borderRadius: 20, padding: 14, borderWidth: 1, borderColor: colors.border, ...softShadow }, nextIcon: { width: 46, height: 46, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accentSoft }, nextIconText: { color: '#9A6B00', fontSize: 22, fontWeight: '900' }, nextText: { flex: 1, alignItems: 'flex-end', marginHorizontal: 11 }, nextLabel: { color: colors.muted, fontSize: 12 }, nextValue: { color: colors.text, fontSize: 15, fontWeight: '900', marginTop: 3, textAlign: 'right' }, distance: { color: colors.primary, fontSize: 13, fontWeight: '900', backgroundColor: colors.primaryFaint, borderRadius: 12, paddingHorizontal: 9, paddingVertical: 6 },
  sectionHeader: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', marginBottom: -8 }, sectionTitle: { color: colors.text, fontSize: 20, fontWeight: '900' }, sectionLink: { color: colors.primary, fontSize: 13, fontWeight: '800' }, progress: { color: colors.primary, fontSize: 12, fontWeight: '900', backgroundColor: colors.primarySoft, borderRadius: 12, paddingHorizontal: 9, paddingVertical: 5 },
  detailsGrid: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 10 }, detail: { width: '48.5%', minHeight: 132, backgroundColor: colors.surface, borderRadius: 20, padding: 14, alignItems: 'flex-end', borderWidth: 1, borderColor: colors.border, ...softShadow }, detailIcon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primaryFaint }, detailEmoji: { fontSize: 20 }, detailValue: { width: '100%', color: colors.text, fontSize: 15, fontWeight: '900', textAlign: 'right', marginTop: 12 }, detailLabel: { color: colors.muted, fontSize: 12, textAlign: 'right', marginTop: 3 },
  timelineCard: { backgroundColor: colors.surface, borderRadius: 22, padding: 17, borderWidth: 1, borderColor: colors.border, ...softShadow }, timelineRow: { minHeight: 88, flexDirection: 'row-reverse' }, timelineMarker: { width: 28, alignItems: 'center' }, timelineDot: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: '#C7D5D2', backgroundColor: '#FFF', alignItems: 'center', justifyContent: 'center' }, timelineDone: { backgroundColor: colors.primary, borderColor: colors.primary }, check: { color: '#FFF', fontSize: 13, fontWeight: '900' }, timelineLine: { flex: 1, width: 2, backgroundColor: '#DCE6E4' }, timelineLineDone: { backgroundColor: colors.primarySoft }, timelineText: { flex: 1, marginRight: 12, paddingBottom: 18 }, timelineTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, timelineTitle: { color: colors.text, fontSize: 15, fontWeight: '900', textAlign: 'right' }, timelineTime: { color: colors.muted, fontSize: 11 }, timelineDetail: { color: colors.muted, fontSize: 12, lineHeight: 18, marginTop: 5, textAlign: 'right' },
});
