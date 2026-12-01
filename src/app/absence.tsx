import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { DetailScreen } from '@/components/detail-screen';
import { ResourceState } from '@/components/ui';
import { colors } from '@/constants/app-theme';
import { useParentAction } from '@/hooks/use-parent-action';
import { useParentResource } from '@/hooks/use-parent-resource';
import { parentApi, type AbsenceScope } from '@/services/api/parent-api';

const scopeLabels: Record<AbsenceScope, string> = { go: 'رحلة الذهاب', return: 'رحلة العودة', both: 'الذهاب والعودة' };

export default function AbsenceScreen() {
  const absences = useParentResource(parentApi.getAbsences);
  const children = useParentResource(parentApi.getChildren);
  const run = useParentAction();
  const [formOpen, setFormOpen] = useState(false);
  const [childId, setChildId] = useState('');
  const [date, setDate] = useState(defaultDate());
  const [scope, setScope] = useState<AbsenceScope>('both');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const selectedChildId = childId || children.data?.[0]?.id || '';

  const submit = async () => {
    setFormError(null); setSuccess(null);
    if (!selectedChildId) return setFormError('اختر الابن أولًا');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(new Date(`${date}T12:00:00`).getTime())) return setFormError('اكتب التاريخ بصيغة YYYY-MM-DD');
    setSaving(true);
    try {
      await run((token) => parentApi.addAbsence(token, { childId: selectedChildId, date, scope, notes: notes.trim() || undefined }));
      await absences.reload();
      setSuccess('تم تسجيل الغياب وإرساله للمشرف'); setNotes(''); setFormOpen(false);
    } catch (failure) { setFormError(failure instanceof Error ? failure.message : 'تعذر تسجيل الغياب'); }
    finally { setSaving(false); }
  };

  return <DetailScreen title="الغياب" subtitle="متصل بحساب المدرسة" action={<Pressable accessibilityLabel="إضافة غياب" onPress={() => setFormOpen((value) => !value)} style={styles.add}><Text style={styles.addText}>{formOpen ? '×' : '＋'}</Text></Pressable>}>
    <View style={styles.summary}><Text style={styles.summaryIcon}>⊘</Text><View style={styles.summaryText}><Text style={styles.summaryTitle}>إبلاغ المشرف قبل الرحلة</Text><Text style={styles.summaryBody}>لن تتوقف الحافلة عند المنزل في الأيام المحددة</Text></View></View>
    {success ? <View style={styles.success}><Text style={styles.successText}>{success}</Text></View> : null}
    {formOpen ? <View style={styles.form}>
      <Text style={styles.formTitle}>تسجيل غياب جديد</Text>
      <Text style={styles.label}>الابن</Text><View style={styles.choices}>{children.data?.map((child) => <Choice key={child.id} label={child.name} active={selectedChildId === child.id} onPress={() => setChildId(child.id)} />)}</View>
      <Text style={styles.label}>التاريخ</Text><TextInput value={date} onChangeText={setDate} placeholder="YYYY-MM-DD" keyboardType="numbers-and-punctuation" style={styles.input} textAlign="right" />
      <Text style={styles.label}>الرحلات</Text><View style={styles.choices}>{(Object.keys(scopeLabels) as AbsenceScope[]).map((value) => <Choice key={value} label={scopeLabels[value]} active={scope === value} onPress={() => setScope(value)} />)}</View>
      <Text style={styles.label}>ملاحظة اختيارية</Text><TextInput value={notes} onChangeText={setNotes} placeholder="اكتب ملاحظة للمشرف" multiline maxLength={500} style={[styles.input, styles.notes]} textAlign="right" />
      {formError ? <Text style={styles.error}>{formError}</Text> : null}
      <Pressable disabled={saving} onPress={() => void submit()} style={[styles.button, saving && styles.disabled]}>{saving ? <ActivityIndicator color="#FFF" /> : <Text style={styles.buttonText}>تأكيد تسجيل الغياب</Text>}</Pressable>
    </View> : null}
    {absences.loading || absences.error ? <ResourceState loading={absences.loading} error={absences.error} onRetry={() => void absences.reload()} /> : null}
    {!absences.loading && !absences.error && !absences.data?.length ? <ResourceState loading={false} error={null} onRetry={() => void absences.reload()} empty={{ icon: '✓', title: 'لا توجد غيابات', body: 'لم يتم تسجيل أي أيام غياب حتى الآن.' }} /> : null}
    {absences.data?.map((item) => <View key={item.id} style={styles.card}><View style={styles.top}><Text style={[styles.status, isUpcoming(item.date) && styles.scheduled]}>{isUpcoming(item.date) ? 'مجدول' : 'منتهي'}</Text><View><Text style={styles.child}>{item.child}</Text><Text style={styles.date}>{formatDate(item.date)}</Text></View></View><View style={styles.rule} /><Text style={styles.scope}>{scopeLabels[item.scope]}</Text>{item.notes ? <Text style={styles.cardNotes}>{item.notes}</Text> : null}</View>)}
    {!formOpen ? <Pressable onPress={() => setFormOpen(true)} style={styles.button}><Text style={styles.buttonText}>تسجيل غياب جديد</Text></Pressable> : null}
  </DetailScreen>;
}

