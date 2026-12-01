import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { DetailScreen } from '@/components/detail-screen';
import { ResourceState } from '@/components/ui';
import { colors } from '@/constants/app-theme';
import { useParentAction } from '@/hooks/use-parent-action';
import { useParentResource } from '@/hooks/use-parent-resource';
import { parentApi, type PermissionStatus } from '@/services/api/parent-api';

const statusLabels: Record<PermissionStatus, string> = { pending: 'قيد المراجعة', approved: 'معتمد', rejected: 'مرفوض', completed: 'مكتمل' };
const permissionTypes = ['خروج مع ولي الأمر', 'خروج مبكر', 'تغيير المرافق'] as const;
type Filter = 'all' | 'pending' | 'approved';

export default function PermissionsScreen() {
  const permissions = useParentResource(parentApi.getPermissions);
  const children = useParentResource(parentApi.getChildren);
  const run = useParentAction();
  const [filter, setFilter] = useState<Filter>('all');
  const [formOpen, setFormOpen] = useState(false);
  const [childId, setChildId] = useState('');
  const [type, setType] = useState<string>(permissionTypes[0]);
  const [date, setDate] = useState(defaultDate());
  const [time, setTime] = useState('12:30');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const selectedChildId = childId || children.data?.[0]?.id || '';

  const visible = useMemo(() => permissions.data?.filter((item) => filter === 'all' || item.status === filter) ?? [], [filter, permissions.data]);
  const submit = async () => {
    setFormError(null); setSuccess(null);
    if (!selectedChildId) return setFormError('اختر الابن أولًا');
    const permissionAt = new Date(`${date}T${time}:00`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time) || Number.isNaN(permissionAt.getTime())) return setFormError('تأكد من التاريخ والوقت');
    setSaving(true);
    try {
      await run((token) => parentApi.addPermission(token, { childId: selectedChildId, type, permissionAt: permissionAt.toISOString(), notes: notes.trim() || undefined }));
      await permissions.reload();
      setSuccess('تم إرسال طلب الإذن إلى المدرسة'); setNotes(''); setFormOpen(false); setFilter('all');
    } catch (failure) { setFormError(failure instanceof Error ? failure.message : 'تعذر إرسال طلب الإذن'); }
    finally { setSaving(false); }
  };

  return <DetailScreen title="الأذونات" subtitle="الطلبات وحالات اعتماد المدرسة" action={<Pressable accessibilityLabel="إضافة إذن" onPress={() => setFormOpen((value) => !value)} style={styles.add}><Text style={styles.addText}>{formOpen ? '×' : '＋'}</Text></Pressable>}>
    <View style={styles.tabs}><Tab title="الكل" active={filter === 'all'} onPress={() => setFilter('all')} /><Tab title="قيد المراجعة" active={filter === 'pending'} onPress={() => setFilter('pending')} /><Tab title="المعتمدة" active={filter === 'approved'} onPress={() => setFilter('approved')} /></View>
    {success ? <View style={styles.success}><Text style={styles.successText}>{success}</Text></View> : null}
    {formOpen ? <View style={styles.form}>
      <Text style={styles.formTitle}>طلب إذن جديد</Text>
      <Text style={styles.label}>الابن</Text><View style={styles.choices}>{children.data?.map((child) => <Choice key={child.id} label={child.name} active={selectedChildId === child.id} onPress={() => setChildId(child.id)} />)}</View>
      <Text style={styles.label}>نوع الإذن</Text><View style={styles.choices}>{permissionTypes.map((value) => <Choice key={value} label={value} active={type === value} onPress={() => setType(value)} />)}</View>
      <View style={styles.dateRow}><View style={styles.dateField}><Text style={styles.label}>الوقت</Text><TextInput value={time} onChangeText={setTime} placeholder="HH:MM" keyboardType="numbers-and-punctuation" style={styles.input} textAlign="right" /></View><View style={styles.dateField}><Text style={styles.label}>التاريخ</Text><TextInput value={date} onChangeText={setDate} placeholder="YYYY-MM-DD" keyboardType="numbers-and-punctuation" style={styles.input} textAlign="right" /></View></View>
      <Text style={styles.label}>تفاصيل اختيارية</Text><TextInput value={notes} onChangeText={setNotes} placeholder="تفاصيل الطلب للمدرسة" multiline maxLength={500} style={[styles.input, styles.notes]} textAlign="right" />
      {formError ? <Text style={styles.error}>{formError}</Text> : null}
      <Pressable disabled={saving} onPress={() => void submit()} style={[styles.button, saving && styles.disabled]}>{saving ? <ActivityIndicator color="#FFF" /> : <Text style={styles.buttonText}>إرسال طلب الإذن</Text>}</Pressable>
    </View> : null}
    {permissions.loading || permissions.error ? <ResourceState loading={permissions.loading} error={permissions.error} onRetry={() => void permissions.reload()} /> : null}
    {!permissions.loading && !permissions.error && !visible.length ? <ResourceState loading={false} error={null} onRetry={() => void permissions.reload()} empty={{ icon: '✓', title: filter === 'all' ? 'لا توجد طلبات إذن' : 'لا توجد طلبات بهذه الحالة', body: 'يمكنك إضافة طلب جديد وإرساله إلى المدرسة.' }} /> : null}
    {visible.map((item) => <View key={item.id} style={styles.card}><View style={[styles.icon, item.status === 'rejected' && styles.rejectedIcon]}><Text style={styles.iconText}>{item.status === 'rejected' ? '×' : '✓'}</Text></View><View style={styles.content}><View style={styles.top}><Text style={[styles.status, item.status === 'approved' && styles.approved, item.status === 'rejected' && styles.rejected]}>{statusLabels[item.status]}</Text><Text style={styles.child}>{item.child}</Text></View><Text style={styles.type}>{item.type}</Text><Text style={styles.date}>{formatDateTime(item.permissionAt)}</Text>{item.notes ? <Text style={styles.cardNotes}>{item.notes}</Text> : null}</View></View>)}
    {!formOpen ? <Pressable onPress={() => setFormOpen(true)} style={styles.button}><Text style={styles.buttonText}>إضافة طلب إذن</Text></Pressable> : null}
  </DetailScreen>;
}

