import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { Screen } from '@/components/screen';
import { MapPreview } from '@/components/map-preview';
import { colors, shadow, softShadow } from '@/constants/app-theme';
import { children as mockChildren, currentTrip } from '@/data/mock-data';
import { useDashboard } from '@/hooks/use-dashboard';
import { useSession } from '@/context/session-context';

const quickActions = [
  { icon: '⊘', label: 'تسجيل غياب', hint: 'حدد الأيام والرحلات', route: '/absence', tone: 'danger' },
  { icon: '✓', label: 'طلب إذن', hint: 'خروج أو تغيير مرافق', route: '/permissions', tone: 'primary' },
  { icon: '⌂', label: 'موقع المنزل', hint: 'نقطة الاستلام', route: '/home-location', tone: 'accent' },
  { icon: '☎', label: 'بيانات الحافلة', hint: 'السائق والمشرفة', route: '/bus', tone: 'blue' },
] as const;

const today = new Intl.DateTimeFormat('ar-OM', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());

export default function HomeScreen() {
  const { session } = useSession();
  const { data, loading, error, reload } = useDashboard();
  const children = data?.children.map((child) => ({ ...child, status: statusLabel(child.status), emoji: child.emoji || '👤' })) ?? mockChildren;
  const activeTrip = data?.activeTrip;
  const firstName = session?.user.name.split(' ')[0] ?? 'محمد';

  return <Screen>
    <View style={styles.topbar}>
      <Pressable accessibilityLabel="فتح التنبيهات" style={styles.bell} onPress={() => router.push('/alerts')}><Text style={styles.bellText}>●</Text><View style={styles.badge} /></Pressable>
      <View style={styles.welcome}><Text style={styles.hello}>أهلًا، {firstName} 👋</Text><Text style={styles.date}>{today}</Text></View>
      <View style={styles.avatar}><Text style={styles.avatarText}>{firstName.charAt(0)}</Text></View>
    </View>

    {error ? <Pressable onPress={() => void reload()} style={styles.serverError}><View><Text style={styles.serverErrorTitle}>تعذر تحديث البيانات</Text><Text style={styles.serverErrorText}>اضغط للمحاولة مرة أخرى</Text></View><Text style={styles.retry}>↻</Text></Pressable> : null}

    <Pressable onPress={() => router.push('/tracking')} style={({ pressed }) => [styles.hero, pressed && styles.pressed]}>
      <View style={styles.heroGlow} />
      <View style={styles.heroHeader}>
        <View style={styles.live}><View style={styles.liveDot} /><Text style={styles.liveText}>{activeTrip ? 'متصل الآن' : 'آخر رحلة'}</Text></View>
        <View style={styles.tripKind}><Text style={styles.tripKindText}>رحلة الذهاب</Text><Text style={styles.busIcon}>🚌</Text></View>
      </View>
      <Text style={styles.heroTitle}>{activeTrip ? 'الحافلة في الطريق إلى المدرسة' : currentTrip.status}</Text>
      <Text style={styles.heroSub}>يوسف داخل {activeTrip?.busNumber ?? currentTrip.busNumber} بأمان</Text>
      <View style={styles.stats}>
        <HeroStat value={currentTrip.eta} label="الوصول المتوقع" />
        <View style={styles.divider} />
        <HeroStat value={currentTrip.distance} label="المسافة المتبقية" />
        <View style={styles.divider} />
        <HeroStat value={activeTrip ? 'مباشر' : currentTrip.lastUpdate} label="حالة التتبع" />
      </View>
      <View style={styles.heroAction}><Text style={styles.heroActionText}>فتح التتبع المباشر</Text><Text style={styles.heroArrow}>‹</Text></View>
    </Pressable>

    <SectionHeader title="الخدمات السريعة" />
    <View style={styles.quickGrid}>{quickActions.map((item) => <QuickAction key={item.label} {...item} />)}</View>

    <View style={styles.sectionHeader}><Pressable onPress={() => router.push('/tracking')}><Text style={styles.link}>عرض التفاصيل</Text></Pressable><Text style={styles.sectionTitle}>موقع الحافلة</Text></View>
    <Pressable onPress={() => router.push('/tracking')} style={({ pressed }) => [styles.mapCard, pressed && styles.pressed]}>
      <MapPreview compact interactive={false} latitude={activeTrip?.latitude} longitude={activeTrip?.longitude} />
      <View style={styles.mapFooter}><Text style={styles.mapFooterAction}>فتح الخريطة ‹</Text><View><Text style={styles.mapFooterTitle}>آخر موقع مستلم</Text><Text style={styles.mapFooterSub}>{activeTrip ? 'متصل بالسيرفر الآن' : 'بيانات تجريبية'}</Text></View></View>
    </Pressable>

    <View style={styles.sectionHeader}><Pressable onPress={() => router.push('/children')}><Text style={styles.link}>عرض الكل</Text></Pressable><Text style={styles.sectionTitle}>الأبناء</Text></View>
    {loading && !data ? <View style={styles.loading}><ActivityIndicator color={colors.primary} /><Text style={styles.loadingText}>جاري تحديث حالة الأبناء…</Text></View> : null}
    <View style={styles.childrenRow}>{children.map((child) => <Pressable key={child.id} onPress={() => router.push('/children')} style={({ pressed }) => [styles.childCard, pressed && styles.pressed]}><View style={styles.childEmoji}><Text style={styles.childEmojiText}>{child.emoji}</Text></View><View style={styles.childInfo}><Text style={styles.childName}>{child.name}</Text><Text style={styles.childGrade}>{child.grade}</Text><View style={styles.childStatusRow}><View style={styles.statusDot} /><Text style={styles.childStatus}>{child.status}</Text></View></View><Text style={styles.cardArrow}>‹</Text></Pressable>)}</View>
  </Screen>;
}

