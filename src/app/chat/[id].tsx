import { useState } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DetailScreen } from '@/components/detail-screen';
import { colors } from '@/constants/app-theme';
import { conversations } from '@/data/mock-data';

const messages = [
  { id: '1', text: 'صباح الخير، الباص في طريقه إليكم', time: '06:45 ص', mine: false },
  { id: '2', text: 'صباح النور، يوسف جاهز عند نقطة الاستلام', time: '06:47 ص', mine: true },
  { id: '3', text: 'تمام، تم استلام ملاحظتك', time: '08:12 ص', mine: false },
];

export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const chat = conversations.find((item) => item.id === id) ?? conversations[0];
  const [value, setValue] = useState('');
  return <SafeAreaView style={styles.safe} edges={['bottom']}><KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <DetailScreen title={chat.name} subtitle={chat.role}>{messages.map((message) => <View key={message.id} style={[styles.bubble, message.mine ? styles.mine : styles.theirs]}><Text style={[styles.message, message.mine && styles.mineText]}>{message.text}</Text><Text style={[styles.time, message.mine && styles.mineTime]}>{message.time}</Text></View>)}</DetailScreen>
    <View style={styles.composer}><Pressable disabled={!value.trim()} onPress={() => setValue('')} style={[styles.send, !value.trim() && styles.disabled]}><Text style={styles.sendText}>➤</Text></Pressable><TextInput value={value} onChangeText={setValue} placeholder="اكتب رسالة..." placeholderTextColor="#91A09D" style={styles.input} textAlign="right" /></View>
  </KeyboardAvoidingView></SafeAreaView>;
}
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background }, flex: { flex: 1 }, bubble: { maxWidth: '82%', borderRadius: 18, paddingHorizontal: 14, paddingVertical: 10 }, mine: { alignSelf: 'flex-start', backgroundColor: colors.primary }, theirs: { alignSelf: 'flex-end', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }, message: { color: colors.text, fontSize: 14, lineHeight: 20, textAlign: 'right', writingDirection: 'rtl' }, mineText: { color: '#FFF' }, time: { color: colors.muted, fontSize: 11, marginTop: 5 }, mineTime: { color: '#C5E1DC' },
  composer: { flexDirection: 'row', alignItems: 'center', gap: 9, padding: 12, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border }, input: { flex: 1, height: 46, borderRadius: 16, backgroundColor: colors.background, paddingHorizontal: 14, color: colors.text, fontSize: 15 }, send: { width: 46, height: 46, borderRadius: 15, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }, disabled: { opacity: 0.4 }, sendText: { color: '#FFF', fontSize: 17 },
});