function Tab({ title, active, onPress }: { title: string; active: boolean; onPress: () => void }) { return <Pressable onPress={onPress} style={[styles.tab, active && styles.active]}><Text style={[styles.tabText, active && styles.activeText]}>{title}</Text></Pressable>; }
function Choice({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) { return <Pressable onPress={onPress} style={[styles.choice, active && styles.choiceActive]}><Text style={[styles.choiceText, active && styles.choiceTextActive]}>{label}</Text></Pressable>; }
function defaultDate() { const value = new Date(); value.setDate(value.getDate() + 1); return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`; }
function formatDateTime(value: string) { return new Intl.DateTimeFormat('ar-OM', { day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(value)); }

const styles = StyleSheet.create({
  add: { width: 38, height: 38, borderRadius: 13, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }, addText: { color: '#FFF', fontSize: 22 }, tabs: { flexDirection: 'row-reverse', backgroundColor: '#E8EFED', borderRadius: 15, padding: 4 }, tab: { flex: 1, paddingVertical: 9, borderRadius: 12 }, tabText: { color: colors.muted, textAlign: 'center', fontSize: 12, fontWeight: '700' }, active: { backgroundColor: '#FFF' }, activeText: { color: colors.primaryDark },
  form: { backgroundColor: colors.surface, borderRadius: 22, padding: 17, borderWidth: 1, borderColor: colors.border, gap: 10 }, formTitle: { color: colors.text, fontSize: 18, fontWeight: '900', textAlign: 'right' }, label: { color: colors.text, fontSize: 13, fontWeight: '800', textAlign: 'right', marginTop: 3 }, choices: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8 }, choice: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.background, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 13 }, choiceActive: { borderColor: colors.primary, backgroundColor: colors.primarySoft }, choiceText: { color: colors.muted, fontSize: 13, fontWeight: '700' }, choiceTextActive: { color: colors.primaryDark }, dateRow: { flexDirection: 'row-reverse', gap: 9 }, dateField: { flex: 1, gap: 7 }, input: { minHeight: 48, backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border, borderRadius: 14, paddingHorizontal: 13, color: colors.text, fontSize: 15, writingDirection: 'rtl' }, notes: { minHeight: 82, paddingTop: 12, textAlignVertical: 'top' }, error: { color: colors.danger, fontSize: 13, textAlign: 'right' }, success: { backgroundColor: colors.primarySoft, borderRadius: 15, padding: 12 }, successText: { color: colors.primaryDark, fontSize: 13, fontWeight: '800', textAlign: 'right' },
  card: { flexDirection: 'row-reverse', alignItems: 'center', backgroundColor: colors.surface, borderRadius: 19, padding: 15, borderWidth: 1, borderColor: colors.border }, icon: { width: 47, height: 47, borderRadius: 15, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }, rejectedIcon: { backgroundColor: colors.dangerSoft }, iconText: { color: colors.primary, fontSize: 21, fontWeight: '900' }, content: { flex: 1, alignItems: 'flex-end', marginRight: 12 }, top: { width: '100%', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, status: { color: '#A56A00', backgroundColor: '#FFF0D5', fontSize: 11, fontWeight: '800', paddingHorizontal: 8, paddingVertical: 5, borderRadius: 11 }, approved: { color: colors.primary, backgroundColor: colors.primarySoft }, rejected: { color: colors.danger, backgroundColor: colors.dangerSoft }, child: { color: colors.text, fontSize: 16, fontWeight: '800' }, type: { color: colors.text, fontSize: 13, marginTop: 7 }, date: { color: colors.muted, fontSize: 11, marginTop: 3 }, cardNotes: { color: colors.muted, fontSize: 11, marginTop: 5, textAlign: 'right' }, button: { minHeight: 52, backgroundColor: colors.primary, borderRadius: 17, padding: 14, alignItems: 'center', justifyContent: 'center' }, disabled: { opacity: 0.6 }, buttonText: { color: '#FFF', fontSize: 15, fontWeight: '900' },
});
