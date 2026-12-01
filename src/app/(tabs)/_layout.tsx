import { Redirect, Tabs, type Href } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { ActivityIndicator, Platform, StyleSheet, View, type ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '@/constants/app-theme';
import { useSession } from '@/context/session-context';

const icons = {
  index: { ios: 'house.fill', android: 'home', web: 'home' },
  trips: { ios: 'bus.fill', android: 'directions_bus', web: 'directions_bus' },
  tracking: { ios: 'location.fill', android: 'location_on', web: 'location_on' },
  chats: { ios: 'bubble.left.and.bubble.right.fill', android: 'chat_bubble', web: 'chat_bubble' },
  profile: { ios: 'person.crop.circle.fill', android: 'account_circle', web: 'account_circle' },
} as const;

function TabIcon({ name, color, focused }: { name: string; color: ColorValue; focused: boolean }) {
  const symbol = icons[name as keyof typeof icons] ?? icons.index;
  return (
    <View accessible={false} style={[styles.iconWrap, focused && styles.iconWrapActive]}>
      <SymbolView name={symbol} size={21} tintColor={color} />
    </View>
  );
}

export default function TabLayout() {
  const { session, loading } = useSession();
  const insets = useSafeAreaInsets();
  if (loading) return <View style={styles.loading}><ActivityIndicator color={colors.primary} /></View>;
  if (!session) return <Redirect href={'/login' as Href} />;
  return <Tabs screenOptions={({ route }) => ({
    headerShown: false, tabBarActiveTintColor: colors.primary, tabBarInactiveTintColor: '#91A09D',
    tabBarIcon: ({ color, focused }) => <TabIcon name={route.name} color={color} focused={focused} />, tabBarLabelStyle: styles.label,
    tabBarStyle: [styles.tabBar, { height: 64 + Math.max(insets.bottom, Platform.OS === 'web' ? 8 : 0), paddingBottom: Math.max(insets.bottom, 8) }],
    tabBarItemStyle: styles.tabItem, tabBarIconStyle: styles.iconSlot, tabBarLabelPosition: 'below-icon',
    tabBarAllowFontScaling: false, tabBarHideOnKeyboard: true,
  })}>
    <Tabs.Screen name="index" options={{ title: 'الرئيسية' }} />
    <Tabs.Screen name="trips" options={{ title: 'رحلات' }} />
    <Tabs.Screen name="tracking" options={{ title: 'التتبع' }} />
    <Tabs.Screen name="chats" options={{ title: 'الدردشة', tabBarBadge: 2, tabBarBadgeStyle: styles.badge }} />
    <Tabs.Screen name="profile" options={{ title: 'حسابي' }} />
    <Tabs.Screen name="alerts" options={{ href: null }} />
  </Tabs>;
}

const styles = StyleSheet.create({
  tabBar: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingTop: 6, backgroundColor: '#FFFFFF', borderTopColor: colors.border, borderTopWidth: 1 },
  tabItem: { flex: 1, minWidth: 0, paddingHorizontal: 0 },
  iconSlot: { width: '100%', height: 29, marginTop: 0, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 11, lineHeight: 14, fontWeight: '800', marginTop: 1, marginBottom: 0 },
  iconWrap: { width: 40, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  iconWrapActive: { backgroundColor: colors.primarySoft },
  badge: { backgroundColor: colors.danger, color: '#FFFFFF', fontSize: 10, fontWeight: '800', minWidth: 16, height: 16, lineHeight: 16, top: 1 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
});
