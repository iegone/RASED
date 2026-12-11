"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

type StructureType = "standalone_school" | "organization" | "transport_provider" | "custom";
const options: { value: StructureType; icon: string; title: string; body: string }[] = [
  { value: "standalone_school", icon: "د", title: "مدرسة مستقلة", body: "مدرسة واحدة تدير النقل والمستخدمين مباشرة" },
  { value: "organization", icon: "م", title: "مؤسسة", body: "مؤسسة يمكن أن تحتوي فروعًا ومدارس متعددة" },
  { value: "transport_provider", icon: "ن", title: "شركة نقل", body: "جهة نقل تخدم مدرسة أو أكثر" },
  { value: "custom", icon: "+", title: "هيكل مخصص", body: "ابدأ بوحدة رئيسية وابنِ الهيكل لاحقًا" },
];

export function OnboardingClient({ tenantName, supportMode = false }: { tenantName: string; supportMode?: boolean }) {
  const router = useRouter();
  const [type, setType] = useState<StructureType>("standalone_school");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError("");
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/admin/onboarding", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ structureType: type, rootName: form.get("rootName"), rootCode: form.get("rootCode"), address: type === "standalone_school" ? form.get("address") : undefined, phone: form.get("phone") || undefined, startTime: form.get("startTime") || undefined, endTime: form.get("endTime") || undefined }) }).catch(() => null);
    if (!response?.ok) { const payload = response ? await response.json().catch(() => ({})) as { message?: string } : {}; setError(payload.message ?? "تعذر حفظ الإعداد"); setSaving(false); return; }
    router.replace("/dashboard"); router.refresh();
  }
  async function exitSupport() { const response = await fetch("/api/session/support-exit", { method: "POST" }); const payload = await response.json() as { destination: string }; router.replace(payload.destination); router.refresh(); }
  return <>{supportMode ? <div className="support-banner"><span>أنت داخل إعداد العميل بوضع الدعم المؤقت.</span><button onClick={exitSupport}>العودة إلى لوحة السوبر أدمن</button></div> : null}<main className={`onboarding-page${supportMode ? " with-support-banner" : ""}`}><section className="onboarding-card"><div className="login-brand"><span className="brand-mark" /><div><h1>RASED</h1><p>إعداد {tenantName}</p></div></div><h2>كيف تعمل جهتك؟</h2><p className="onboarding-lead">اختر نقطة البداية المناسبة. يمكنك إضافة فروع ومدارس وتوسيع الهيكل لاحقًا.</p><div className="structure-grid">{options.map(option => <button type="button" key={option.value} onClick={() => setType(option.value)} className={`structure-option${type === option.value ? " selected" : ""}`}><span>{option.icon}</span><strong>{option.title}</strong><small>{option.body}</small></button>)}</div><form onSubmit={submit}>{error ? <p className="form-error">{error}</p> : null}<div className="field"><label>{type === "standalone_school" ? "اسم المدرسة" : "اسم الوحدة الرئيسية"}</label><input name="rootName" required minLength={2} defaultValue={tenantName} /></div><div className="field"><label>الرمز التقني</label><input name="rootCode" dir="ltr" required placeholder="main-unit" /></div>{type === "standalone_school" ? <><div className="field"><label>العنوان</label><input name="address" required /></div><div className="field"><label>رقم الهاتف</label><input name="phone" dir="ltr" type="tel" /></div><div className="field-grid"><div className="field"><label>بداية الدوام</label><input name="startTime" type="time" /></div><div className="field"><label>نهاية الدوام</label><input name="endTime" type="time" /></div></div></> : null}<button className="primary-button wide-button" disabled={saving}>{saving ? "جاري تجهيز الحساب..." : "حفظ وفتح لوحة الإدارة"}</button></form></section></main></>;
}
