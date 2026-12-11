"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";

type Mode = "students" | "fleet" | "trips";
type School = { id: string; unitId: string; name: string };
type User = { id: string; name: string; phone: string; role: string; active: boolean; roles: { role: string }[] };
type Student = { id: string; name: string; grade: string; classroom?: string | null; active: boolean; schoolId: string; schoolName: string; parentName: string; parentPhone: string; vehicleId?: string | null; vehicleNumber?: string | null };
type Assignment = { supervisorId: string; supervisorName: string; direction: "go" | "return" };
type Vehicle = { id: string; schoolId: string; schoolName: string; number: string; plate: string; driverName?: string | null; driverPhone?: string | null; active: boolean; studentCount: number; supervisors: Assignment[] };
type Trip = { id: string; schoolName: string; vehicleId: string; vehicleNumber: string; plate: string; supervisorName?: string | null; direction: "go" | "return"; status: string; scheduledAt?: string | null; startedAt?: string | null; endedAt?: string | null; studentCount: number };
type Dialog = { kind: "student"; item?: Student } | { kind: "vehicle"; item?: Vehicle } | { kind: "assign"; item: Vehicle } | { kind: "trip" } | null;

const directionLabel = { go: "ذهاب", return: "عودة" };
const tripStatus: Record<string, string> = { scheduled: "مجدولة", active: "جارية", completed: "مكتملة", cancelled: "ملغاة" };

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { ...init, headers: init?.body ? { "Content-Type": "application/json", ...init.headers } : init?.headers });
  if (response.status === 204) return undefined as T;
  const payload = await response.json().catch(() => ({})) as { data?: T; message?: string };
  if (!response.ok) throw new Error(payload.message ?? "تعذر تنفيذ الطلب");
  return payload.data as T;
}

export function OperationsView({ mode, schools, users }: { mode: Mode; schools: School[]; users: User[] }) {
  const [students, setStudents] = useState<Student[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [dialog, setDialog] = useState<Dialog>(null);
  const supervisors = useMemo(() => users.filter(user => user.active && (user.role === "supervisor" || user.roles.some(role => role.role === "supervisor"))), [users]);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const [studentData, vehicleData, tripData] = await Promise.all([request<Student[]>("/api/admin/students"), request<Vehicle[]>("/api/admin/vehicles"), request<Trip[]>("/api/admin/trips")]);
      setStudents(studentData); setVehicles(vehicleData); setTrips(tripData);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "تعذر تحميل البيانات التشغيلية"); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { const timer = window.setTimeout(() => void load(), 0); return () => window.clearTimeout(timer); }, [load]);

  async function archive(url: string, message: string) {
    if (!window.confirm(message)) return;
    try { await request<void>(url, { method: "DELETE" }); await load(); } catch (cause) { setError(cause instanceof Error ? cause.message : "تعذر تنفيذ العملية"); }
  }
  const saved = async () => { setDialog(null); await load(); };

  if (loading) return <div className="loading-page">جاري تحميل البيانات التشغيلية...</div>;
  return <>
    {error ? <div className="error-banner">{error}<button className="secondary-button" onClick={load}>إعادة المحاولة</button></div> : null}
    {mode === "students" ? <Students students={students} onAdd={() => setDialog({ kind: "student" })} onEdit={item => setDialog({ kind: "student", item })} onArchive={item => void archive(`/api/admin/students/${item.id}`, `تعطيل ملف الطالب «${item.name}»؟`)} /> : null}
    {mode === "fleet" ? <Fleet vehicles={vehicles} onAdd={() => setDialog({ kind: "vehicle" })} onEdit={item => setDialog({ kind: "vehicle", item })} onAssign={item => setDialog({ kind: "assign", item })} onArchive={item => void archive(`/api/admin/vehicles/${item.id}`, `تعطيل الحافلة «${item.number}»؟`)} /> : null}
    {mode === "trips" ? <Trips trips={trips} onAdd={() => setDialog({ kind: "trip" })} onCancel={item => void archive(`/api/admin/trips/${item.id}`, `إلغاء رحلة الحافلة «${item.vehicleNumber}»؟`)} /> : null}
    {dialog?.kind === "student" ? <StudentDialog item={dialog.item} schools={schools} vehicles={vehicles} onClose={() => setDialog(null)} onSaved={saved} /> : null}
    {dialog?.kind === "vehicle" ? <VehicleDialog item={dialog.item} schools={schools} onClose={() => setDialog(null)} onSaved={saved} /> : null}
    {dialog?.kind === "assign" ? <AssignDialog vehicle={dialog.item} supervisors={supervisors} onClose={() => setDialog(null)} onSaved={saved} /> : null}
    {dialog?.kind === "trip" ? <TripDialog vehicles={vehicles} onClose={() => setDialog(null)} onSaved={saved} /> : null}
  </>;
}

