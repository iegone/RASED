import bcrypt from 'bcryptjs';
import type { AppConfig } from './config.js';
import type { Database } from './db.js';

export async function seed(db: Database, config: AppConfig) {
  const existing = await db.query('SELECT id FROM users WHERE phone = $1', [config.seedParentPhone]);
  if (existing.rowCount) return;
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const school = await client.query<{ id: string }>(`INSERT INTO schools(name,address,phone,latitude,longitude,start_time,end_time) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id`, ['مدرسة النور الخاصة','بوشر، محافظة مسقط','+96824000000',23.588,58.389,'07:30','13:30']);
    const schoolId = school.rows[0]!.id;
    const hash = await bcrypt.hash(config.seedParentPassword, 12);
    const parent = await client.query<{ id: string }>(`INSERT INTO users(school_id,role,name,phone,password_hash) VALUES($1,'parent',$2,$3,$4) RETURNING id`, [schoolId,'محمد أحمد',config.seedParentPhone,hash]);
    const supervisorHash = await bcrypt.hash(crypto.randomUUID(), 12);
    const supervisor = await client.query<{ id: string }>(`INSERT INTO users(school_id,role,name,phone,password_hash) VALUES($1,'supervisor',$2,$3,$4) RETURNING id`, [schoolId,'أ. سارة علي','+96892141091',supervisorHash]);
    const parentId = parent.rows[0]!.id; const supervisorId = supervisor.rows[0]!.id;
    const vehicle = await client.query<{ id: string }>(`INSERT INTO vehicles(school_id,number,plate,driver_name,driver_phone) VALUES($1,$2,$3,$4,$5) RETURNING id`, [schoolId,'باص 14','م س ٣٨٢١','أحمد منصور','+96890000001']);
    const vehicleId = vehicle.rows[0]!.id;
    await client.query(`INSERT INTO supervisor_vehicles(supervisor_id,vehicle_id,direction) VALUES($1,$2,'go'),($1,$2,'return')`, [supervisorId,vehicleId]);
    const child1 = await client.query<{ id: string }>(`INSERT INTO children(school_id,parent_id,name,grade,classroom,emoji,vehicle_id,status,home_latitude,home_longitude) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`, [schoolId,parentId,'يوسف أحمد','الصف الخامس','5/أ','👦🏻',vehicleId,'on_bus',23.575,58.401]);
    const child2 = await client.query<{ id: string }>(`INSERT INTO children(school_id,parent_id,name,grade,classroom,emoji,vehicle_id,status) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`, [schoolId,parentId,'ليان أحمد','الصف الثاني','2/ب','👧🏻',vehicleId,'at_school']);
    const trip = await client.query<{ id: string }>(`INSERT INTO trips(school_id,vehicle_id,supervisor_id,direction,status,scheduled_at,started_at,latitude,longitude) VALUES($1,$2,$3,'go','active',now(),now()-interval '20 minutes',$4,$5) RETURNING id`, [schoolId,vehicleId,supervisorId,23.58,58.395]);
    await client.query(`INSERT INTO trip_children(trip_id,child_id,status,boarded_at) VALUES($1,$2,'boarded',now()-interval '15 minutes'),($1,$3,'dropped',now()-interval '30 minutes')`, [trip.rows[0]!.id,child1.rows[0]!.id,child2.rows[0]!.id]);
    await client.query(`INSERT INTO alerts(user_id,child_id,type,title,body) VALUES($1,$2,'boarded',$3,$4),($1,$2,'nearby',$5,$6),($1,$7,'arrived',$8,$9)`, [parentId,child1.rows[0]!.id,'يوسف ركب الباص','تم تسجيل صعود يوسف بنجاح من محطة المنزل.','الباص اقترب','الباص على بعد محطتين. برجاء الاستعداد.',child2.rows[0]!.id,'ليان وصلت المدرسة','تم تسجيل وصول ليان إلى المدرسة بأمان.']);
    const conversation = await client.query<{ id: string }>(`INSERT INTO conversations(school_id,subject) VALUES($1,$2) RETURNING id`, [schoolId,'متابعة رحلة يوسف']);
    await client.query(`INSERT INTO conversation_members(conversation_id,user_id) VALUES($1,$2),($1,$3)`, [conversation.rows[0]!.id,parentId,supervisorId]);
    await client.query(`INSERT INTO messages(conversation_id,sender_id,body) VALUES($1,$2,$3),($1,$4,$5)`, [conversation.rows[0]!.id,supervisorId,'صباح الخير، الباص في طريقه إليكم',parentId,'صباح النور، يوسف جاهز عند نقطة الاستلام']);
    await client.query('COMMIT');
  } catch (error) { await client.query('ROLLBACK'); throw error; }
  finally { client.release(); }
}
