import { createHash, randomBytes } from 'node:crypto';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import jwt from '@fastify/jwt';
import rateLimit from '@fastify/rate-limit';
import bcrypt from 'bcryptjs';
import Fastify, { type FastifyReply, type FastifyRequest } from 'fastify';
import type { AppConfig } from './config.js';
import type { Database } from './db.js';
import type { AuthUser } from './types.js';

const phoneSchema = { type: 'string', minLength: 8, maxLength: 24 } as const;
const idParamSchema = { type: 'object', required: ['id'], properties: { id: { type: 'string', format: 'uuid' } } } as const;

export function buildApp(config: AppConfig, db: Database) {
  const app = Fastify({ logger: { redact: ['req.headers.authorization', 'body.password', 'body.refreshToken'] }, trustProxy: true, bodyLimit: 1_000_000 });
  app.register(helmet);
  app.register(cors, { origin: config.corsOrigins.length ? config.corsOrigins : false });
  app.register(rateLimit, { max: 120, timeWindow: '1 minute' });
  app.register(jwt, { secret: config.jwtSecret });
  app.decorate('authenticate', async function authenticate(request: FastifyRequest) { await request.jwtVerify(); });

  app.get('/health', async () => { await db.query('SELECT 1'); return { status: 'ok', service: 'omanbus-api', version: '1.0.0', time: new Date().toISOString() }; });

  app.post<{ Body: { phone: string; password: string } }>('/api/v1/auth/login', {
    config: { rateLimit: { max: 8, timeWindow: '1 minute' } },
    schema: { body: { type: 'object', additionalProperties: false, required: ['phone', 'password'], properties: { phone: phoneSchema, password: { type: 'string', minLength: 8, maxLength: 128 } } } },
  }, async (request, reply) => {
    const result = await db.query<{ id: string; school_id: string; role: AuthUser['role']; name: string; phone: string; password_hash: string; active: boolean }>('SELECT id,school_id,role,name,phone,password_hash,active FROM users WHERE phone=$1', [normalizePhone(request.body.phone)]);
    const user = result.rows[0];
    if (!user || !user.active || !(await bcrypt.compare(request.body.password, user.password_hash))) return reply.code(401).send({ code: 'INVALID_CREDENTIALS', message: 'رقم الهاتف أو كلمة المرور غير صحيحة' });
    const refreshToken = randomBytes(48).toString('base64url');
    const session = await db.query<{ id: string }>(`INSERT INTO sessions(user_id,refresh_token_hash,expires_at) VALUES($1,$2,now()+interval '30 days') RETURNING id`, [user.id, hashToken(refreshToken)]);
    const accessToken = app.jwt.sign({ sub: user.id, role: user.role, schoolId: user.school_id, sessionId: session.rows[0]!.id }, { expiresIn: '15m' });
    return { accessToken, refreshToken, expiresIn: 900, user: { id: user.id, name: user.name, phone: user.phone, role: user.role } };
  });

  app.post<{ Body: { refreshToken: string } }>('/api/v1/auth/refresh', {
    config: { rateLimit: { max: 20, timeWindow: '1 minute' } }, schema: { body: { type: 'object', additionalProperties: false, required: ['refreshToken'], properties: { refreshToken: { type: 'string', minLength: 32, maxLength: 256 } } } },
  }, async (request, reply) => {
    const result = await db.query<{ id: string; user_id: string; school_id: string; role: AuthUser['role'] }>(`SELECT s.id,s.user_id,u.school_id,u.role FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.refresh_token_hash=$1 AND s.revoked_at IS NULL AND s.expires_at>now() AND u.active=true`, [hashToken(request.body.refreshToken)]);
    const session = result.rows[0]; if (!session) return reply.code(401).send({ code: 'INVALID_REFRESH_TOKEN', message: 'انتهت الجلسة، سجل الدخول مجددًا' });
    const nextRefresh = randomBytes(48).toString('base64url');
    await db.query(`UPDATE sessions SET refresh_token_hash=$1,expires_at=now()+interval '30 days' WHERE id=$2`, [hashToken(nextRefresh), session.id]);
    const accessToken = app.jwt.sign({ sub: session.user_id, role: session.role, schoolId: session.school_id, sessionId: session.id }, { expiresIn: '15m' });
    return { accessToken, refreshToken: nextRefresh, expiresIn: 900 };
  });

  app.post('/api/v1/auth/logout', { preHandler: app.authenticate }, async (request, reply) => { await db.query('UPDATE sessions SET revoked_at=now() WHERE id=$1 AND user_id=$2', [request.user.sessionId, request.user.sub]); return reply.code(204).send(); });
  app.get('/api/v1/me', { preHandler: app.authenticate }, async (request) => { const result = await db.query(`SELECT id,name,phone,role,locale,school_id AS "schoolId" FROM users WHERE id=$1`, [request.user.sub]); return { data: result.rows[0] }; });

  app.get('/api/v1/parent/dashboard', { preHandler: parentOnly(app.authenticate) }, async (request) => {
    const [children, trip, alerts] = await Promise.all([
      childRows(db, request.user.sub),
      db.query(`SELECT t.id,t.direction,t.status,t.started_at AS "startedAt",t.latitude,t.longitude,t.updated_at AS "updatedAt",v.number AS "busNumber",v.plate,v.driver_name AS driver,u.name AS supervisor FROM trips t JOIN vehicles v ON v.id=t.vehicle_id LEFT JOIN users u ON u.id=t.supervisor_id JOIN children c ON c.vehicle_id=v.id WHERE c.parent_id=$1 AND t.status='active' ORDER BY t.started_at DESC LIMIT 1`, [request.user.sub]),
      db.query(`SELECT id,type,title,body,read_at AS "readAt",created_at AS "createdAt" FROM alerts WHERE user_id=$1 ORDER BY created_at DESC LIMIT 5`, [request.user.sub]),
    ]);
    return { data: { children: children.rows, activeTrip: trip.rows[0] ?? null, alerts: alerts.rows } };
  });
  app.get('/api/v1/parent/children', { preHandler: parentOnly(app.authenticate) }, async (request) => ({ data: (await childRows(db, request.user.sub)).rows }));
  app.get('/api/v1/parent/school', { preHandler: parentOnly(app.authenticate) }, async (request) => ({ data: (await db.query(`SELECT id,name,address,phone,latitude,longitude,start_time AS "startTime",end_time AS "endTime" FROM schools WHERE id=$1`, [request.user.schoolId])).rows[0] }));
  app.get('/api/v1/parent/trips', { preHandler: parentOnly(app.authenticate) }, async (request) => ({ data: (await db.query(`
    SELECT t.id,t.direction,t.status,t.scheduled_at AS "scheduledAt",t.started_at AS "startedAt",t.ended_at AS "endedAt",
      v.number AS "busNumber",v.plate,
      COALESCE(jsonb_agg(DISTINCT jsonb_build_object('id',c.id,'name',c.name,'status',COALESCE(tc.status,c.status))), '[]'::jsonb) AS children
    FROM trips t
    JOIN vehicles v ON v.id=t.vehicle_id
    JOIN children c ON c.vehicle_id=v.id AND c.parent_id=$1
    LEFT JOIN trip_children tc ON tc.trip_id=t.id AND tc.child_id=c.id
    GROUP BY t.id,v.id
    ORDER BY COALESCE(t.started_at,t.scheduled_at) DESC LIMIT 100`, [request.user.sub])).rows }));
  app.get('/api/v1/parent/bus', { preHandler: parentOnly(app.authenticate) }, async (request) => {
    const vehicle = await db.query(`
      SELECT DISTINCT v.id,v.number,v.plate,v.driver_name AS "driverName",v.driver_phone AS "driverPhone"
      FROM vehicles v JOIN children c ON c.vehicle_id=v.id
      WHERE c.parent_id=$1 AND v.active=true ORDER BY v.number LIMIT 1`, [request.user.sub]);
    if (!vehicle.rows[0]) return { data: null };
    const vehicleId = (vehicle.rows[0] as { id: string }).id;
    const [assignments, activeTrip] = await Promise.all([
      db.query(`SELECT sv.direction,u.id AS "supervisorId",u.name AS "supervisorName",u.phone AS "supervisorPhone" FROM supervisor_vehicles sv JOIN users u ON u.id=sv.supervisor_id WHERE sv.vehicle_id=$1 ORDER BY sv.direction`, [vehicleId]),
      db.query(`SELECT id,direction,status,started_at AS "startedAt",latitude,longitude,updated_at AS "updatedAt" FROM trips WHERE vehicle_id=$1 AND status='active' ORDER BY started_at DESC LIMIT 1`, [vehicleId]),
    ]);
    return { data: { ...vehicle.rows[0], assignments: assignments.rows, activeTrip: activeTrip.rows[0] ?? null } };
  });
  app.get('/api/v1/parent/alerts', { preHandler: parentOnly(app.authenticate) }, async (request) => ({ data: (await db.query(`SELECT id,type,title,body,read_at AS "readAt",created_at AS "createdAt" FROM alerts WHERE user_id=$1 ORDER BY created_at DESC LIMIT 100`, [request.user.sub])).rows }));

  app.get('/api/v1/parent/absences', { preHandler: parentOnly(app.authenticate) }, async (request) => ({ data: (await db.query(`SELECT a.id,a.child_id AS "childId",c.name AS child,a.absence_date AS date,a.scope,a.notes,a.created_at AS "createdAt" FROM absences a JOIN children c ON c.id=a.child_id WHERE c.parent_id=$1 ORDER BY a.absence_date DESC`, [request.user.sub])).rows }));
  app.post<{ Body: { childId: string; date: string; scope: 'go' | 'return' | 'both'; notes?: string } }>('/api/v1/parent/absences', { preHandler: parentOnly(app.authenticate), schema: { body: { type: 'object', additionalProperties: false, required: ['childId','date','scope'], properties: { childId: { type: 'string', format: 'uuid' }, date: { type: 'string', format: 'date' }, scope: { enum: ['go','return','both'] }, notes: { type: 'string', maxLength: 500 } } } } }, async (request, reply) => {
    if (!(await ownsChild(db, request.user.sub, request.body.childId))) return reply.code(404).send({ code: 'CHILD_NOT_FOUND' });
    const result = await db.query(`INSERT INTO absences(child_id,absence_date,scope,notes,created_by) VALUES($1,$2,$3,$4,$5) RETURNING id,child_id AS "childId",absence_date AS date,scope,notes`, [request.body.childId,request.body.date,request.body.scope,request.body.notes ?? null,request.user.sub]); return reply.code(201).send({ data: result.rows[0] });
  });
  app.delete<{ Params: { id: string } }>('/api/v1/parent/absences/:id', { preHandler: parentOnly(app.authenticate), schema: { params: idParamSchema } }, async (request, reply) => { const result = await db.query(`DELETE FROM absences a USING children c WHERE a.id=$1 AND a.child_id=c.id AND c.parent_id=$2 RETURNING a.id`, [request.params.id,request.user.sub]); return result.rowCount ? reply.code(204).send() : reply.code(404).send({ code: 'ABSENCE_NOT_FOUND' }); });

  app.get('/api/v1/parent/permissions', { preHandler: parentOnly(app.authenticate) }, async (request) => ({ data: (await db.query(`SELECT p.id,p.child_id AS "childId",c.name AS child,p.permission_type AS type,p.permission_at AS "permissionAt",p.notes,p.status,p.created_at AS "createdAt" FROM permissions p JOIN children c ON c.id=p.child_id WHERE c.parent_id=$1 ORDER BY p.permission_at DESC`, [request.user.sub])).rows }));
  app.post<{ Body: { childId: string; type: string; permissionAt: string; notes?: string } }>('/api/v1/parent/permissions', { preHandler: parentOnly(app.authenticate), schema: { body: { type: 'object', additionalProperties: false, required: ['childId','type','permissionAt'], properties: { childId: { type: 'string', format: 'uuid' }, type: { type: 'string', minLength: 2, maxLength: 80 }, permissionAt: { type: 'string', format: 'date-time' }, notes: { type: 'string', maxLength: 500 } } } } }, async (request, reply) => { if (!(await ownsChild(db,request.user.sub,request.body.childId))) return reply.code(404).send({ code: 'CHILD_NOT_FOUND' }); const result=await db.query(`INSERT INTO permissions(child_id,permission_type,permission_at,notes,created_by) VALUES($1,$2,$3,$4,$5) RETURNING id,child_id AS "childId",permission_type AS type,permission_at AS "permissionAt",notes,status`,[request.body.childId,request.body.type,request.body.permissionAt,request.body.notes??null,request.user.sub]); return reply.code(201).send({data:result.rows[0]}); });

  app.get('/api/v1/supervisor/dashboard', { preHandler: supervisorOnly(app.authenticate) }, async (request) => {
    const vehicles = await db.query(`SELECT v.id,v.number,v.plate,sv.direction FROM supervisor_vehicles sv JOIN vehicles v ON v.id=sv.vehicle_id WHERE sv.supervisor_id=$1 AND v.active=true ORDER BY v.number,sv.direction`, [request.user.sub]);
    const vehicleIds = [...new Set((vehicles.rows as { id: string }[]).map((vehicle) => vehicle.id))];
    if (!vehicleIds.length) return { data: { vehicles: [], trip: null, children: [] } };
    const trip = await db.query(`SELECT t.id,t.vehicle_id AS "vehicleId",v.number AS "busNumber",v.plate,t.direction,t.status,t.scheduled_at AS "scheduledAt",t.started_at AS "startedAt",t.latitude,t.longitude,t.updated_at AS "updatedAt" FROM trips t JOIN vehicles v ON v.id=t.vehicle_id WHERE t.supervisor_id=$1 AND t.vehicle_id=ANY($2::uuid[]) AND t.status IN ('active','scheduled') ORDER BY CASE WHEN t.status='active' THEN 0 ELSE 1 END,COALESCE(t.started_at,t.scheduled_at) LIMIT 1`, [request.user.sub, vehicleIds]);
    const activeTrip = trip.rows[0] as { id: string; vehicleId: string; direction: 'go' | 'return' } | undefined;
    const children = activeTrip ? await db.query(`SELECT c.id,c.name,c.grade,c.classroom,c.emoji,c.status AS "currentStatus",COALESCE(tc.status,'waiting') AS "tripStatus",tc.boarded_at AS "boardedAt",tc.dropped_at AS "droppedAt",EXISTS(SELECT 1 FROM absences a WHERE a.child_id=c.id AND a.absence_date=CURRENT_DATE AND (a.scope=$3 OR a.scope='both')) AS absent,COALESCE((SELECT jsonb_agg(jsonb_build_object('id',p.id,'type',p.permission_type,'permissionAt',p.permission_at,'notes',p.notes,'status',p.status) ORDER BY p.permission_at) FROM permissions p WHERE p.child_id=c.id AND p.permission_at::date=CURRENT_DATE AND p.status IN ('pending','approved')),'[]'::jsonb) AS permissions FROM children c LEFT JOIN trip_children tc ON tc.trip_id=$1 AND tc.child_id=c.id WHERE c.vehicle_id=$2 ORDER BY c.name`, [activeTrip.id, activeTrip.vehicleId, activeTrip.direction]) : { rows: [] };
    return { data: { vehicles: vehicles.rows, trip: activeTrip ? trip.rows[0] : null, children: children.rows } };
  });

  app.post<{ Body: { vehicleId: string; direction: 'go' | 'return' } }>('/api/v1/supervisor/trips', { preHandler: supervisorOnly(app.authenticate), schema: { body: { type: 'object', additionalProperties: false, required: ['vehicleId','direction'], properties: { vehicleId: { type: 'string', format: 'uuid' }, direction: { enum: ['go','return'] } } } } }, async (request, reply) => {
    if (!(await supervisesVehicle(db, request.user.sub, request.body.vehicleId, request.body.direction))) return reply.code(404).send({ code: 'VEHICLE_NOT_ASSIGNED', message: 'الحافلة غير مرتبطة بحساب المشرف' });
    const existing = await db.query(`SELECT id FROM trips WHERE vehicle_id=$1 AND status='active' LIMIT 1`, [request.body.vehicleId]);
    if (existing.rowCount) return reply.code(409).send({ code: 'ACTIVE_TRIP_EXISTS', message: 'توجد رحلة نشطة بالفعل' });
    const result = await db.query(`INSERT INTO trips(school_id,vehicle_id,supervisor_id,direction,status,scheduled_at,started_at) SELECT school_id,id,$1,$3,'active',now(),now() FROM vehicles WHERE id=$2 RETURNING id,vehicle_id AS "vehicleId",direction,status,started_at AS "startedAt"`, [request.user.sub, request.body.vehicleId, request.body.direction]);
    await db.query(`INSERT INTO trip_children(trip_id,child_id,status) SELECT $1,id,CASE WHEN EXISTS(SELECT 1 FROM absences a WHERE a.child_id=children.id AND a.absence_date=CURRENT_DATE AND (a.scope=$3 OR a.scope='both')) THEN 'absent' ELSE 'waiting' END FROM children WHERE vehicle_id=$2 ON CONFLICT DO NOTHING`, [(result.rows[0] as { id: string }).id, request.body.vehicleId, request.body.direction]);
    return reply.code(201).send({ data: result.rows[0] });
  });

  app.post<{ Params: { id: string } }>('/api/v1/supervisor/trips/:id/finish', { preHandler: supervisorOnly(app.authenticate), schema: { params: idParamSchema } }, async (request, reply) => {
    const result = await db.query(`UPDATE trips SET status='completed',ended_at=now(),updated_at=now() WHERE id=$1 AND supervisor_id=$2 AND status='active' RETURNING id,status,ended_at AS "endedAt"`, [request.params.id, request.user.sub]);
    return result.rowCount ? { data: result.rows[0] } : reply.code(404).send({ code: 'ACTIVE_TRIP_NOT_FOUND', message: 'الرحلة النشطة غير موجودة' });
  });

  app.post<{ Params: { id: string }; Body: { latitude: number; longitude: number } }>('/api/v1/supervisor/trips/:id/location', { preHandler: supervisorOnly(app.authenticate), schema: { params: idParamSchema, body: { type: 'object', additionalProperties: false, required: ['latitude','longitude'], properties: { latitude: { type: 'number', minimum: -90, maximum: 90 }, longitude: { type: 'number', minimum: -180, maximum: 180 } } } } }, async (request, reply) => {
    const result = await db.query(`UPDATE trips SET latitude=$1,longitude=$2,updated_at=now() WHERE id=$3 AND supervisor_id=$4 AND status='active' RETURNING id,latitude,longitude,updated_at AS "updatedAt"`, [request.body.latitude, request.body.longitude, request.params.id, request.user.sub]);
    return result.rowCount ? { data: result.rows[0] } : reply.code(404).send({ code: 'ACTIVE_TRIP_NOT_FOUND', message: 'الرحلة النشطة غير موجودة' });
  });

  app.post<{ Params: { id: string; childId: string }; Body: { status: 'boarded' | 'dropped' | 'absent' } }>('/api/v1/supervisor/trips/:id/children/:childId/status', { preHandler: supervisorOnly(app.authenticate), schema: { params: { type: 'object', required: ['id','childId'], properties: { id: { type: 'string', format: 'uuid' }, childId: { type: 'string', format: 'uuid' } } }, body: { type: 'object', additionalProperties: false, required: ['status'], properties: { status: { enum: ['boarded','dropped','absent'] } } } } }, async (request, reply) => {
    const trip = await db.query<{ direction: 'go' | 'return' }>(`SELECT direction FROM trips WHERE id=$1 AND supervisor_id=$2 AND status='active'`, [request.params.id, request.user.sub]);
    if (!trip.rows[0]) return reply.code(404).send({ code: 'ACTIVE_TRIP_NOT_FOUND', message: 'الرحلة النشطة غير موجودة' });
    const child = await db.query<{ parent_id: string; name: string }>(`SELECT c.parent_id,c.name FROM children c JOIN trips t ON t.vehicle_id=c.vehicle_id WHERE t.id=$1 AND c.id=$2`, [request.params.id, request.params.childId]);
    if (!child.rows[0]) return reply.code(404).send({ code: 'CHILD_NOT_ON_TRIP', message: 'الطالب غير موجود في هذه الرحلة' });
    const status = request.body.status;
    await db.query(`INSERT INTO trip_children(trip_id,child_id,status,boarded_at,dropped_at) VALUES($1,$2,$3,CASE WHEN $3='boarded' THEN now() END,CASE WHEN $3='dropped' THEN now() END) ON CONFLICT(trip_id,child_id) DO UPDATE SET status=EXCLUDED.status,boarded_at=CASE WHEN EXCLUDED.status='boarded' THEN now() ELSE trip_children.boarded_at END,dropped_at=CASE WHEN EXCLUDED.status='dropped' THEN now() ELSE trip_children.dropped_at END`, [request.params.id, request.params.childId, status]);
    const childStatus = status === 'boarded' ? 'on_bus' : status === 'dropped' ? (trip.rows[0].direction === 'go' ? 'at_school' : 'home') : 'home';
    await db.query(`UPDATE children SET status=$1 WHERE id=$2`, [childStatus, request.params.childId]);
    const title = status === 'boarded' ? `${child.rows[0].name} ركب الحافلة` : status === 'dropped' ? `${child.rows[0].name} وصل بأمان` : `تم تسجيل غياب ${child.rows[0].name}`;
    const body = status === 'boarded' ? 'تم تسجيل صعود الطالب إلى الحافلة.' : status === 'dropped' ? 'تم تسجيل نزول الطالب من الحافلة.' : 'لن تتوقف الحافلة عند نقطة الاستلام.';
    await db.query(`INSERT INTO alerts(user_id,child_id,type,title,body) VALUES($1,$2,$3,$4,$5)`, [child.rows[0].parent_id, request.params.childId, status, title, body]);
    return { data: { childId: request.params.childId, status, childStatus } };
  });

  app.get('/api/v1/chat/conversations', { preHandler: app.authenticate }, async (request) => ({ data: (await db.query(`SELECT c.id,c.subject,MAX(m.created_at) AS "lastMessageAt",(array_agg(m.body ORDER BY m.created_at DESC))[1] AS "lastMessage" FROM conversations c JOIN conversation_members cm ON cm.conversation_id=c.id LEFT JOIN messages m ON m.conversation_id=c.id WHERE cm.user_id=$1 GROUP BY c.id ORDER BY "lastMessageAt" DESC NULLS LAST`, [request.user.sub])).rows }));
  app.get<{ Params: { id: string } }>('/api/v1/chat/conversations/:id/messages', { preHandler: app.authenticate, schema: { params: idParamSchema } }, async (request, reply) => { if (!(await isMember(db,request.user.sub,request.params.id))) return reply.code(404).send({code:'CONVERSATION_NOT_FOUND'}); return {data:(await db.query(`SELECT m.id,m.body,m.sender_id AS "senderId",u.name AS sender,m.created_at AS "createdAt" FROM messages m JOIN users u ON u.id=m.sender_id WHERE m.conversation_id=$1 ORDER BY m.created_at ASC LIMIT 200`,[request.params.id])).rows}; });
  app.post<{ Params: { id: string }; Body: { body: string } }>('/api/v1/chat/conversations/:id/messages', { preHandler: app.authenticate, schema: { params: idParamSchema, body: { type:'object',additionalProperties:false,required:['body'],properties:{body:{type:'string',minLength:1,maxLength:2000}} } } }, async (request, reply) => { if (!(await isMember(db,request.user.sub,request.params.id))) return reply.code(404).send({code:'CONVERSATION_NOT_FOUND'}); const result=await db.query(`INSERT INTO messages(conversation_id,sender_id,body) VALUES($1,$2,$3) RETURNING id,body,sender_id AS "senderId",created_at AS "createdAt"`,[request.params.id,request.user.sub,request.body.body.trim()]); return reply.code(201).send({data:result.rows[0]}); });

  app.setErrorHandler((error, request, reply) => {
    request.log.error(error);
    const failure = error as { validation?: unknown; code?: string; statusCode?: number };
    if (failure.validation) return reply.code(400).send({ code: 'VALIDATION_ERROR', message: 'بيانات الطلب غير صحيحة', details: failure.validation });
    if (failure.code === '23505') return reply.code(409).send({ code: 'DUPLICATE_RECORD', message: 'السجل موجود بالفعل' });
    const status = failure.statusCode && failure.statusCode < 500 ? failure.statusCode : 500;
    return reply.code(status).send({ code: 'INTERNAL_ERROR', message: 'حدث خطأ غير متوقع' });
  });
  app.addHook('onClose', async () => { await db.end(); });
  return app;
}