function Choice({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) { return <Pressable onPress={onPress} style={[styles.choice, active && styles.choiceActive]}><Text style={[styles.choiceText, active && styles.choiceTextActive]}>{label}</Text></Pressable>; }
function defaultDate() { const value = new Date(); value.setDate(value.getDate() + 1); return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`; }
function isUpcoming(date: string) { return new Date(`${date}T23:59:59`).getTime() >= Date.now(); }
function formatDate(date: string) { return new Intl.DateTimeFormat('ar-OM', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${date}T12:00:00`)); }

const styles = StyleSheet.create({
  add: { width: 38, height: 38, borderRadius: 13, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }, addText: { color: '#FFF', fontSize: 22 }, summary: { flexDirection: 'row-reverse', alignItems: 'center', backgroundColor: '#FFF4E1', borderRadius: 18, padding: 14 }, summaryIcon: { width: 42, height: 42, lineHeight: 42, textAlign: 'center', borderRadius: 14, backgroundColor: '#FFE5B3', color: '#A56A00', fontSize: 20, overflow: 'hidden' }, summaryText: { flex: 1, alignItems: 'flex-end', marginRight: 11 }, summaryTitle: { color: colors.text, fontSize: 14, fontWeight: '800' }, summaryBody: { color: colors.muted, fontSize: 11, marginTop: 4, textAlign: 'right' },
  form: { backgroundColor: colors.surface, borderRadius: 22, padding: 17, borderWidth: 1, borderColor: colors.border, gap: 10 }, formTitle: { color: colors.text, fontSize: 18, fontWeight: '900', textAlign: 'right' }, label: { color: colors.text, fontSize: 13, fontWeight: '800', textAlign: 'right', marginTop: 3 }, choices: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8 }, choice: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.background, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 13 }, choiceActive: { borderColor: colors.primary, backgroundColor: colors.primarySoft }, choiceText: { color: colors.muted, fontSize: 13, fontWeight: '700' }, choiceTextActive: { color: colors.primaryDark }, input: { minHeight: 48, backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border, borderRadius: 14, paddingHorizontal: 13, color: colors.text, fontSize: 15, writingDirection: 'rtl' }, notes: { minHeight: 82, paddingTop: 12, textAlignVertical: 'top' }, error: { color: colors.danger, fontSize: 13, textAlign: 'right' }, success: { backgroundColor: colors.primarySoft, borderRadius: 15, padding: 12 }, successText: { color: colors.primaryDark, fontSize: 13, fontWeight: '800', textAlign: 'right' },
  card: { backgroundColor: colors.surface, borderRadius: 19, padding: 16, borderWidth: 1, borderColor: colors.border }, top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, child: { color: colors.text, fontSize: 16, fontWeight: '800', textAlign: 'right' }, date: { color: colors.muted, fontSize: 12, marginTop: 4, textAlign: 'right' }, status: { color: colors.muted, backgroundColor: '#EEF1F0', paddingHorizontal: 9, paddingVertical: 5, borderRadius: 12, fontSize: 11, fontWeight: '800' }, scheduled: { color: colors.primary, backgroundColor: colors.primarySoft }, rule: { height: 1, backgroundColor: colors.border, marginVertical: 12 }, scope: { color: colors.text, fontSize: 13, fontWeight: '700', textAlign: 'right' }, cardNotes: { color: colors.muted, fontSize: 12, textAlign: 'right', marginTop: 6 }, button: { minHeight: 52, backgroundColor: colors.primary, borderRadius: 17, padding: 14, alignItems: 'center', justifyContent: 'center' }, disabled: { opacity: 0.6 }, buttonText: { color: '#FFF', fontSize: 15, fontWeight: '900' },
});
