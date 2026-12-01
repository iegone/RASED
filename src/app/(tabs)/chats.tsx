import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Screen } from '@/components/screen';
import { colors, shadow } from '@/constants/app-theme';
import { conversations } from '@/data/mock-data';

export default function ChatsScreen() {
  return <Screen title="المحادثات" subtitle="تواصل مع المشرفين وإدارة المدرسة" action={<Pressable style={styles.newButton}><Text style={styles.newText}>＋</Text></Pressable>}>
    <View style={styles.notice}><Text style={styles.noticeIcon}>ⓘ</Text><Text style={styles.noticeText}>المحادثات خاصة بمتابعة الرحلات وشؤون الأبناء</Text></View>
    {conversations.map((chat) => <Pressable key={chat.id} onPress={() => router.push(`/chat/${chat.id}` as Href)} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <View style={styles.avatar}><Text style={styles.avatarText}>{chat.emoji}</Text><View style={styles.online} /></View>
      <View style={styles.message}><View style={styles.nameRow}><Text style={styles.name}>{chat.name}</Text><Text style={styles.time}>{chat.time}</Text></View><Text style={styles.role}>{chat.role}</Text><View style={styles.previewRow}>{chat.unread ? <View style={styles.unread}><Text style={styles.unreadText}>{chat.unread}</Text></View> : null}<Text numberOfLines={1} style={[styles.preview, chat.unread > 0 && styles.previewUnread]}>{chat.message}</Text></View></View>
    </Pressable>)}
  </Screen>;
}

const styles = StyleSheet.create({
  newButton: { width: 42, height: 42, borderRadius: 14, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }, newText: { color: '#FFF', fontSize: 24 },
  notice: { flexDirection: 'row-reverse', alignItems: 'center', backgroundColor: colors.primarySoft, padding: 12, borderRadius: 15, gap: 8 }, noticeIcon: { color: colors.primary, fontWeight: '900' }, noticeText: { flex: 1, color: colors.primaryDark, fontSize: 12, textAlign: 'right', writingDirection: 'rtl' },
  row: { flexDirection: 'row-reverse', backgroundColor: colors.surface, borderRadius: 20, padding: 14, borderWidth: 1, borderColor: colors.border, ...shadow }, pressed: { opacity: 0.7 },
  avatar: { width: 56, height: 56, borderRadius: 19, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' }, avatarText: { fontSize: 29 }, online: { position: 'absolute', right: -2, bottom: -2, width: 13, height: 13, borderRadius: 7, backgroundColor: colors.success, borderWidth: 2, borderColor: '#FFF' },
  message: { flex: 1, alignItems: 'flex-end', marginRight: 12 }, nameRow: { width: '100%', flexDirection: 'row-reverse', justifyContent: 'space-between' }, name: { color: colors.text, fontSize: 16, fontWeight: '800' }, time: { color: colors.muted, fontSize: 11 }, role: { color: colors.primary, fontSize: 12, marginTop: 3 }, previewRow: { width: '100%', flexDirection: 'row', alignItems: 'center', marginTop: 7 }, preview: { flex: 1, color: colors.muted, fontSize: 13, textAlign: 'right', writingDirection: 'rtl' }, previewUnread: { color: colors.text, fontWeight: '700' }, unread: { minWidth: 20, height: 20, borderRadius: 10, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginRight: 8 }, unreadText: { color: '#FFF', fontSize: 11, fontWeight: '900' },
});