function Students({ students, onAdd, onEdit, onArchive }: { students: Student[]; onAdd: () => void; onEdit: (item: Student) => void; onArchive: (item: Student) => void }) {
  return <><Header title="الطلاب وأولياء الأمور" description="إضافة الطالب وربطه بولي الأمر والمدرسة والحافلة." action="+ إضافة طالب" onAction={onAdd} /><article className="panel table-wrap">{students.length ? <table className="data-table"><thead><tr><th>الطالب</th><th>المدرسة</th><th>الصف</th><th>ولي الأمر</th><th>الحافلة</th><th>الحالة</th><th>الإجراءات</th></tr></thead><tbody>{students.map(student => <tr key={student.id}><td><strong>{student.name}</strong></td><td>{student.schoolName}</td><td>{student.grade}{student.classroom ? ` / ${student.classroom}` : ""}</td><td><strong>{student.parentName}</strong><small className="cell-note" dir="ltr">{student.parentPhone}</small></td><td>{student.vehicleNumber ?? "غير معيّنة"}</td><td><Badge active={student.active} /></td><td><div className="row-actions"><button className="icon-button" onClick={() => onEdit(student)}>تعديل</button>{student.active ? <button className="danger-button" onClick={() => onArchive(student)}>تعطيل</button> : null}</div></td></tr>)}</tbody></table> : <Empty text="لا يوجد طلاب بعد" />}</article></>;
}
function Fleet({ vehicles, onAdd, onEdit, onAssign, onArchive }: { vehicles: Vehicle[]; onAdd: () => void; onEdit: (item: Vehicle) => void; onAssign: (item: Vehicle) => void; onArchive: (item: Vehicle) => void }) {
  return <><Header title="الأسطول والتعيينات" description="إدارة الحافلات والسائقين وتعيين المشرف لكل اتجاه." action="+ إضافة حافلة" onAction={onAdd} /><section className="fleet-grid">{vehicles.length ? vehicles.map(vehicle => <article className="fleet-card" key={vehicle.id}><div className="fleet-card-head"><span className="bus-symbol">ن</span><div><h3>حافلة {vehicle.number}</h3><p>{vehicle.schoolName} • {vehicle.plate}</p></div><Badge active={vehicle.active} /></div><div className="fleet-details"><span>السائق: {vehicle.driverName ?? "غير محدد"}</span><span>الطلاب: {vehicle.studentCount}</span></div><div className="assignment-list">{vehicle.supervisors.length ? vehicle.supervisors.map(item => <span key={`${item.supervisorId}-${item.direction}`}>{directionLabel[item.direction]}: {item.supervisorName}</span>) : <span>لم يتم تعيين مشرف</span>}</div><div className="row-actions fleet-actions"><button className="icon-button" onClick={() => onEdit(vehicle)}>تعديل</button><button className="secondary-button" onClick={() => onAssign(vehicle)}>تعيين مشرف</button>{vehicle.active ? <button className="danger-button" onClick={() => onArchive(vehicle)}>تعطيل</button> : null}</div></article>) : <Empty text="لا توجد حافلات بعد" />}</section></>;
}
function Trips({ trips, onAdd, onCancel }: { trips: Trip[]; onAdd: () => void; onCancel: (item: Trip) => void }) {
  return <><Header title="جدولة الرحلات" description="أنشئ رحلة بعد تعيين الحافلة والمشرف والطلاب؛ ستظهر مباشرة في تطبيق المشرف." action="+ جدولة رحلة" onAction={onAdd} /><article className="panel table-wrap">{trips.length ? <table className="data-table"><thead><tr><th>الحافلة</th><th>المدرسة</th><th>المشرف</th><th>الاتجاه</th><th>الموعد</th><th>الطلاب</th><th>الحالة</th><th>الإجراءات</th></tr></thead><tbody>{trips.map(trip => <tr key={trip.id}><td><strong>{trip.vehicleNumber}</strong><small className="cell-note">{trip.plate}</small></td><td>{trip.schoolName}</td><td>{trip.supervisorName ?? "—"}</td><td>{directionLabel[trip.direction]}</td><td>{trip.scheduledAt ? new Date(trip.scheduledAt).toLocaleString("ar-OM") : "—"}</td><td>{trip.studentCount}</td><td><span className={`trip-state ${trip.status}`}>{tripStatus[trip.status] ?? trip.status}</span></td><td>{["scheduled","active"].includes(trip.status) ? <button className="danger-button" onClick={() => onCancel(trip)}>إلغاء</button> : "—"}</td></tr>)}</tbody></table> : <Empty text="لا توجد رحلات مجدولة بعد" />}</article></>;
}

