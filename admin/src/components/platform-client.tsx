"use client";

import { FormEvent, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useCreate, useDelete, useTable, useUpdate, type HttpError } from "@refinedev/core";

type Tenant = { id: string; code: string; name: string; status: string; onboardingStatus: string; structureType: string | null; schoolCount: number; userCount: number; createdAt: string };

export function PlatformClient() {
  const router = useRouter();
  const { result, tableQuery } = useTable<Tenant, HttpError>({ resource: "platform/tenants", pagination: { mode: "off" } });
  const createMutation = useCreate<Tenant, HttpError>();
  const updateMutation = useUpdate<Tenant, HttpError>();
  const deleteMutation = useDelete<Tenant, HttpError>();
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Tenant | null>(null);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const tenants = result.data;
  const loading = tableQuery.isLoading;
  const visibleTenants = useMemo(() => tenants.filter(tenant => {
    const query = search.trim().toLocaleLowerCase("ar");
    const matchesSearch = !query || `${tenant.name} ${tenant.code}`.toLocaleLowerCase("ar").includes(query);
    return matchesSearch && (status === "all" || tenant.status === status);
  }), [search, status, tenants]);
  const pageSize = 8;
  const pageCount = Math.max(1, Math.ceil(visibleTenants.length / pageSize));
  const pageTenants = visibleTenants.slice((Math.min(page, pageCount) - 1) * pageSize, Math.min(page, pageCount) * pageSize);

  async function createTenant(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError("");
    const form = new FormData(event.currentTarget);
    try {
      await createMutation.mutateAsync({ resource: "platform/tenants", values: { name: form.get("name"), code: form.get("code"), adminName: form.get("adminName"), adminPhone: form.get("adminPhone"), adminPassword: form.get("adminPassword"), timezone: "Asia/Muscat", locale: "ar" } });
      setOpen(false); await tableQuery.refetch();
    } catch (cause) { setError(errorMessage(cause, "تعذر إنشاء العميل")); }
    finally { setSaving(false); }
  }

  async function updateTenant(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;
    setSaving(true); setError("");
    const form = new FormData(event.currentTarget);
    try {
      await updateMutation.mutateAsync({ resource: "platform/tenants", id: editing.id, values: { name: form.get("name"), status: form.get("status") } });
      setEditing(null); await tableQuery.refetch();
    } catch (cause) { setError(errorMessage(cause, "تعذر تحديث العميل")); }
    finally { setSaving(false); }
  }

  async function removeTenant(tenant: Tenant) {
    if (!window.confirm(`حذف العميل «${tenant.name}»؟ سيتم إيقاف جميع حساباته وجلساته مع الاحتفاظ بالسجل للأمان.`)) return;
    setError("");
    try { await deleteMutation.mutateAsync({ resource: "platform/tenants", id: tenant.id }); await tableQuery.refetch(); }
    catch (cause) { setError(errorMessage(cause, "تعذر حذف العميل")); }
  }

  async function enterTenant(tenant: Tenant) {
    setError("");
    const response = await fetch(`/api/platform/tenants/${tenant.id}/enter`, { method: "POST" }).catch(() => null);
    if (!response?.ok) { const payload = response ? await response.json().catch(() => ({})) as { message?: string } : {}; setError(payload.message ?? "تعذر فتح لوحة العميل"); return; }
    const payload = await response.json() as { destination: string };
    router.push(payload.destination); router.refresh();
  }

  async function logout() { await fetch("/api/session/logout", { method: "POST" }); router.replace("/login"); router.refresh(); }
  const completed = tenants.filter(item => item.onboardingStatus === "completed").length;

  return <div className="app-shell platform-shell"><aside className="sidebar"><div className="sidebar-brand"><span className="brand-mark" /><div><strong>RASED</strong><small>إدارة المنصة</small></div></div><nav aria-label="إدارة المنصة"><button className="nav-button active"><span className="nav-icon">○</span>العملاء</button></nav><div className="sidebar-footer"><button className="nav-button" onClick={logout}><span className="nav-icon">↪</span>خروج</button></div></aside><div className="main-area"><header className="topbar"><div className="platform-title"><h1>إدارة العملاء</h1><p>متابعة حسابات الجهات وإعدادها وتشغيلها</p></div><button className="secondary-button" onClick={logout}>تسجيل الخروج</button></header><main className="content platform-content">
    <section className="welcome"><div><h2>عملاء RASED</h2><p>أنشئ حساب العميل ومسؤوله الأول، ثم يحدد العميل نوع الجهة وهيكلها عند أول دخول.</p></div><button className="primary-button" onClick={() => setOpen(true)}>+ إضافة عميل</button></section>
    <section className="stats-grid platform-stats"><article className="stat-card"><div className="stat-top"><span>إجمالي العملاء</span></div><div className="stat-value">{tenants.length}</div></article><article className="stat-card"><div className="stat-top"><span>اكتمل الإعداد</span></div><div className="stat-value">{completed}</div></article><article className="stat-card"><div className="stat-top"><span>بانتظار الإعداد</span></div><div className="stat-value">{tenants.length - completed}</div></article></section>
    {error || tableQuery.error ? <div className="error-banner">{error || tableQuery.error?.message}<button className="secondary-button" onClick={() => { setError(""); void tableQuery.refetch(); }}>إعادة المحاولة</button></div> : null}
    <section className="platform-filters"><label><span>بحث</span><input value={search} onChange={event => { setSearch(event.target.value); setPage(1); }} placeholder="اسم العميل أو الرمز" /></label><label><span>الحالة</span><select value={status} onChange={event => { setStatus(event.target.value); setPage(1); }}><option value="all">كل الحالات</option><option value="active">نشط</option><option value="suspended">موقوف</option></select></label><strong>{visibleTenants.length} عميل</strong></section>
    {loading ? <div className="loading-page">جاري تحميل العملاء...</div> : <article className="panel table-wrap">{visibleTenants.length ? <><table className="data-table"><thead><tr><th>العميل</th><th>الرمز</th><th>الإعداد</th><th>نوع الهيكل</th><th>المدارس</th><th>المستخدمون</th><th>الحالة</th><th>التحكم</th></tr></thead><tbody>{pageTenants.map(tenant => <tr key={tenant.id}><td><strong>{tenant.name}</strong></td><td dir="ltr">{tenant.code}</td><td><span className={`status-badge ${tenant.onboardingStatus !== "completed" ? "status-muted" : ""}`}>{tenant.onboardingStatus === "completed" ? "مكتمل" : "بانتظار العميل"}</span></td><td>{structureLabel(tenant.structureType)}</td><td>{tenant.schoolCount}</td><td>{tenant.userCount}</td><td><span className={`status-badge ${tenant.status !== "active" ? "status-muted" : ""}`}>{tenant.status === "active" ? "نشط" : "موقوف"}</span></td><td><div className="row-actions"><button className="primary-button compact-button" disabled={tenant.status !== "active"} onClick={() => void enterTenant(tenant)}>فتح اللوحة</button><button className="icon-button" onClick={() => setEditing(tenant)}>تعديل</button><button className="danger-button" onClick={() => void removeTenant(tenant)}>حذف</button></div></td></tr>)}</tbody></table>{pageCount > 1 ? <div className="pagination"><button disabled={page <= 1} onClick={() => setPage(value => Math.max(1, value - 1))}>السابق</button><span>صفحة {Math.min(page, pageCount)} من {pageCount}</span><button disabled={page >= pageCount} onClick={() => setPage(value => Math.min(pageCount, value + 1))}>التالي</button></div> : null}</> : <div className="empty-state"><div><span>□</span><p>{tenants.length ? "لا توجد نتائج مطابقة" : "لا يوجد عملاء بعد"}</p></div></div>}</article>}
  </main></div>{open ? <div className="modal-backdrop" role="presentation"><section className="modal" role="dialog" aria-modal="true" aria-label="إضافة عميل"><header className="modal-header"><h3>إضافة عميل جديد</h3><button className="close-button" onClick={() => setOpen(false)}>×</button></header><div className="modal-body"><form onSubmit={createTenant}>{error ? <p className="form-error">{error}</p> : null}<div className="field"><label>اسم العميل</label><input name="name" required minLength={2} /></div><div className="field"><label>الرمز التقني</label><input name="code" dir="ltr" required placeholder="alsoud" /></div><div className="field"><label>اسم المسؤول الأول</label><input name="adminName" required minLength={2} /></div><div className="field"><label>هاتف المسؤول</label><input name="adminPhone" dir="ltr" type="tel" required placeholder="+9689XXXXXXX" /></div><div className="field"><label>كلمة مرور مؤقتة</label><input name="adminPassword" type="password" required minLength={12} autoComplete="new-password" /></div><p className="form-hint">بعد أول دخول سيختار المسؤول هل العميل مدرسة مستقلة أو مؤسسة أو شركة نقل أو هيكلًا مخصصًا.</p><div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setOpen(false)}>إلغاء</button><button className="primary-button" disabled={saving}>{saving ? "جاري الإنشاء..." : "إنشاء العميل"}</button></div></form></div></section></div> : null}{editing ? <div className="modal-backdrop" role="presentation"><section className="modal" role="dialog" aria-modal="true" aria-label="تعديل العميل"><header className="modal-header"><h3>تعديل العميل</h3><button className="close-button" onClick={() => setEditing(null)}>×</button></header><div className="modal-body"><form onSubmit={updateTenant}>{error ? <p className="form-error">{error}</p> : null}<div className="field"><label>اسم العميل</label><input name="name" required minLength={2} defaultValue={editing.name} /></div><div className="field"><label>الحالة</label><select name="status" defaultValue={editing.status}><option value="active">نشط</option><option value="suspended">موقوف</option></select></div><p className="form-hint">إيقاف العميل يمنع تسجيل الدخول وينهي جلساته الحالية، ويمكن إعادة تفعيله لاحقًا.</p><div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setEditing(null)}>إلغاء</button><button className="primary-button" disabled={saving}>{saving ? "جاري الحفظ..." : "حفظ التعديلات"}</button></div></form></div></section></div> : null}</div>;
}

function structureLabel(value: string | null) { return value === "standalone_school" ? "مدرسة مستقلة" : value === "organization" ? "مؤسسة" : value === "transport_provider" ? "شركة نقل" : value === "custom" ? "مخصص" : "لم يحدد"; }
function errorMessage(cause: unknown, fallback: string) { return typeof cause === "object" && cause !== null && "message" in cause && typeof cause.message === "string" ? cause.message : fallback; }
