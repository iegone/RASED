import bcrypt from 'bcryptjs';
import type { AppConfig } from './config.js';
import type { Database } from './db.js';

export async function seed(db: Database, config: AppConfig) {
  const existing = await db.query('SELECT id FROM users WHERE phone = $1', [config.seedParentPhone]);
  if (existing.rowCount) return;
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const tenant = await client.query<{ id: string }>(`INSERT INTO tenants(code,name) VALUES('rased-pilot','RASED Pilot') ON CONFLICT(code) DO UPDATE SET name=EXCLUDED.name RETURNING id`);
    const tenantId = tenant.rows[0]!.id;
    const unit = await client.query<{ id: string }>(`INSERT INTO organization_units(tenant_id,type,code,name) VALUES($1,'school','pilot-school','مدرسة النور الخاصة') ON CONFLICT(tenant_id,code) DO UPDATE SET name=EXCLUDED.name RETURNING id`, [tenantId]);
    const unitId = unit.rows[0]!.id;
    const school = await client.query<{ id: string }>(`INSERT INTO schools(tenant_id,unit_id,name,address,phone,latitude,longitude,start_time,end_time) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`, [tenantId,unitId,'مدرسة النور الخاصة','بوشر، محافظة مسقط','+96824000000',23.588,58.389,'07:30','13:30']);
    const schoolId = school.rows[0]!.id;
    const hash = await bcrypt.hash(config.seedParentPassword, 12);
    const parent = await client.query<{ id: string }>(`INSERT INTO users(tenant_id,school_id,role,name,phone,password_hash) VALUES($1,$2,'parent',$3,$4,$5) RETURNING id`, [tenantId,schoolId,'محمد أحمد',config.seedParentPhone,hash]);
    const supervisorHash = await bcrypt.hash(crypto.randomUUID(), 12);
    const supervisor = await client.query<{ id: string }>(`INSERT INTO users(tenant_id,school_id,role,name,phone,password_hash) VALUES($1,$2,'supervisor',$3,$4,$5) RETURNING id`, [tenantId,schoolId,'أ. سارة علي','+96892141091',supervisorHash]);
    const parentId = parent.rows[0]!.id; const supervisorId = supervisor.rows[0]!.id;
    await client.query(`INSERT INTO user_role_scopes(tenant_id,user_id,role_key,unit_id) VALUES($1,$2,'parent',$4),($1,$3,'supervisor',$4)`, [tenantId,parentId,supervisorId,unitId]);
    const vehicle = await client.query<{ id: string }>(`INSERT INTO vehicles(tenant_id,school_id,number,plate,driver_name,driver_phone) VALUES($1,$2,$3,$4,$5,$6) RETURNING id`, [tenantId,schoolId,'باص 14','م س ٣٨٢١','أحمد منصور','+96890000001']);
    const vehicleId = vehicle.rows[0]!.id;
    await client.query(`INSERT INTO supervisor_vehicles(tenant_id,supervisor_id,vehicle_id,direction) VALUES($1,$2,$3,'go'),($1,$2,$3,'return')`, [tenantId,supervisorId,vehicleId]);
    const child1 = await client.query<{ id: string }>(`INSERT INTO children(tenant_id,school_id,parent_id,name,grade,classroom,emoji,vehicle_id,status,home_latitude,home_longitude) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id`, [tenantId,schoolId,parentId,'يوسف أحمد','الصف الخامس','5/أ','👦🏻',vehicleId,'on_bus',23.575,58.401]);
    const child2 = await client.query<{ id: string }>(`INSERT INTO children(tenant_id,school_id,parent_id,name,grade,classroom,emoji,vehicle_id,status) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`, [tenantId,schoolId,parentId,'ليان أحمد','الصف الثاني','2/ب','👧🏻',vehicleId,'at_school']);
    const trip = await client.query<{ id: string }>(`INSERT INTO trips(tenant_id,school_id,vehicle_id,supervisor_id,direction,status,scheduled_at,started_at,latitude,longitude) VALUES($1,$2,$3,$4,'go','active',now(),now()-interval '20 minutes',$5,$6) RETURNING id`, [tenantId,schoolId,vehicleId,supervisorId,23.58,58.395]);
    await client.query(`INSERT INTO trip_children(tenant_id,trip_id,child_id,status,boarded_at) VALUES($1,$2,$3,'boarded',now()-interval '15 minutes'),($1,$2,$4,'dropped',now()-interval '30 minutes')`, [tenantId,trip.rows[0]!.id,child1.rows[0]!.id,child2.rows[0]!.id]);
    await client.query(`INSERT INTO alerts(tenant_id,user_id,child_id,type,title,body) VALUES($1,$2,$3,'boarded',$4,$5),($1,$2,$3,'nearby',$6,$7),($1,$2,$8,'arrived',$9,$10)`, [tenantId,parentId,child1.rows[0]!.id,'يوسف ركب الباص','تم تسجيل صعود يوسف بنجاح من محطة المنزل.','الباص اقترب','الباص على بعد محطتين. برجاء الاستعداد.',child2.rows[0]!.id,'ليان وصلت المدرسة','تم تسجيل وصول ليان إلى المدرسة بأمان.']);
    const conversation = await client.query<{ id: string }>(`INSERT INTO conversations(tenant_id,school_id,subject) VALUES($1,$2,$3) RETURNING id`, [tenantId,schoolId,'متابعة رحلة يوسف']);
    await client.query(`INSERT INTO conversation_members(tenant_id,conversation_id,user_id) VALUES($1,$2,$3),($1,$2,$4)`, [tenantId,conversation.rows[0]!.id,parentId,supervisorId]);
    await client.query(`INSERT INTO messages(tenant_id,conversation_id,sender_id,body) VALUES($1,$2,$3,$4),($1,$2,$5,$6)`, [tenantId,conversation.rows[0]!.id,supervisorId,'صباح الخير، الباص في طريقه إليكم',parentId,'صباح النور، يوسف جاهز عند نقطة الاستلام']);
    await client.query('COMMIT');
  } catch (error) { await client.query('ROLLBACK'); throw error; }
  finally { client.release(); }
}
