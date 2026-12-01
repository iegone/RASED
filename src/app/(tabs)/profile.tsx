import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Screen } from '@/components/screen';
import { colors } from '@/constants/app-theme';
import { router, type Href } from 'expo-router';
import { useSession } from '@/context/session-context';

const menu = [
  { icon: '♙', title: 'بيانات الحساب', subtitle: 'الاسم ورقم الهاتف', route: '/account' }, { icon: '◉', title: 'إعدادات التنبيهات', subtitle: 'تحكم في التنبيهات التي تصلك', route: '/notification-settings' },
  { icon: '▣', title: 'بطاقات الأبناء', subtitle: 'إدارة بطاقات NFC', route: '/cards' }, { icon: '⌘', title: 'اللغة', subtitle: 'العربية', route: '/language' },
  { icon: '?', title: 'المساعدة والدعم', subtitle: 'واتساب والأسئلة الشائعة', route: '/support' }, { icon: '♢', title: 'تغيير كلمة المرور', subtitle: 'حماية حسابك', route: '/change-password' },
];
export default function ProfileScreen() {
  const { session, signOut } = useSession();
  const logout = async () => { await signOut(); router.replace('/login' as Href); };
  return <Screen title="الإعدادات"><View style={styles.profile}><View style={styles.avatar}><Text style={styles.avatarText}>م</Text></View><Text style={styles.name}>{session?.user.name ?? 'محمد أحمد'}</Text><Text style={styles.phone}>{session?.user.phone ?? '+968 9XXX XXXX'}</Text><View style={styles.role}><Text style={styles.roleText}>ولي أمر · مدرسة النور</Text></View></View><View style={styles.menu}>{menu.map((item) => <Pressable key={item.title} onPress={() => router.push(item.route as Href)} style={styles.menuRow}><Text style={styles.chevron}>‹</Text><View style={styles.menuText}><Text style={styles.menuTitle}>{item.title}</Text><Text style={styles.menuSubtitle}>{item.subtitle}</Text></View><View style={styles.menuIcon}><Text style={styles.menuIconText}>{item.icon}</Text></View></Pressable>)}</View><Pressable onPress={() => void logout()} style={styles.logout}><Text style={styles.logoutText}>تسجيل الخروج</Text><Text style={styles.logoutIcon}>↪</Text></Pressable><Pressable><Text style={styles.deactivate}>تعطيل الحساب</Text></Pressable><Text style={styles.version}>RASED · الإصدار 1.0.0</Text></Screen>;
}
const styles = StyleSheet.create({
  profile: { alignItems: 'center', backgroundColor: colors.surface, borderRadius: 24, padding: 22, borderWidth: 1, borderColor: colors.border }, avatar: { width: 78, height: 78, borderRadius: 27, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', borderWidth: 4, borderColor: '#FFF' }, avatarText: { color: colors.primaryDark, fontSize: 30, fontWeight: '900' }, name: { color: colors.text, fontSize: 20, fontWeight: '800', marginTop: 12 }, phone: { color: colors.muted, fontSize: 14, marginTop: 4 }, role: { backgroundColor: colors.primarySoft, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, marginTop: 10 }, roleText: { color: colors.primaryDark, fontSize: 13, fontWeight: '700' },
  menu: { backgroundColor: colors.surface, borderRadius: 22, overflow: 'hidden', borderWidth: 1, borderColor: colors.border }, menuRow: { flexDirection: 'row', alignItems: 'center', padding: 15, borderBottomWidth: 1, borderBottomColor: colors.border }, chevron: { color: '#9AA9A6', fontSize: 26 }, menuText: { flex: 1, alignItems: 'flex-end', marginHorizontal: 11 }, menuTitle: { color: colors.text, fontSize: 16, fontWeight: '700' }, menuSubtitle: { color: colors.muted, fontSize: 12, marginTop: 4 }, menuIcon: { width: 40, height: 40, borderRadius: 13, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' }, menuIconText: { color: colors.primary, fontSize: 18, fontWeight: '800' },
  logout: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 8, borderWidth: 1, borderColor: '#F0D6D6', backgroundColor: '#FFF7F7', borderRadius: 17, padding: 15 }, logoutText: { color: colors.danger, fontSize: 16, fontWeight: '800' }, logoutIcon: { color: colors.danger, fontSize: 20 }, deactivate: { color: colors.danger, fontSize: 13, textAlign: 'center', textDecorationLine: 'underline' }, version: { color: '#A5B2AF', fontSize: 12, textAlign: 'center' },
});