function StudentDialog({ item, schools, vehicles, onClose, onSaved }: { item?: Student; schools: School[]; vehicles: Vehicle[]; onClose: () => void; onSaved: () => Promise<void> }) {
  const [schoolId, setSchoolId] = useState(item?.schoolId ?? schools[0]?.id ?? ""); const [saving, setSaving] = useState(false); const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); setSaving(true); setError(""); const form = new FormData(event.currentTarget); const body = item ? { name: form.get("name"), grade: form.get("grade"), classroom: form.get("classroom"), vehicleId: form.get("vehicleId") || null, active: form.get("active") === "true" } : { schoolId, name: form.get("name"), grade: form.get("grade"), classroom: form.get("classroom"), parentName: form.get("parentName"), parentPhone: form.get("parentPhone"), parentPassword: form.get("parentPassword") || undefined, vehicleId: form.get("vehicleId") || undefined }; try { await request(`/api/admin/students${item ? `/${item.id}` : ""}`, { method: item ? "PATCH" : "POST", body: JSON.stringify(body) }); await onSaved(); } catch (cause) { setError(cause instanceof Error ? cause.message : "تعذر حفظ الطالب"); setSaving(false); } }
  return <Dialog title={item ? "تعديل الطالب" : "إضافة طالب وولي أمر"} onClose={onClose}><form onSubmit={submit}>{error ? <p className="form-error">{error}</p> : null}<Field label="اسم الطالب"><input name="name" required minLength={2} defaultValue={item?.name} /></Field><div className="field-grid"><Field label="الصف"><input name="grade" required defaultValue={item?.grade} /></Field><Field label="الفصل"><input name="classroom" defaultValue={item?.classroom ?? ""} /></Field></div>{!item ? <><Field label="المدرسة"><select name="schoolId" value={schoolId} onChange={event => setSchoolId(event.target.value)} required>{schools.map(school => <option key={school.id} value={school.id}>{school.name}</option>)}</select></Field><div className="field-grid"><Field label="اسم ولي الأمر"><input name="parentName" required minLength={2} /></Field><Field label="هاتف ولي الأمر"><input name="parentPhone" required dir="ltr" placeholder="+9689XXXXXXX" /></Field></div><Field label="كلمة مرور مؤقتة (مطلوبة للحساب الجديد)"><input name="parentPassword" type="password" minLength={12} autoComplete="new-password" /></Field></> : <Field label="الحالة"><select name="active" defaultValue={String(item.active)}><option value="true">نشط</option><option value="false">موقوف</option></select></Field>}<Field label="الحافلة"><select name="vehicleId" defaultValue={item?.vehicleId ?? ""}><option value="">بدون حافلة</option>{vehicles.filter(vehicle => vehicle.active && vehicle.schoolId === schoolId).map(vehicle => <option key={vehicle.id} value={vehicle.id}>{vehicle.number} — {vehicle.plate}</option>)}</select></Field><Actions saving={saving} onClose={onClose} /></form></Dialog>;
}
function VehicleDialog({ item, schools, onClose, onSaved }: { item?: Vehicle; schools: School[]; onClose: () => void; onSaved: () => Promise<void> }) {
  const [saving, setSaving] = useState(false); const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); setSaving(true); setError(""); const form = new FormData(event.currentTarget); const body = { ...(!item ? { schoolId: form.get("schoolId") } : {}), number: form.get("number"), plate: form.get("plate"), driverName: form.get("driverName") || undefined, driverPhone: form.get("driverPhone") || undefined, ...(item ? { active: form.get("active") === "true" } : {}) }; try { await request(`/api/admin/vehicles${item ? `/${item.id}` : ""}`, { method: item ? "PATCH" : "POST", body: JSON.stringify(body) }); await onSaved(); } catch (cause) { setError(cause instanceof Error ? cause.message : "تعذر حفظ الحافلة"); setSaving(false); } }
  return <Dialog title={item ? "تعديل الحافلة" : "إضافة حافلة"} onClose={onClose}><form onSubmit={submit}>{error ? <p className="form-error">{error}</p> : null}{!item ? <Field label="المدرسة"><select name="schoolId" required defaultValue=""><option value="" disabled>اختر المدرسة</option>{schools.map(school => <option key={school.id} value={school.id}>{school.name}</option>)}</select></Field> : null}<div className="field-grid"><Field label="رقم الحافلة"><input name="number" required defaultValue={item?.number} /></Field><Field label="رقم اللوحة"><input name="plate" required defaultValue={item?.plate} /></Field></div><Field label="اسم السائق"><input name="driverName" defaultValue={item?.driverName ?? ""} /></Field><Field label="هاتف السائق"><input name="driverPhone" dir="ltr" defaultValue={item?.driverPhone ?? ""} /></Field>{item ? <Field label="الحالة"><select name="active" defaultValue={String(item.active)}><option value="true">نشطة</option><option value="false">موقوفة</option></select></Field> : null}<Actions saving={saving} onClose={onClose} /></form></Dialog>;
}
function AssignDialog({ vehicle, supervisors, onClose, onSaved }: { vehicle: Vehicle; supervisors: User[]; onClose: () => void; onSaved: () => Promise<void> }) {
  const [saving, setSaving] = useState(false); const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); setSaving(true); setError(""); const form = new FormData(event.currentTarget); try { await request(`/api/admin/vehicles/${vehicle.id}/supervisors`, { method: "POST", body: JSON.stringify({ supervisorId: form.get("supervisorId"), direction: form.get("direction") }) }); await onSaved(); } catch (cause) { setError(cause instanceof Error ? cause.message : "تعذر حفظ التعيين"); setSaving(false); } }
  return <Dialog title={`تعيين مشرف للحافلة ${vehicle.number}`} onClose={onClose}><form onSubmit={submit}>{error ? <p className="form-error">{error}</p> : null}{supervisors.length ? <><Field label="المشرف"><select name="supervisorId" required defaultValue=""><option value="" disabled>اختر المشرف</option>{supervisors.map(user => <option key={user.id} value={user.id}>{user.name} — {user.phone}</option>)}</select></Field><Field label="الاتجاه"><select name="direction"><option value="go">ذهاب</option><option value="return">عودة</option></select></Field></> : <p className="form-hint">لا يوجد مشرفون نشطون. أنشئ حسابًا بدور «مشرف» من قسم المستخدمين أولًا.</p>}<Actions saving={saving} onClose={onClose} disabled={!supervisors.length} /></form></Dialog>;
}
function TripDialog({ vehicles, onClose, onSaved }: { vehicles: Vehicle[]; onClose: () => void; onSaved: () => Promise<void> }) {
  const usable = vehicles.filter(vehicle => vehicle.active && vehicle.supervisors.length); const [vehicleId, setVehicleId] = useState(usable[0]?.id ?? ""); const [direction, setDirection] = useState<"go" | "return">("go"); const [saving, setSaving] = useState(false); const [error, setError] = useState(""); const vehicle = usable.find(item => item.id === vehicleId); const assignments = vehicle?.supervisors.filter(item => item.direction === direction) ?? [];
  async function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); setSaving(true); setError(""); const form = new FormData(event.currentTarget); const scheduled = new Date(String(form.get("scheduledAt"))).toISOString(); try { await request("/api/admin/trips", { method: "POST", body: JSON.stringify({ vehicleId, direction, supervisorId: form.get("supervisorId"), scheduledAt: scheduled }) }); await onSaved(); } catch (cause) { setError(cause instanceof Error ? cause.message : "تعذر جدولة الرحلة"); setSaving(false); } }
  return <Dialog title="جدولة رحلة" onClose={onClose}><form onSubmit={submit}>{error ? <p className="form-error">{error}</p> : null}{usable.length ? <><Field label="الحافلة"><select value={vehicleId} onChange={event => setVehicleId(event.target.value)}>{usable.map(item => <option key={item.id} value={item.id}>{item.number} — {item.schoolName}</option>)}</select></Field><Field label="الاتجاه"><select value={direction} onChange={event => setDirection(event.target.value as "go" | "return")}><option value="go">ذهاب</option><option value="return">عودة</option></select></Field><Field label="المشرف المعيّن"><select name="supervisorId" required key={`${vehicleId}-${direction}`} defaultValue=""><option value="" disabled>اختر المشرف</option>{assignments.map(item => <option key={item.supervisorId} value={item.supervisorId}>{item.supervisorName}</option>)}</select></Field><Field label="موعد الرحلة"><input name="scheduledAt" type="datetime-local" required /></Field></> : <p className="form-hint">يجب إضافة حافلة وتعيين مشرف لها قبل جدولة الرحلة.</p>}<Actions saving={saving} onClose={onClose} disabled={!usable.length || !assignments.length} /></form></Dialog>;
}
function Header({ title, description, action, onAction }: { title: string; description: string; action: string; onAction: () => void }) { return <section className="welcome"><div><h2>{title}</h2><p>{description}</p></div><button className="primary-button" onClick={onAction}>{action}</button></section>; }
function Badge({ active }: { active: boolean }) { return <span className={`status-badge${active ? "" : " status-muted"}`}>{active ? "نشط" : "موقوف"}</span>; }
function Empty({ text }: { text: string }) { return <div className="empty-state"><div><span>◇</span><p>{text}</p></div></div>; }
function Field({ label, children }: { label: string; children: React.ReactNode }) { return <div className="field"><label>{label}</label>{children}</div>; }
function Actions({ saving, disabled, onClose }: { saving: boolean; disabled?: boolean; onClose: () => void }) { return <div className="modal-actions"><button type="button" className="secondary-button" onClick={onClose}>إلغاء</button><button className="primary-button" disabled={saving || disabled}>{saving ? "جاري الحفظ..." : "حفظ"}</button></div>; }
function Dialog({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) { return <div className="modal-backdrop" role="presentation" onMouseDown={event => { if (event.currentTarget === event.target) onClose(); }}><section className="modal" role="dialog" aria-modal="true" aria-label={title}><header className="modal-header"><h3>{title}</h3><button className="close-button" onClick={onClose} aria-label="إغلاق">×</button></header><div className="modal-body">{children}</div></section></div>; }