function normalizePhone(phone: string) { return phone.replace(/[\s()-]/g, ''); }
function hashToken(token: string) { return createHash('sha256').update(token).digest('hex'); }
function parentOnly(authenticate: (request: FastifyRequest) => Promise<void>) { return async (request: FastifyRequest, reply: FastifyReply) => { await authenticate(request); if (request.user.role !== 'parent') return reply.code(403).send({ code: 'PARENT_ONLY' }); }; }
function supervisorOnly(authenticate: (request: FastifyRequest) => Promise<void>) { return async (request: FastifyRequest, reply: FastifyReply) => { await authenticate(request); if (request.user.role !== 'supervisor') return reply.code(403).send({ code: 'SUPERVISOR_ONLY', message: 'هذه الخدمة متاحة للمشرف فقط' }); }; }
function childRows(db: Database, parentId: string) { return db.query(`SELECT c.id,c.name,c.grade,c.classroom,c.emoji,c.status,c.home_latitude AS "homeLatitude",c.home_longitude AS "homeLongitude",v.id AS "vehicleId",v.number AS bus,v.plate FROM children c LEFT JOIN vehicles v ON v.id=c.vehicle_id WHERE c.parent_id=$1 ORDER BY c.created_at`, [parentId]); }
async function ownsChild(db: Database,parentId:string,childId:string){return Boolean((await db.query('SELECT 1 FROM children WHERE id=$1 AND parent_id=$2',[childId,parentId])).rowCount);}
async function supervisesVehicle(db: Database,supervisorId:string,vehicleId:string,direction:'go'|'return'){return Boolean((await db.query('SELECT 1 FROM supervisor_vehicles WHERE supervisor_id=$1 AND vehicle_id=$2 AND direction=$3',[supervisorId,vehicleId,direction])).rowCount);}
async function isMember(db: Database,userId:string,conversationId:string){return Boolean((await db.query('SELECT 1 FROM conversation_members WHERE conversation_id=$1 AND user_id=$2',[conversationId,userId])).rowCount);}