function HeroStat({ value, label }: { value: string; label: string }) { return <View style={styles.stat}><Text numberOfLines={1} style={styles.statValue}>{value}</Text><Text style={styles.statLabel}>{label}</Text></View>; }
function SectionHeader({ title }: { title: string }) { return <View style={styles.sectionHeaderSolo}><Text style={styles.sectionTitle}>{title}</Text></View>; }
function QuickAction({ icon, label, hint, route, tone }: typeof quickActions[number]) {
  return <Pressable onPress={() => router.push(route as Href)} style={({ pressed }) => [styles.quick, pressed && styles.pressed]}><View style={[styles.quickIcon, styles[`${tone}Tone`]]}><Text style={styles.quickEmoji}>{icon}</Text></View><View style={styles.quickText}><Text style={styles.quickLabel}>{label}</Text><Text style={styles.quickHint}>{hint}</Text></View><Text style={styles.quickArrow}>‹</Text></Pressable>;
}

const styles = StyleSheet.create({
  topbar: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 48, height: 48, borderRadius: 17, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#CBE6DF' }, avatarText: { color: colors.primaryDark, fontSize: 19, fontWeight: '900' },
  welcome: { flex: 1, alignItems: 'flex-end' }, hello: { fontSize: 19, fontWeight: '900', color: colors.text, writingDirection: 'rtl' }, date: { fontSize: 13, color: colors.muted, marginTop: 4, writingDirection: 'rtl' },
  bell: { width: 46, height: 46, borderRadius: 16, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border, ...softShadow }, bellText: { color: colors.primary, fontSize: 18 }, badge: { position: 'absolute', width: 9, height: 9, borderRadius: 5, backgroundColor: colors.danger, top: 9, right: 10, borderWidth: 2, borderColor: '#FFF' },
  serverError: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.dangerSoft, borderRadius: 17, padding: 14, borderWidth: 1, borderColor: '#F5D3D3' }, serverErrorTitle: { color: colors.danger, fontSize: 14, fontWeight: '900', textAlign: 'right' }, serverErrorText: { color: '#986060', fontSize: 12, marginTop: 3, textAlign: 'right' }, retry: { color: colors.danger, fontSize: 23, fontWeight: '900' },
  hero: { borderRadius: 30, backgroundColor: colors.primaryDark, padding: 20, overflow: 'hidden', ...shadow }, pressed: { opacity: 0.78, transform: [{ scale: 0.995 }] }, heroGlow: { position: 'absolute', width: 210, height: 210, borderRadius: 110, backgroundColor: colors.primary, opacity: 0.42, top: -125, left: -55 },
  heroHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, live: { backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 20, paddingHorizontal: 11, paddingVertical: 7, flexDirection: 'row', alignItems: 'center', gap: 7 }, liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#65E3B4' }, liveText: { color: '#E8FFF7', fontSize: 13, fontWeight: '800' }, tripKind: { flexDirection: 'row-reverse', alignItems: 'center', gap: 7 }, tripKindText: { color: '#BDE1D9', fontSize: 13, fontWeight: '700' }, busIcon: { fontSize: 25 },
  heroTitle: { color: '#FFFFFF', fontSize: 23, lineHeight: 32, fontWeight: '900', marginTop: 22, textAlign: 'right', writingDirection: 'rtl' }, heroSub: { color: '#CBE7E1', fontSize: 14, lineHeight: 22, marginTop: 5, textAlign: 'right', writingDirection: 'rtl' },
  stats: { flexDirection: 'row-reverse', marginTop: 21, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 19, paddingVertical: 14, alignItems: 'center' }, stat: { flex: 1, alignItems: 'center', paddingHorizontal: 3 }, statValue: { color: '#FFFFFF', fontSize: 14, fontWeight: '900', writingDirection: 'rtl' }, statLabel: { color: '#A9D1C8', fontSize: 11, marginTop: 5, textAlign: 'center' }, divider: { height: 32, width: 1, backgroundColor: 'rgba(255,255,255,0.17)' },
  heroAction: { marginTop: 16, paddingTop: 14, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.13)', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, heroActionText: { color: '#FFF', fontSize: 14, fontWeight: '800' }, heroArrow: { color: '#FFF', fontSize: 26, lineHeight: 26 },
  sectionHeaderSolo: { alignItems: 'flex-end', marginBottom: -8 }, sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: -8 }, sectionTitle: { color: colors.text, fontSize: 20, fontWeight: '900', textAlign: 'right' }, link: { color: colors.primary, fontSize: 13, fontWeight: '800' },
  quickGrid: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 10 }, quick: { width: '48.5%', minHeight: 92, flexDirection: 'row-reverse', alignItems: 'center', backgroundColor: colors.surface, borderRadius: 20, padding: 13, borderWidth: 1, borderColor: colors.border, ...softShadow }, quickIcon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' }, primaryTone: { backgroundColor: colors.primarySoft }, dangerTone: { backgroundColor: colors.dangerSoft }, accentTone: { backgroundColor: colors.accentSoft }, blueTone: { backgroundColor: '#EAF1FC' }, quickEmoji: { color: colors.primaryDark, fontSize: 20, fontWeight: '900' }, quickText: { flex: 1, alignItems: 'flex-end', marginHorizontal: 9 }, quickLabel: { color: colors.text, fontSize: 14, fontWeight: '900', textAlign: 'right' }, quickHint: { color: colors.muted, fontSize: 11, lineHeight: 16, marginTop: 3, textAlign: 'right' }, quickArrow: { color: '#A0AFAC', fontSize: 22 },
  mapCard: { backgroundColor: colors.surface, borderRadius: 25, overflow: 'hidden', borderWidth: 1, borderColor: colors.border, ...softShadow }, mapFooter: { minHeight: 66, paddingHorizontal: 15, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, mapFooterTitle: { color: colors.text, fontSize: 14, fontWeight: '900', textAlign: 'right' }, mapFooterSub: { color: colors.success, fontSize: 12, fontWeight: '700', marginTop: 3, textAlign: 'right' }, mapFooterAction: { color: colors.primary, fontSize: 13, fontWeight: '800' },
  loading: { minHeight: 80, borderRadius: 18, alignItems: 'center', justifyContent: 'center', flexDirection: 'row-reverse', gap: 10, backgroundColor: colors.surface }, loadingText: { color: colors.muted, fontSize: 13 }, childrenRow: { gap: 10 },
  childCard: { minHeight: 86, backgroundColor: colors.surface, borderRadius: 21, padding: 14, flexDirection: 'row-reverse', alignItems: 'center', borderWidth: 1, borderColor: colors.border, ...softShadow }, childEmoji: { width: 56, height: 56, borderRadius: 19, backgroundColor: '#F3EDE3', alignItems: 'center', justifyContent: 'center' }, childEmojiText: { fontSize: 29 }, childInfo: { flex: 1, alignItems: 'flex-end', marginRight: 12 }, childName: { color: colors.text, fontSize: 17, fontWeight: '900' }, childGrade: { color: colors.muted, fontSize: 13, marginTop: 2 }, childStatusRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 5, marginTop: 6 }, statusDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.success }, childStatus: { color: colors.success, fontSize: 12, fontWeight: '800' }, cardArrow: { color: '#9BACAA', fontSize: 27, marginLeft: 3 },
});

function statusLabel(status: string) { return ({ on_bus: 'داخل الحافلة', at_school: 'في المدرسة', home: 'في المنزل' } as Record<string, string>)[status] ?? status; }
