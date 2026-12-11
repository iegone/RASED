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
const codeSchema = { type: 'string', pattern: "^[A-Za-z0-9'’ -]{2,63}$" } as const;
const unitTypes = ['organization','branch','school','campus','transport_center'] as const;
type UnitType = typeof unitTypes[number];
const adminRoleKeys = ['tenant_admin','organization_admin','branch_admin','school_admin','dispatcher','supervisor','driver','parent','support_agent'] as const;
type AdminRoleKey = typeof adminRoleKeys[number];

export function buildApp(config: AppConfig, db: Database) {
  const app = Fastify({ logger: { redact: ['req.headers.authorization', 'body.password', 'body.refreshToken'] }, trustProxy: true, bodyLimit: 1_000_000 });
  app.register(helmet);
  app.register(cors, { origin: config.corsOrigins.length ? config.corsOrigins : false });
  app.register(rateLimit, { max: 120, timeWindow: '1 minute' });
  app.register(jwt, { secret: config.jwtSecret });
  app.decorate('authenticate', async function authenticate(request: FastifyRequest) {
    await request.jwtVerify();
    const tokenUser = request.user as AuthUser & { tenantId?: string };
    if (tokenUser.tenantId) return;
    const legacyUser = await db.query<{ tenant_id: string; school_id: string | null }>('SELECT tenant_id,school_id FROM users WHERE id=$1 AND active=true', [tokenUser.sub]);
    if (!legacyUser.rows[0]) throw Object.assign(new Error('Invalid legacy session'), { statusCode: 401 });
    tokenUser.tenantId = legacyUser.rows[0].tenant_id;
    tokenUser.schoolId = legacyUser.rows[0].school_id;
  });

  app.get('/health', async () => { await db.query('SELECT 1'); return { status: 'ok', service: 'rased-api', version: '1.0.0', time: new Date().toISOString() }; });

  app.post<{ Body: { phone: string; password: string } }>('/api/v1/auth/login', {
    config: { rateLimit: { max: 8, timeWindow: '1 minute' } },
    schema: { body: { type: 'object', additionalProperties: false, required: ['phone', 'password'], properties: { phone: phoneSchema, password: { type: 'string', minLength: 8, maxLength: 128 } } } },
  }, async (request, reply) => {
    const result = await db.query<{ id: string; tenant_id: string; school_id: string | null; role: AuthUser['role']; name: string; phone: string; password_hash: string; active: boolean; isPlatformAdmin: boolean }>(`SELECT u.id,u.tenant_id,u.school_id,u.role,u.name,u.phone,u.password_hash,u.active,EXISTS(SELECT 1 FROM platform_admins pa WHERE pa.user_id=u.id) AS "isPlatformAdmin" FROM users u JOIN tenants t ON t.id=u.tenant_id AND t.status='active' WHERE u.phone=$1`, [normalizePhone(request.body.phone)]);
    const user = result.rows[0];
    if (!user || !user.active || !(await bcrypt.compare(request.body.password, user.password_hash))) return reply.code(401).send({ code: 'INVALID_CREDENTIALS', message: 'رقم الهاتف أو كلمة المرور غير صحيحة' });
    const refreshToken = randomBytes(48).toString('base64url');
    const session = await db.query<{ id: string }>(`INSERT INTO sessions(tenant_id,user_id,refresh_token_hash,expires_at) VALUES($1,$2,$3,now()+interval '30 days') RETURNING id`, [user.tenant_id, user.id, hashToken(refreshToken)]);
    const accessToken = app.jwt.sign({ sub: user.id, role: user.role, tenantId: user.tenant_id, schoolId: user.school_id, sessionId: session.rows[0]!.id }, { expiresIn: '15m' });
    return { accessToken, refreshToken, expiresIn: 900, user: { id: user.id, name: user.name, phone: user.phone, role: user.role, isPlatformAdmin: user.isPlatformAdmin } };
  });

  app.post<{ Body: { refreshToken: string } }>('/api/v1/auth/refresh', {
    config: { rateLimit: { max: 20, timeWindow: '1 minute' } }, schema: { body: { type: 'object', additionalProperties: false, required: ['refreshToken'], properties: { refreshToken: { type: 'string', minLength: 32, maxLength: 256 } } } },
  }, async (request, reply) => {
    const result = await db.query<{ id: string; user_id: string; tenant_id: string; school_id: string | null; role: AuthUser['role'] }>(`SELECT s.id,s.user_id,s.tenant_id,u.school_id,u.role FROM sessions s JOIN users u ON u.id=s.user_id AND u.tenant_id=s.tenant_id JOIN tenants t ON t.id=s.tenant_id AND t.status='active' WHERE s.refresh_token_hash=$1 AND s.revoked_at IS NULL AND s.expires_at>now() AND u.active=true`, [hashToken(request.body.refreshToken)]);
    const session = result.rows[0]; if (!session) return reply.code(401).send({ code: 'INVALID_REFRESH_TOKEN', message: 'انتهت الجلسة، سجل الدخول مجددًا' });
    const nextRefresh = randomBytes(48).toString('base64url');
    await db.query(`UPDATE sessions SET refresh_token_hash=$1,expires_at=now()+interval '30 days' WHERE id=$2`, [hashToken(nextRefresh), session.id]);
    const accessToken = app.jwt.sign({ sub: session.user_id, role: session.role, tenantId: session.tenant_id, schoolId: session.school_id, sessionId: session.id }, { expiresIn: '15m' });
    return { accessToken, refreshToken: nextRefresh, expiresIn: 900 };
  });

  app.post('/api/v1/auth/logout', { preHandler: app.authenticate }, async (request, reply) => { await db.query('UPDATE sessions SET revoked_at=now() WHERE id=$1 AND user_id=$2 AND tenant_id=$3', [request.user.sessionId, request.user.sub, request.user.tenantId]); return reply.code(204).send(); });
  app.get('/api/v1/me', { preHandler: app.authenticate }, async (request) => {
    const [user, scopes] = await Promise.all([
      db.query(`SELECT u.id,u.tenant_id AS "tenantId",u.name,u.phone,u.role,u.locale,u.school_id AS "schoolId",EXISTS(SELECT 1 FROM platform_admins pa WHERE pa.user_id=u.id) AS "isPlatformAdmin" FROM users u WHERE u.id=$1 AND u.tenant_id=$2`, [request.user.sub, request.user.tenantId]),
      db.query(`SELECT role_key AS role,unit_id AS "unitId",valid_from AS "validFrom",valid_to AS "validTo" FROM user_role_scopes WHERE user_id=$1 AND tenant_id=$2 AND valid_from<=now() AND (valid_to IS NULL OR valid_to>now()) ORDER BY role_key`, [request.user.sub, request.user.tenantId]),
    ]);
    return { data: { ...user.rows[0], scopes: scopes.rows } };
  });

  app.get('/api/v1/platform/tenants', { preHandler: platformOnly(app.authenticate, db) }, async () => {
    const result = await db.query(`SELECT t.id,t.code,t.name,t.status,t.timezone,t.locale,t.onboarding_status AS "onboardingStatus",t.structure_type AS "structureType",t.created_at AS "createdAt",(SELECT count(*)::int FROM schools s WHERE s.tenant_id=t.id AND s.status<>'archived') AS "schoolCount",(SELECT count(*)::int FROM users u WHERE u.tenant_id=t.id AND u.active=true AND NOT EXISTS(SELECT 1 FROM platform_admins pa WHERE pa.user_id=u.id)) AS "userCount" FROM tenants t WHERE t.is_platform=false AND t.status<>'archived' ORDER BY t.created_at DESC`);
    return { data: result.rows };
  });

  app.post<{ Body: { name: string; code: string; adminName: string; adminPhone: string; adminPassword: string; timezone?: string; locale?: 'ar' | 'en' } }>('/api/v1/platform/tenants', {
    preHandler: platformOnly(app.authenticate, db),
    schema: { body: { type: 'object', additionalProperties: false, required: ['name','code','adminName','adminPhone','adminPassword'], properties: {
      name: { type: 'string', minLength: 2, maxLength: 160 }, code: codeSchema, adminName: { type: 'string', minLength: 2, maxLength: 160 }, adminPhone: phoneSchema,
      adminPassword: { type: 'string', minLength: 12, maxLength: 128 }, timezone: { type: 'string', minLength: 3, maxLength: 80 }, locale: { enum: ['ar','en'] },
    } } },
  }, async (request, reply) => {
    const client = await db.connect();
    try {
      await client.query('BEGIN');
      const tenant = await client.query(`INSERT INTO tenants(code,name,timezone,locale,onboarding_status) VALUES($1,$2,$3,$4,'pending') RETURNING id,code,name,status,timezone,locale,onboarding_status AS "onboardingStatus",created_at AS "createdAt"`, [normalizeCode(request.body.code),request.body.name.trim(),request.body.timezone ?? 'Asia/Muscat',request.body.locale ?? 'ar']);
      const tenantId = tenant.rows[0].id as string;
      const passwordHash = await bcrypt.hash(request.body.adminPassword, 12);
      const manager = await client.query(`INSERT INTO users(tenant_id,role,name,phone,password_hash,locale) VALUES($1,'admin',$2,$3,$4,$5) RETURNING id,name,phone,active,locale`, [tenantId,request.body.adminName.trim(),normalizePhone(request.body.adminPhone),passwordHash,request.body.locale ?? 'ar']);
      await client.query(`INSERT INTO user_role_scopes(tenant_id,user_id,role_key,unit_id) VALUES($1,$2,'tenant_admin',NULL)`, [tenantId,manager.rows[0].id]);
      await client.query(`INSERT INTO platform_audit_logs(platform_admin_id,action,tenant_id,metadata) VALUES($1,'tenant.created',$2,jsonb_build_object('code',$3::text))`, [request.user.sub,tenantId,tenant.rows[0].code]);
      await client.query('COMMIT');
      return reply.code(201).send({ data: { ...tenant.rows[0], manager: manager.rows[0] } });
    } catch (error) { await client.query('ROLLBACK'); throw error; }
    finally { client.release(); }
  });

  app.get<{ Params: { id: string } }>('/api/v1/platform/tenants/:id', {
    preHandler: platformOnly(app.authenticate, db), schema: { params: idParamSchema },
  }, async (request, reply) => {
    const result = await db.query(`SELECT t.id,t.code,t.name,t.status,t.timezone,t.locale,t.onboarding_status AS "onboardingStatus",t.structure_type AS "structureType",t.created_at AS "createdAt",t.updated_at AS "updatedAt",(SELECT count(*)::int FROM schools s WHERE s.tenant_id=t.id AND s.status<>'archived') AS "schoolCount",(SELECT count(*)::int FROM users u WHERE u.tenant_id=t.id AND u.active=true AND NOT EXISTS(SELECT 1 FROM platform_admins pa WHERE pa.user_id=u.id)) AS "userCount",(SELECT count(*)::int FROM vehicles v WHERE v.tenant_id=t.id AND v.active=true) AS "vehicleCount",(SELECT count(*)::int FROM children c WHERE c.tenant_id=t.id AND c.active=true) AS "studentCount",(SELECT jsonb_build_object('id',u.id,'name',u.name,'phone',u.phone,'active',u.active) FROM users u JOIN user_role_scopes urs ON urs.user_id=u.id AND urs.tenant_id=u.tenant_id AND urs.role_key='tenant_admin' WHERE u.tenant_id=t.id ORDER BY u.created_at LIMIT 1) AS manager FROM tenants t WHERE t.id=$1 AND t.is_platform=false AND t.status<>'archived'`, [request.params.id]);
    return result.rows[0] ? { data: result.rows[0] } : reply.code(404).send({ code: 'TENANT_NOT_FOUND', message: 'العميل غير موجود' });
  });

  app.patch<{ Params: { id: string }; Body: { name?: string; status?: 'active' | 'suspended' } }>('/api/v1/platform/tenants/:id', {
    preHandler: platformOnly(app.authenticate, db), schema: { params: idParamSchema, body: { type: 'object', additionalProperties: false, minProperties: 1, properties: { name: { type: 'string', minLength: 2, maxLength: 160 }, status: { enum: ['active','suspended'] } } } },
  }, async (request, reply) => {
    const client = await db.connect();
    try {
      await client.query('BEGIN');
      const result = await client.query(`UPDATE tenants SET name=COALESCE($1,name),status=COALESCE($2,status),updated_at=now() WHERE id=$3 AND is_platform=false AND status<>'archived' RETURNING id,code,name,status,onboarding_status AS "onboardingStatus",structure_type AS "structureType",updated_at AS "updatedAt"`, [request.body.name?.trim() ?? null,request.body.status ?? null,request.params.id]);
      if (!result.rows[0]) { await client.query('ROLLBACK'); return reply.code(404).send({ code: 'TENANT_NOT_FOUND', message: 'العميل غير موجود' }); }
      if (request.body.status === 'suspended') await client.query(`UPDATE sessions SET revoked_at=now() WHERE tenant_id=$1 AND revoked_at IS NULL`, [request.params.id]);
      await client.query(`INSERT INTO platform_audit_logs(platform_admin_id,action,tenant_id,metadata) VALUES($1,'tenant.updated',$2,jsonb_build_object('name',$3::text,'status',$4::text))`, [request.user.sub,request.params.id,request.body.name ?? null,request.body.status ?? null]);
      await client.query('COMMIT');
      return { data: result.rows[0] };
    } catch (error) { await client.query('ROLLBACK'); throw error; }
    finally { client.release(); }
  });

  app.delete<{ Params: { id: string } }>('/api/v1/platform/tenants/:id', {
    preHandler: platformOnly(app.authenticate, db), schema: { params: idParamSchema },
  }, async (request, reply) => {
    const client = await db.connect();
    try {
      await client.query('BEGIN');
      const activeTrip = await client.query(`SELECT 1 FROM trips WHERE tenant_id=$1 AND status='active' LIMIT 1`, [request.params.id]);
      if (activeTrip.rowCount) { await client.query('ROLLBACK'); return reply.code(409).send({ code: 'ACTIVE_TRIPS_EXIST', message: 'لا يمكن حذف العميل أثناء وجود رحلات جارية' }); }
      const result = await client.query(`UPDATE tenants SET status='archived',updated_at=now() WHERE id=$1 AND is_platform=false AND status<>'archived' RETURNING id`, [request.params.id]);
      if (!result.rowCount) { await client.query('ROLLBACK'); return reply.code(404).send({ code: 'TENANT_NOT_FOUND', message: 'العميل غير موجود' }); }
      await client.query(`UPDATE users SET active=false,updated_at=now() WHERE tenant_id=$1`, [request.params.id]);
      await client.query(`UPDATE sessions SET revoked_at=now() WHERE tenant_id=$1 AND revoked_at IS NULL`, [request.params.id]);
      await client.query(`INSERT INTO platform_audit_logs(platform_admin_id,action,tenant_id) VALUES($1,'tenant.archived',$2)`, [request.user.sub,request.params.id]);
      await client.query('COMMIT');
      return reply.code(204).send();
    } catch (error) { await client.query('ROLLBACK'); throw error; }
    finally { client.release(); }
  });

  app.post<{ Params: { id: string } }>('/api/v1/platform/tenants/:id/support-session', {
    preHandler: platformOnly(app.authenticate, db), schema: { params: idParamSchema },
  }, async (request, reply) => {
    const manager = await db.query<{ id: string; tenant_id: string; school_id: string | null; role: AuthUser['role']; name: string; phone: string }>(`SELECT u.id,u.tenant_id,u.school_id,u.role,u.name,u.phone FROM users u JOIN tenants t ON t.id=u.tenant_id AND t.status='active' JOIN user_role_scopes urs ON urs.tenant_id=u.tenant_id AND urs.user_id=u.id AND urs.role_key='tenant_admin' WHERE u.tenant_id=$1 AND u.active=true AND t.is_platform=false ORDER BY u.created_at LIMIT 1`, [request.params.id]);
    const user = manager.rows[0];
    if (!user) return reply.code(409).send({ code: 'TENANT_MANAGER_UNAVAILABLE', message: 'لا يوجد مدير نشط لهذا العميل' });
    const refreshToken = randomBytes(48).toString('base64url');
    const session = await db.query<{ id: string }>(`INSERT INTO sessions(tenant_id,user_id,refresh_token_hash,expires_at) VALUES($1,$2,$3,now()+interval '2 hours') RETURNING id`, [user.tenant_id,user.id,hashToken(refreshToken)]);
    const accessToken = app.jwt.sign({ sub: user.id, role: user.role, tenantId: user.tenant_id, schoolId: user.school_id, sessionId: session.rows[0]!.id }, { expiresIn: '15m' });
    await db.query(`INSERT INTO platform_audit_logs(platform_admin_id,action,tenant_id,metadata) VALUES($1,'tenant.support_session_started',$2,jsonb_build_object('managerUserId',$3::text,'sessionId',$4::text))`, [request.user.sub,user.tenant_id,user.id,session.rows[0]!.id]);
    return { accessToken,refreshToken,expiresIn:900,user:{ id:user.id,name:user.name,phone:user.phone,role:user.role } };
  });

  app.get('/api/v1/admin/onboarding', { preHandler: permissionOnly(app.authenticate, db, 'organization.read') }, async (request) => {
    const result = await db.query(`SELECT id,code,name,onboarding_status AS "onboardingStatus",structure_type AS "structureType",timezone,locale FROM tenants WHERE id=$1`, [request.user.tenantId]);
    return { data: result.rows[0] };
  });

  app.post<{ Body: { structureType: 'standalone_school' | 'organization' | 'transport_provider' | 'custom'; rootName: string; rootCode: string; address?: string; phone?: string; startTime?: string; endTime?: string } }>('/api/v1/admin/onboarding', {
    preHandler: permissionOnly(app.authenticate, db, 'organization.manage'),
    schema: { body: { type: 'object', additionalProperties: false, required: ['structureType','rootName','rootCode'], properties: {
      structureType: { enum: ['standalone_school','organization','transport_provider','custom'] }, rootName: { type: 'string', minLength: 2, maxLength: 160 }, rootCode: codeSchema,
      address: { type: 'string', minLength: 2, maxLength: 300 }, phone: phoneSchema, startTime: { type: 'string', pattern: '^([01]\\d|2[0-3]):[0-5]\\d$' }, endTime: { type: 'string', pattern: '^([01]\\d|2[0-3]):[0-5]\\d$' },
    } } },
  }, async (request, reply) => {
    const tenant = await db.query<{ onboarding_status: string }>('SELECT onboarding_status FROM tenants WHERE id=$1 FOR UPDATE', [request.user.tenantId]);
    if (!tenant.rows[0]) return reply.code(404).send({ code: 'TENANT_NOT_FOUND' });
    if (tenant.rows[0].onboarding_status === 'completed') return reply.code(409).send({ code: 'ONBOARDING_COMPLETED', message: 'تم إعداد العميل بالفعل' });
    if (request.body.structureType === 'standalone_school' && !request.body.address) return reply.code(400).send({ code: 'ADDRESS_REQUIRED', message: 'العنوان مطلوب للمدرسة المستقلة' });
    const client = await db.connect();
    try {
      await client.query('BEGIN');
      const unitType = request.body.structureType === 'standalone_school' ? 'school' : request.body.structureType === 'transport_provider' ? 'transport_center' : 'organization';
      const unit = await client.query(`INSERT INTO organization_units(tenant_id,type,code,name) VALUES($1,$2,$3,$4) RETURNING id,type,code,name`, [request.user.tenantId,unitType,normalizeCode(request.body.rootCode),request.body.rootName.trim()]);
      let school = null;
      if (request.body.structureType === 'standalone_school') {
        const schoolResult = await client.query(`INSERT INTO schools(tenant_id,unit_id,name,address,phone,start_time,end_time) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id,name,address,status`, [request.user.tenantId,unit.rows[0].id,request.body.rootName.trim(),request.body.address!.trim(),request.body.phone ? normalizePhone(request.body.phone) : null,request.body.startTime ?? null,request.body.endTime ?? null]);
        school = schoolResult.rows[0];
      }
      await client.query(`UPDATE tenants SET structure_type=$1,onboarding_status='completed',updated_at=now() WHERE id=$2`, [request.body.structureType,request.user.tenantId]);
      await client.query('COMMIT');
      return reply.code(201).send({ data: { structureType: request.body.structureType, unit: unit.rows[0], school } });
    } catch (error) { await client.query('ROLLBACK'); throw error; }
    finally { client.release(); }
  });

  app.get('/api/v1/admin/tenant', { preHandler: permissionOnly(app.authenticate, db, 'organization.read') }, async (request) => {
    const result = await db.query(`SELECT id,code,name,status,timezone,locale,created_at AS "createdAt" FROM tenants WHERE id=$1`, [request.user.tenantId]);
    return { data: result.rows[0] };
  });

  app.get('/api/v1/admin/organization-units', { preHandler: permissionOnly(app.authenticate, db, 'organization.read') }, async (request) => {
    const scopes = await permissionScopes(db, request.user.sub, request.user.tenantId, 'organization.read');
    const tenantWide = scopes.some((scope) => scope === null);
    const result = tenantWide
      ? await db.query(`SELECT id,parent_id AS "parentId",type,code,name,status,metadata,created_at AS "createdAt",updated_at AS "updatedAt" FROM organization_units WHERE tenant_id=$1 ORDER BY name`, [request.user.tenantId])
      : await db.query(`WITH RECURSIVE allowed AS (SELECT id FROM organization_units WHERE tenant_id=$1 AND id=ANY($2::uuid[]) UNION ALL SELECT child.id FROM organization_units child JOIN allowed parent ON child.parent_id=parent.id WHERE child.tenant_id=$1) SELECT ou.id,ou.parent_id AS "parentId",ou.type,ou.code,ou.name,ou.status,ou.metadata,ou.created_at AS "createdAt",ou.updated_at AS "updatedAt" FROM organization_units ou WHERE ou.tenant_id=$1 AND ou.id IN (SELECT id FROM allowed) ORDER BY ou.name`, [request.user.tenantId, scopes]);
    return { data: result.rows };
  });

  app.post<{ Body: { parentId?: string; type: UnitType; code: string; name: string } }>('/api/v1/admin/organization-units', {
    preHandler: permissionOnly(app.authenticate, db, 'organization.manage'),
    schema: { body: { type: 'object', additionalProperties: false, required: ['type','code','name'], properties: { parentId: { type: 'string', format: 'uuid' }, type: { enum: unitTypes }, code: codeSchema, name: { type: 'string', minLength: 2, maxLength: 160 } } } },
  }, async (request, reply) => {
    const scopes = await permissionScopes(db, request.user.sub, request.user.tenantId, 'organization.manage');
    const tenantWide = scopes.some((scope) => scope === null);
    let parent: { id: string; type: UnitType } | undefined;
    if (request.body.parentId) {
      if (!tenantWide && !(await unitWithinScopes(db, request.user.tenantId, request.body.parentId, scopes.filter((scope): scope is string => scope !== null)))) return reply.code(404).send({ code: 'PARENT_UNIT_NOT_FOUND' });
      const parentResult = await db.query<{ id: string; type: UnitType }>('SELECT id,type FROM organization_units WHERE id=$1 AND tenant_id=$2 AND status<>\'archived\'', [request.body.parentId, request.user.tenantId]);
      parent = parentResult.rows[0];
      if (!parent) return reply.code(404).send({ code: 'PARENT_UNIT_NOT_FOUND' });
      if (!validChildTypes(parent.type).includes(request.body.type)) return reply.code(400).send({ code: 'INVALID_UNIT_HIERARCHY', message: 'نوع الوحدة غير مسموح تحت الوحدة المحددة' });
    } else if (!tenantWide) return reply.code(403).send({ code: 'TENANT_SCOPE_REQUIRED' });
    else if (!['organization','school'].includes(request.body.type)) return reply.code(400).send({ code: 'INVALID_ROOT_UNIT_TYPE', message: 'الوحدة الرئيسية يجب أن تكون مؤسسة أو مدرسة' });
    const result = await db.query(`INSERT INTO organization_units(tenant_id,parent_id,type,code,name) VALUES($1,$2,$3,$4,$5) RETURNING id,parent_id AS "parentId",type,code,name,status,metadata,created_at AS "createdAt"`, [request.user.tenantId, parent?.id ?? null, request.body.type, normalizeCode(request.body.code), request.body.name.trim()]);
    return reply.code(201).send({ data: result.rows[0] });
  });

  app.patch<{ Params: { id: string }; Body: { code?: string; name?: string; status?: 'active' | 'suspended' } }>('/api/v1/admin/organization-units/:id', {
    preHandler: permissionOnly(app.authenticate, db, 'organization.manage'),
    schema: { params: idParamSchema, body: { type: 'object', additionalProperties: false, minProperties: 1, properties: {
      code: codeSchema, name: { type: 'string', minLength: 2, maxLength: 160 }, status: { enum: ['active','suspended'] },
    } } },
  }, async (request, reply) => {
    const scopes = await permissionScopes(db, request.user.sub, request.user.tenantId, 'organization.manage');
    if (!scopes.includes(null) && !(await unitWithinScopes(db, request.user.tenantId, request.params.id, scopes.filter((scope): scope is string => scope !== null)))) return reply.code(404).send({ code: 'UNIT_NOT_FOUND' });
    const result = await db.query(`UPDATE organization_units SET code=COALESCE($1,code),name=COALESCE($2,name),status=COALESCE($3,status),updated_at=now() WHERE tenant_id=$4 AND id=$5 AND status<>'archived' AND type<>'school' RETURNING id,parent_id AS "parentId",type,code,name,status,metadata,created_at AS "createdAt",updated_at AS "updatedAt"`, [request.body.code ? normalizeCode(request.body.code) : null, request.body.name?.trim() ?? null, request.body.status ?? null, request.user.tenantId, request.params.id]);
    return result.rowCount ? { data: result.rows[0] } : reply.code(404).send({ code: 'UNIT_NOT_FOUND', message: 'الوحدة غير موجودة أو يجب تعديل المدرسة من قسم المدارس' });
  });

  app.delete<{ Params: { id: string } }>('/api/v1/admin/organization-units/:id', {
    preHandler: permissionOnly(app.authenticate, db, 'organization.manage'), schema: { params: idParamSchema },
  }, async (request, reply) => {
    const scopes = await permissionScopes(db, request.user.sub, request.user.tenantId, 'organization.manage');
    if (!scopes.includes(null) && !(await unitWithinScopes(db, request.user.tenantId, request.params.id, scopes.filter((scope): scope is string => scope !== null)))) return reply.code(404).send({ code: 'UNIT_NOT_FOUND' });
    const linked = await db.query(`SELECT EXISTS(SELECT 1 FROM organization_units WHERE tenant_id=$1 AND parent_id=$2 AND status<>'archived') AS children,EXISTS(SELECT 1 FROM schools WHERE tenant_id=$1 AND unit_id=$2 AND status<>'archived') AS school`, [request.user.tenantId, request.params.id]);
    const usage = linked.rows[0] as { children: boolean; school: boolean } | undefined;
    if (usage?.children || usage?.school) return reply.code(409).send({ code: 'UNIT_IN_USE', message: 'لا يمكن أرشفة وحدة مرتبطة بمدرسة أو وحدات فرعية نشطة' });
    const result = await db.query(`UPDATE organization_units SET status='archived',updated_at=now() WHERE tenant_id=$1 AND id=$2 AND status<>'archived' RETURNING id`, [request.user.tenantId, request.params.id]);
    return result.rowCount ? reply.code(204).send() : reply.code(404).send({ code: 'UNIT_NOT_FOUND' });
  });

  app.get('/api/v1/admin/schools', { preHandler: permissionOnly(app.authenticate, db, 'organization.read') }, async (request) => {
    const scopes = await permissionScopes(db, request.user.sub, request.user.tenantId, 'organization.read');
    const select = `SELECT s.id,s.unit_id AS "unitId",ou.parent_id AS "parentId",ou.code,s.name,s.address,s.phone,s.latitude,s.longitude,s.start_time AS "startTime",s.end_time AS "endTime",s.status,s.created_at AS "createdAt",s.updated_at AS "updatedAt" FROM schools s JOIN organization_units ou ON ou.tenant_id=s.tenant_id AND ou.id=s.unit_id`;
    const result = scopes.includes(null)
      ? await db.query(`${select} WHERE s.tenant_id=$1 ORDER BY s.name`, [request.user.tenantId])
      : await db.query(`WITH RECURSIVE allowed AS (SELECT id FROM organization_units WHERE tenant_id=$1 AND id=ANY($2::uuid[]) UNION ALL SELECT child.id FROM organization_units child JOIN allowed parent ON child.parent_id=parent.id WHERE child.tenant_id=$1) ${select} WHERE s.tenant_id=$1 AND s.unit_id IN (SELECT id FROM allowed) ORDER BY s.name`, [request.user.tenantId, scopes]);
    return { data: result.rows };
  });

  app.post<{ Body: { parentId?: string; code: string; name: string; address: string; phone?: string; latitude?: number; longitude?: number; startTime?: string; endTime?: string } }>('/api/v1/admin/schools', {
    preHandler: permissionOnly(app.authenticate, db, 'organization.manage'),
    schema: { body: { type: 'object', additionalProperties: false, required: ['code','name','address'], properties: {
      parentId: { type: 'string', format: 'uuid' }, code: codeSchema, name: { type: 'string', minLength: 2, maxLength: 160 }, address: { type: 'string', minLength: 2, maxLength: 300 }, phone: phoneSchema,
      latitude: { type: 'number', minimum: -90, maximum: 90 }, longitude: { type: 'number', minimum: -180, maximum: 180 }, startTime: { type: 'string', pattern: '^([01]\\d|2[0-3]):[0-5]\\d$' }, endTime: { type: 'string', pattern: '^([01]\\d|2[0-3]):[0-5]\\d$' },
    } } },
  }, async (request, reply) => {
    const scopes = await permissionScopes(db, request.user.sub, request.user.tenantId, 'organization.manage');
    const tenantWide = scopes.includes(null);
    if (request.body.parentId) {
      if (!tenantWide && !(await unitWithinScopes(db, request.user.tenantId, request.body.parentId, scopes.filter((scope): scope is string => scope !== null)))) return reply.code(404).send({ code: 'PARENT_UNIT_NOT_FOUND' });
      const parent = await db.query<{ type: UnitType }>(`SELECT type FROM organization_units WHERE tenant_id=$1 AND id=$2 AND status<>'archived'`, [request.user.tenantId, request.body.parentId]);
      if (!parent.rows[0] || !['organization','branch'].includes(parent.rows[0].type)) return reply.code(400).send({ code: 'INVALID_SCHOOL_PARENT', message: 'المدرسة يجب أن تتبع مؤسسة أو فرعًا' });
    } else if (!tenantWide) return reply.code(403).send({ code: 'TENANT_SCOPE_REQUIRED' });
    const client = await db.connect();
    try {
      await client.query('BEGIN');
      const normalizedCode = normalizeCode(request.body.code);
      const unit = await client.query(`INSERT INTO organization_units(tenant_id,parent_id,type,code,name) VALUES($1,$2,'school',$3,$4) RETURNING id`, [request.user.tenantId, request.body.parentId ?? null, normalizedCode, request.body.name.trim()]);
      const result = await client.query(`INSERT INTO schools(tenant_id,unit_id,name,address,phone,latitude,longitude,start_time,end_time) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id,unit_id AS "unitId",name,address,phone,latitude,longitude,start_time AS "startTime",end_time AS "endTime",status,created_at AS "createdAt"`, [request.user.tenantId, unit.rows[0].id, request.body.name.trim(), request.body.address.trim(), request.body.phone ? normalizePhone(request.body.phone) : null, request.body.latitude ?? null, request.body.longitude ?? null, request.body.startTime ?? null, request.body.endTime ?? null]);
      await client.query('COMMIT');
      return reply.code(201).send({ data: { ...result.rows[0], code: normalizedCode, parentId: request.body.parentId ?? null } });
    } catch (error) { await client.query('ROLLBACK'); throw error; } finally { client.release(); }
  });

  app.patch<{ Params: { id: string }; Body: { code?: string; name?: string; address?: string; phone?: string; latitude?: number; longitude?: number; startTime?: string; endTime?: string; status?: 'active' | 'suspended' } }>('/api/v1/admin/schools/:id', {
    preHandler: permissionOnly(app.authenticate, db, 'organization.manage'), schema: { params: idParamSchema, body: { type: 'object', additionalProperties: false, minProperties: 1, properties: {
      code: codeSchema, name: { type: 'string', minLength: 2, maxLength: 160 }, address: { type: 'string', minLength: 2, maxLength: 300 }, phone: phoneSchema,
      latitude: { type: 'number', minimum: -90, maximum: 90 }, longitude: { type: 'number', minimum: -180, maximum: 180 }, startTime: { type: 'string', pattern: '^([01]\\d|2[0-3]):[0-5]\\d$' }, endTime: { type: 'string', pattern: '^([01]\\d|2[0-3]):[0-5]\\d$' }, status: { enum: ['active','suspended'] },
    } } },
  }, async (request, reply) => {
    const scopes = await permissionScopes(db, request.user.sub, request.user.tenantId, 'organization.manage');
    if (!(await schoolWithinScopes(db, request.user.tenantId, request.params.id, scopes))) return reply.code(404).send({ code: 'SCHOOL_NOT_FOUND' });
    const client = await db.connect();
    try {
      await client.query('BEGIN');
      const school = await client.query<{ unit_id: string }>(`SELECT unit_id FROM schools WHERE tenant_id=$1 AND id=$2 AND status<>'archived' FOR UPDATE`, [request.user.tenantId, request.params.id]);
      if (!school.rows[0]) { await client.query('ROLLBACK'); return reply.code(404).send({ code: 'SCHOOL_NOT_FOUND' }); }
      if (request.body.code || request.body.name || request.body.status) await client.query(`UPDATE organization_units SET code=COALESCE($1,code),name=COALESCE($2,name),status=COALESCE($3,status),updated_at=now() WHERE tenant_id=$4 AND id=$5`, [request.body.code ? normalizeCode(request.body.code) : null, request.body.name?.trim() ?? null, request.body.status ?? null, request.user.tenantId, school.rows[0].unit_id]);
      const result = await client.query(`UPDATE schools SET name=COALESCE($1,name),address=COALESCE($2,address),phone=COALESCE($3,phone),latitude=COALESCE($4,latitude),longitude=COALESCE($5,longitude),start_time=COALESCE($6,start_time),end_time=COALESCE($7,end_time),status=COALESCE($8,status),updated_at=now() WHERE tenant_id=$9 AND id=$10 RETURNING id,unit_id AS "unitId",name,address,phone,latitude,longitude,start_time AS "startTime",end_time AS "endTime",status,updated_at AS "updatedAt"`, [request.body.name?.trim() ?? null, request.body.address?.trim() ?? null, request.body.phone ? normalizePhone(request.body.phone) : null, request.body.latitude ?? null, request.body.longitude ?? null, request.body.startTime ?? null, request.body.endTime ?? null, request.body.status ?? null, request.user.tenantId, request.params.id]);
      await client.query('COMMIT');
      return { data: { ...result.rows[0], code: request.body.code ? normalizeCode(request.body.code) : undefined } };
    } catch (error) { await client.query('ROLLBACK'); throw error; } finally { client.release(); }
  });

  app.delete<{ Params: { id: string } }>('/api/v1/admin/schools/:id', { preHandler: permissionOnly(app.authenticate, db, 'organization.manage'), schema: { params: idParamSchema } }, async (request, reply) => {
    const scopes = await permissionScopes(db, request.user.sub, request.user.tenantId, 'organization.manage');
    if (!(await schoolWithinScopes(db, request.user.tenantId, request.params.id, scopes))) return reply.code(404).send({ code: 'SCHOOL_NOT_FOUND' });
    const client = await db.connect();
    try {
      await client.query('BEGIN');
      const result = await client.query<{ unit_id: string }>(`UPDATE schools SET status='archived',updated_at=now() WHERE tenant_id=$1 AND id=$2 AND status<>'archived' RETURNING unit_id`, [request.user.tenantId, request.params.id]);
      if (!result.rows[0]) { await client.query('ROLLBACK'); return reply.code(404).send({ code: 'SCHOOL_NOT_FOUND' }); }
      await client.query(`UPDATE organization_units SET status='archived',updated_at=now() WHERE tenant_id=$1 AND id=$2`, [request.user.tenantId, result.rows[0].unit_id]);
      await client.query('COMMIT');
      return reply.code(204).send();
    } catch (error) { await client.query('ROLLBACK'); throw error; } finally { client.release(); }
  });

  app.get('/api/v1/admin/dashboard', { preHandler: permissionOnly(app.authenticate, db, 'organization.read') }, async (request) => {
    const scopes = await permissionScopes(db, request.user.sub, request.user.tenantId, 'organization.read');
    const tenantWide = scopes.some((scope) => scope === null);
    const result = tenantWide
      ? await db.query(`SELECT
          (SELECT count(*)::int FROM organization_units WHERE tenant_id=$1 AND status<>'archived') AS "unitCount",
          (SELECT count(*)::int FROM organization_units WHERE tenant_id=$1 AND type='school' AND status<>'archived') AS "schoolCount",
          (SELECT count(*)::int FROM users u WHERE u.tenant_id=$1 AND u.active=true AND NOT EXISTS(SELECT 1 FROM platform_admins pa WHERE pa.user_id=u.id)) AS "userCount",
          (SELECT count(*)::int FROM children WHERE tenant_id=$1) AS "studentCount",
          (SELECT count(*)::int FROM vehicles WHERE tenant_id=$1 AND active=true) AS "vehicleCount",
          (SELECT count(*)::int FROM trips WHERE tenant_id=$1 AND status='active') AS "activeTripCount"`, [request.user.tenantId])
      : await db.query(`WITH RECURSIVE allowed AS (
          SELECT id FROM organization_units WHERE tenant_id=$1 AND id=ANY($2::uuid[])
          UNION ALL
          SELECT child.id FROM organization_units child JOIN allowed parent ON child.parent_id=parent.id WHERE child.tenant_id=$1
        ), visible_schools AS (
          SELECT id FROM schools WHERE tenant_id=$1 AND unit_id IN (SELECT id FROM allowed)
        ), visible_users AS (
          SELECT DISTINCT u.id FROM users u
          LEFT JOIN user_role_scopes urs ON urs.tenant_id=u.tenant_id AND urs.user_id=u.id
          WHERE u.tenant_id=$1 AND NOT EXISTS(SELECT 1 FROM platform_admins pa WHERE pa.user_id=u.id) AND (u.school_id IN (SELECT id FROM visible_schools) OR urs.unit_id IN (SELECT id FROM allowed))
        ) SELECT
          (SELECT count(*)::int FROM allowed) AS "unitCount",
          (SELECT count(*)::int FROM organization_units WHERE tenant_id=$1 AND type='school' AND status<>'archived' AND id IN (SELECT id FROM allowed)) AS "schoolCount",
          (SELECT count(*)::int FROM visible_users) AS "userCount",
          (SELECT count(*)::int FROM children WHERE tenant_id=$1 AND school_id IN (SELECT id FROM visible_schools)) AS "studentCount",
          (SELECT count(*)::int FROM vehicles WHERE tenant_id=$1 AND active=true AND school_id IN (SELECT id FROM visible_schools)) AS "vehicleCount",
          (SELECT count(*)::int FROM trips WHERE tenant_id=$1 AND status='active' AND school_id IN (SELECT id FROM visible_schools)) AS "activeTripCount"`, [request.user.tenantId, scopes]);
    return { data: result.rows[0] };
  });

  app.get('/api/v1/admin/users', { preHandler: permissionOnly(app.authenticate, db, 'users.read') }, async (request) => {
    const scopes = await permissionScopes(db, request.user.sub, request.user.tenantId, 'users.read');
    const tenantWide = scopes.some((scope) => scope === null);
    const select = `SELECT u.id,u.name,u.phone,u.role,u.active,u.locale,u.school_id AS "schoolId",s.name AS "schoolName",u.created_at AS "createdAt",
      COALESCE(jsonb_agg(DISTINCT jsonb_build_object('role',urs.role_key,'unitId',urs.unit_id,'unitName',ou.name)) FILTER (WHERE urs.id IS NOT NULL),'[]'::jsonb) AS roles
      FROM users u
      LEFT JOIN schools s ON s.tenant_id=u.tenant_id AND s.id=u.school_id
      LEFT JOIN user_role_scopes urs ON urs.tenant_id=u.tenant_id AND urs.user_id=u.id AND urs.valid_from<=now() AND (urs.valid_to IS NULL OR urs.valid_to>now())
      LEFT JOIN organization_units ou ON ou.tenant_id=urs.tenant_id AND ou.id=urs.unit_id`;
    const result = tenantWide
      ? await db.query(`${select} WHERE u.tenant_id=$1 AND NOT EXISTS(SELECT 1 FROM platform_admins pa WHERE pa.user_id=u.id) GROUP BY u.id,s.name ORDER BY u.created_at DESC LIMIT 250`, [request.user.tenantId])
      : await db.query(`WITH RECURSIVE allowed AS (
          SELECT id FROM organization_units WHERE tenant_id=$1 AND id=ANY($2::uuid[])
          UNION ALL
          SELECT child.id FROM organization_units child JOIN allowed parent ON child.parent_id=parent.id WHERE child.tenant_id=$1
        ), visible_schools AS (SELECT id FROM schools WHERE tenant_id=$1 AND unit_id IN (SELECT id FROM allowed))
        ${select}
        WHERE u.tenant_id=$1 AND NOT EXISTS(SELECT 1 FROM platform_admins pa WHERE pa.user_id=u.id) AND (u.school_id IN (SELECT id FROM visible_schools) OR EXISTS (
          SELECT 1 FROM user_role_scopes visible_scope WHERE visible_scope.tenant_id=u.tenant_id AND visible_scope.user_id=u.id AND visible_scope.unit_id IN (SELECT id FROM allowed)
        )) GROUP BY u.id,s.name ORDER BY u.created_at DESC LIMIT 250`, [request.user.tenantId, scopes]);
    return { data: result.rows };
  });

  app.post<{ Body: { name: string; phone: string; password: string; roleKey: AdminRoleKey; unitId?: string; schoolId?: string } }>('/api/v1/admin/users', {
    preHandler: permissionOnly(app.authenticate, db, 'users.manage'),
    schema: { body: { type: 'object', additionalProperties: false, required: ['name','phone','password','roleKey'], properties: {
      name: { type: 'string', minLength: 2, maxLength: 160 }, phone: phoneSchema,
      password: { type: 'string', minLength: 12, maxLength: 128 }, roleKey: { enum: adminRoleKeys },
      unitId: { type: 'string', format: 'uuid' }, schoolId: { type: 'string', format: 'uuid' },
    } } },
  }, async (request, reply) => {
    const scopes = await permissionScopes(db, request.user.sub, request.user.tenantId, 'users.manage');
    const tenantWide = scopes.some((scope) => scope === null);
    const { roleKey } = request.body;
    if (roleKey === 'tenant_admin') {
      const isTenantAdmin = await db.query(`SELECT 1 FROM user_role_scopes WHERE tenant_id=$1 AND user_id=$2 AND role_key='tenant_admin' AND unit_id IS NULL AND valid_from<=now() AND (valid_to IS NULL OR valid_to>now()) LIMIT 1`, [request.user.tenantId, request.user.sub]);
      if (!tenantWide || !isTenantAdmin.rowCount) return reply.code(403).send({ code: 'ROLE_ASSIGNMENT_DENIED', message: 'لا يمكن منح صلاحية مدير العميل' });
      if (request.body.unitId) return reply.code(400).send({ code: 'TENANT_ADMIN_UNIT_NOT_ALLOWED' });
    } else if (!request.body.unitId) return reply.code(400).send({ code: 'UNIT_REQUIRED', message: 'يجب تحديد نطاق المستخدم' });

    if (request.body.unitId) {
      if (!tenantWide && !(await unitWithinScopes(db, request.user.tenantId, request.body.unitId, scopes.filter((scope): scope is string => scope !== null)))) return reply.code(404).send({ code: 'UNIT_NOT_FOUND' });
      const unit = await db.query("SELECT 1 FROM organization_units WHERE tenant_id=$1 AND id=$2 AND status<>'archived'", [request.user.tenantId, request.body.unitId]);
      if (!unit.rowCount) return reply.code(404).send({ code: 'UNIT_NOT_FOUND' });
    }

    if (['parent','supervisor'].includes(roleKey) && !request.body.schoolId) return reply.code(400).send({ code: 'SCHOOL_REQUIRED', message: 'يجب تحديد المدرسة لهذا الدور' });
    if (request.body.schoolId) {
      const school = await db.query<{ unit_id: string }>('SELECT unit_id FROM schools WHERE tenant_id=$1 AND id=$2', [request.user.tenantId, request.body.schoolId]);
      if (!school.rows[0]) return reply.code(404).send({ code: 'SCHOOL_NOT_FOUND' });
      if (request.body.unitId && request.body.unitId !== school.rows[0].unit_id && !(await unitWithinScopes(db, request.user.tenantId, school.rows[0].unit_id, [request.body.unitId]))) return reply.code(400).send({ code: 'SCHOOL_OUTSIDE_UNIT' });
    }

    const legacyRole: AuthUser['role'] = roleKey === 'parent' ? 'parent' : roleKey === 'supervisor' ? 'supervisor' : roleKey === 'tenant_admin' ? 'admin' : 'school';
    const client = await db.connect();
    try {
      await client.query('BEGIN');
      const passwordHash = await bcrypt.hash(request.body.password, 12);
      const user = await client.query(`INSERT INTO users(tenant_id,school_id,role,name,phone,password_hash) VALUES($1,$2,$3,$4,$5,$6) RETURNING id,name,phone,role,active,locale,school_id AS "schoolId",created_at AS "createdAt"`, [request.user.tenantId, request.body.schoolId ?? null, legacyRole, request.body.name.trim(), normalizePhone(request.body.phone), passwordHash]);
      await client.query(`INSERT INTO user_role_scopes(tenant_id,user_id,role_key,unit_id,created_by) VALUES($1,$2,$3,$4,$5)`, [request.user.tenantId, user.rows[0].id, roleKey, request.body.unitId ?? null, request.user.sub]);
      await client.query('COMMIT');
      return reply.code(201).send({ data: { ...user.rows[0], roles: [{ role: roleKey, unitId: request.body.unitId ?? null }] } });
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally { client.release(); }
  });

  app.patch<{ Params: { id: string }; Body: { name?: string; phone?: string; active?: boolean; locale?: 'ar' | 'en' } }>('/api/v1/admin/users/:id', {
    preHandler: permissionOnly(app.authenticate, db, 'users.manage'), schema: { params: idParamSchema, body: { type: 'object', additionalProperties: false, minProperties: 1, properties: {
      name: { type: 'string', minLength: 2, maxLength: 160 }, phone: phoneSchema, active: { type: 'boolean' }, locale: { enum: ['ar','en'] },
    } } },
  }, async (request, reply) => {
    const scopes = await permissionScopes(db, request.user.sub, request.user.tenantId, 'users.manage');
    if (!(await userWithinScopes(db, request.user.tenantId, request.params.id, scopes))) return reply.code(404).send({ code: 'USER_NOT_FOUND' });
    if (request.params.id === request.user.sub && request.body.active === false) return reply.code(409).send({ code: 'SELF_DEACTIVATION_DENIED', message: 'لا يمكنك تعطيل حسابك الحالي' });
    const result = await db.query(`UPDATE users SET name=COALESCE($1,name),phone=COALESCE($2,phone),active=COALESCE($3,active),locale=COALESCE($4,locale),updated_at=now() WHERE tenant_id=$5 AND id=$6 RETURNING id,name,phone,role,active,locale,school_id AS "schoolId",updated_at AS "updatedAt"`, [request.body.name?.trim() ?? null, request.body.phone ? normalizePhone(request.body.phone) : null, request.body.active ?? null, request.body.locale ?? null, request.user.tenantId, request.params.id]);
    if (!result.rows[0]) return reply.code(404).send({ code: 'USER_NOT_FOUND' });
    if (request.body.active === false) await db.query(`UPDATE sessions SET revoked_at=now() WHERE tenant_id=$1 AND user_id=$2 AND revoked_at IS NULL`, [request.user.tenantId, request.params.id]);
    return { data: result.rows[0] };
  });

  app.delete<{ Params: { id: string } }>('/api/v1/admin/users/:id', { preHandler: permissionOnly(app.authenticate, db, 'users.manage'), schema: { params: idParamSchema } }, async (request, reply) => {
    if (request.params.id === request.user.sub) return reply.code(409).send({ code: 'SELF_DEACTIVATION_DENIED', message: 'لا يمكنك تعطيل حسابك الحالي' });
    const scopes = await permissionScopes(db, request.user.sub, request.user.tenantId, 'users.manage');
    if (!(await userWithinScopes(db, request.user.tenantId, request.params.id, scopes))) return reply.code(404).send({ code: 'USER_NOT_FOUND' });
    const result = await db.query(`UPDATE users SET active=false,updated_at=now() WHERE tenant_id=$1 AND id=$2 AND active=true RETURNING id`, [request.user.tenantId, request.params.id]);
    if (!result.rowCount) return reply.code(404).send({ code: 'USER_NOT_FOUND' });
    await db.query(`UPDATE sessions SET revoked_at=now() WHERE tenant_id=$1 AND user_id=$2 AND revoked_at IS NULL`, [request.user.tenantId, request.params.id]);
    return reply.code(204).send();
  });

  app.get('/api/v1/admin/students', { preHandler: permissionOnly(app.authenticate, db, 'students.read') }, async (request) => {
    const scopes = await permissionScopes(db, request.user.sub, request.user.tenantId, 'students.read');
    const select = `SELECT c.id,c.name,c.grade,c.classroom,c.emoji,c.status,c.active,c.school_id AS "schoolId",s.name AS "schoolName",c.parent_id AS "parentId",p.name AS "parentName",p.phone AS "parentPhone",c.vehicle_id AS "vehicleId",v.number AS "vehicleNumber",c.created_at AS "createdAt",c.updated_at AS "updatedAt" FROM children c JOIN schools s ON s.tenant_id=c.tenant_id AND s.id=c.school_id JOIN users p ON p.tenant_id=c.tenant_id AND p.id=c.parent_id LEFT JOIN vehicles v ON v.tenant_id=c.tenant_id AND v.id=c.vehicle_id`;
    const result = scopes.includes(null)
      ? await db.query(`${select} WHERE c.tenant_id=$1 ORDER BY c.created_at DESC LIMIT 500`, [request.user.tenantId])
      : await db.query(`WITH RECURSIVE allowed AS (SELECT id FROM organization_units WHERE tenant_id=$1 AND id=ANY($2::uuid[]) UNION ALL SELECT child.id FROM organization_units child JOIN allowed parent ON child.parent_id=parent.id WHERE child.tenant_id=$1), visible_schools AS (SELECT id FROM schools WHERE tenant_id=$1 AND unit_id IN (SELECT id FROM allowed)) ${select} WHERE c.tenant_id=$1 AND c.school_id IN (SELECT id FROM visible_schools) ORDER BY c.created_at DESC LIMIT 500`, [request.user.tenantId, scopes]);
    return { data: result.rows };
  });

  app.post<{ Body: { schoolId: string; name: string; grade: string; classroom?: string; parentName: string; parentPhone: string; parentPassword?: string; vehicleId?: string } }>('/api/v1/admin/students', {
    preHandler: permissionOnly(app.authenticate, db, 'students.manage'), schema: { body: { type: 'object', additionalProperties: false, required: ['schoolId','name','grade','parentName','parentPhone'], properties: {
      schoolId: { type: 'string', format: 'uuid' }, name: { type: 'string', minLength: 2, maxLength: 160 }, grade: { type: 'string', minLength: 1, maxLength: 80 }, classroom: { type: 'string', maxLength: 80 }, parentName: { type: 'string', minLength: 2, maxLength: 160 }, parentPhone: phoneSchema, parentPassword: { type: 'string', minLength: 12, maxLength: 128 }, vehicleId: { type: 'string', format: 'uuid' },
    } } },
  }, async (request, reply) => {
    const scopes = await permissionScopes(db, request.user.sub, request.user.tenantId, 'students.manage');
    if (!(await schoolWithinScopes(db, request.user.tenantId, request.body.schoolId, scopes))) return reply.code(404).send({ code: 'SCHOOL_NOT_FOUND' });
    if (request.body.vehicleId) {
      const vehicle = await db.query(`SELECT 1 FROM vehicles WHERE tenant_id=$1 AND id=$2 AND school_id=$3 AND active=true`, [request.user.tenantId, request.body.vehicleId, request.body.schoolId]);
      if (!vehicle.rowCount) return reply.code(404).send({ code: 'VEHICLE_NOT_FOUND' });
    }
    const client = await db.connect();
    try {
      await client.query('BEGIN');
      const phone = normalizePhone(request.body.parentPhone);
      let parent = await client.query<{ id: string; school_id: string | null }>(`SELECT id,school_id FROM users WHERE tenant_id=$1 AND phone=$2 FOR UPDATE`, [request.user.tenantId, phone]);
      if (parent.rows[0] && parent.rows[0].school_id && parent.rows[0].school_id !== request.body.schoolId) { await client.query('ROLLBACK'); return reply.code(409).send({ code: 'PARENT_SCHOOL_MISMATCH', message: 'حساب ولي الأمر مرتبط بمدرسة أخرى في الإصدار الحالي' }); }
      if (!parent.rows[0]) {
        if (!request.body.parentPassword) { await client.query('ROLLBACK'); return reply.code(400).send({ code: 'PARENT_PASSWORD_REQUIRED', message: 'كلمة مرور مؤقتة مطلوبة لولي الأمر الجديد' }); }
        const passwordHash = await bcrypt.hash(request.body.parentPassword, 12);
        parent = await client.query(`INSERT INTO users(tenant_id,school_id,role,name,phone,password_hash) VALUES($1,$2,'parent',$3,$4,$5) RETURNING id,school_id`, [request.user.tenantId, request.body.schoolId, request.body.parentName.trim(), phone, passwordHash]);
        const school = await client.query<{ unit_id: string }>(`SELECT unit_id FROM schools WHERE tenant_id=$1 AND id=$2`, [request.user.tenantId, request.body.schoolId]);
        await client.query(`INSERT INTO user_role_scopes(tenant_id,user_id,role_key,unit_id,created_by) VALUES($1,$2,'parent',$3,$4)`, [request.user.tenantId, parent.rows[0]!.id, school.rows[0]!.unit_id, request.user.sub]);
      }
      const result = await client.query(`INSERT INTO children(tenant_id,school_id,parent_id,name,grade,classroom,vehicle_id) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id,school_id AS "schoolId",parent_id AS "parentId",name,grade,classroom,vehicle_id AS "vehicleId",status,active,created_at AS "createdAt"`, [request.user.tenantId, request.body.schoolId, parent.rows[0]!.id, request.body.name.trim(), request.body.grade.trim(), request.body.classroom?.trim() || null, request.body.vehicleId ?? null]);
      await client.query('COMMIT');
      return reply.code(201).send({ data: { ...result.rows[0], parentName: request.body.parentName.trim(), parentPhone: phone } });
    } catch (error) { await client.query('ROLLBACK'); throw error; } finally { client.release(); }
  });

  app.patch<{ Params: { id: string }; Body: { name?: string; grade?: string; classroom?: string; vehicleId?: string | null; active?: boolean } }>('/api/v1/admin/students/:id', {
    preHandler: permissionOnly(app.authenticate, db, 'students.manage'), schema: { params: idParamSchema, body: { type: 'object', additionalProperties: false, minProperties: 1, properties: {
      name: { type: 'string', minLength: 2, maxLength: 160 }, grade: { type: 'string', minLength: 1, maxLength: 80 }, classroom: { type: 'string', maxLength: 80 }, vehicleId: { anyOf: [{ type: 'string', format: 'uuid' }, { type: 'null' }] }, active: { type: 'boolean' },
    } } },
  }, async (request, reply) => {
    const scopes = await permissionScopes(db, request.user.sub, request.user.tenantId, 'students.manage');
    const current = await db.query<{ school_id: string }>(`SELECT school_id FROM children WHERE tenant_id=$1 AND id=$2`, [request.user.tenantId, request.params.id]);
    if (!current.rows[0] || !(await schoolWithinScopes(db, request.user.tenantId, current.rows[0].school_id, scopes))) return reply.code(404).send({ code: 'STUDENT_NOT_FOUND' });
    if (request.body.vehicleId) {
      const vehicle = await db.query(`SELECT 1 FROM vehicles WHERE tenant_id=$1 AND id=$2 AND school_id=$3 AND active=true`, [request.user.tenantId, request.body.vehicleId, current.rows[0].school_id]);
      if (!vehicle.rowCount) return reply.code(404).send({ code: 'VEHICLE_NOT_FOUND' });
    }
    const hasVehicle = Object.prototype.hasOwnProperty.call(request.body, 'vehicleId');
    const result = await db.query(`UPDATE children SET name=COALESCE($1,name),grade=COALESCE($2,grade),classroom=COALESCE($3,classroom),vehicle_id=CASE WHEN $4 THEN $5 ELSE vehicle_id END,active=COALESCE($6,active),updated_at=now() WHERE tenant_id=$7 AND id=$8 RETURNING id,name,grade,classroom,vehicle_id AS "vehicleId",status,active,updated_at AS "updatedAt"`, [request.body.name?.trim() ?? null, request.body.grade?.trim() ?? null, request.body.classroom?.trim() ?? null, hasVehicle, request.body.vehicleId ?? null, request.body.active ?? null, request.user.tenantId, request.params.id]);
    return { data: result.rows[0] };
  });

  app.delete<{ Params: { id: string } }>('/api/v1/admin/students/:id', { preHandler: permissionOnly(app.authenticate, db, 'students.manage'), schema: { params: idParamSchema } }, async (request, reply) => {
    const scopes = await permissionScopes(db, request.user.sub, request.user.tenantId, 'students.manage');
    const current = await db.query<{ school_id: string }>(`SELECT school_id FROM children WHERE tenant_id=$1 AND id=$2`, [request.user.tenantId, request.params.id]);
    if (!current.rows[0] || !(await schoolWithinScopes(db, request.user.tenantId, current.rows[0].school_id, scopes))) return reply.code(404).send({ code: 'STUDENT_NOT_FOUND' });
    await db.query(`UPDATE children SET active=false,vehicle_id=NULL,updated_at=now() WHERE tenant_id=$1 AND id=$2`, [request.user.tenantId, request.params.id]);
    return reply.code(204).send();
  });

  app.get('/api/v1/admin/vehicles', { preHandler: permissionOnly(app.authenticate, db, 'fleet.read') }, async (request) => {
    const scopes = await permissionScopes(db, request.user.sub, request.user.tenantId, 'fleet.read');
    const select = `SELECT v.id,v.school_id AS "schoolId",s.name AS "schoolName",v.number,v.plate,v.driver_name AS "driverName",v.driver_phone AS "driverPhone",v.active,v.updated_at AS "updatedAt",COALESCE(jsonb_agg(DISTINCT jsonb_build_object('supervisorId',sv.supervisor_id,'supervisorName',u.name,'direction',sv.direction)) FILTER (WHERE sv.supervisor_id IS NOT NULL),'[]'::jsonb) AS supervisors,(SELECT count(*)::int FROM children c WHERE c.tenant_id=v.tenant_id AND c.vehicle_id=v.id AND c.active=true) AS "studentCount" FROM vehicles v JOIN schools s ON s.tenant_id=v.tenant_id AND s.id=v.school_id LEFT JOIN supervisor_vehicles sv ON sv.tenant_id=v.tenant_id AND sv.vehicle_id=v.id LEFT JOIN users u ON u.tenant_id=sv.tenant_id AND u.id=sv.supervisor_id`;
    const result = scopes.includes(null)
      ? await db.query(`${select} WHERE v.tenant_id=$1 GROUP BY v.id,s.name ORDER BY v.number`, [request.user.tenantId])
      : await db.query(`WITH RECURSIVE allowed AS (SELECT id FROM organization_units WHERE tenant_id=$1 AND id=ANY($2::uuid[]) UNION ALL SELECT child.id FROM organization_units child JOIN allowed parent ON child.parent_id=parent.id WHERE child.tenant_id=$1), visible_schools AS (SELECT id FROM schools WHERE tenant_id=$1 AND unit_id IN (SELECT id FROM allowed)) ${select} WHERE v.tenant_id=$1 AND v.school_id IN (SELECT id FROM visible_schools) GROUP BY v.id,s.name ORDER BY v.number`, [request.user.tenantId, scopes]);
    return { data: result.rows };
  });

  app.post<{ Body: { schoolId: string; number: string; plate: string; driverName?: string; driverPhone?: string } }>('/api/v1/admin/vehicles', {
    preHandler: permissionOnly(app.authenticate, db, 'fleet.manage'), schema: { body: { type: 'object', additionalProperties: false, required: ['schoolId','number','plate'], properties: { schoolId: { type: 'string', format: 'uuid' }, number: { type: 'string', minLength: 1, maxLength: 40 }, plate: { type: 'string', minLength: 2, maxLength: 40 }, driverName: { type: 'string', maxLength: 160 }, driverPhone: phoneSchema } } },
  }, async (request, reply) => {
    const scopes = await permissionScopes(db, request.user.sub, request.user.tenantId, 'fleet.manage');
    if (!(await schoolWithinScopes(db, request.user.tenantId, request.body.schoolId, scopes))) return reply.code(404).send({ code: 'SCHOOL_NOT_FOUND' });
    const result = await db.query(`INSERT INTO vehicles(tenant_id,school_id,number,plate,driver_name,driver_phone) VALUES($1,$2,$3,$4,$5,$6) RETURNING id,school_id AS "schoolId",number,plate,driver_name AS "driverName",driver_phone AS "driverPhone",active`, [request.user.tenantId, request.body.schoolId, request.body.number.trim(), request.body.plate.trim(), request.body.driverName?.trim() || null, request.body.driverPhone ? normalizePhone(request.body.driverPhone) : null]);
    return reply.code(201).send({ data: result.rows[0] });
  });

  app.patch<{ Params: { id: string }; Body: { number?: string; plate?: string; driverName?: string; driverPhone?: string; active?: boolean } }>('/api/v1/admin/vehicles/:id', {
    preHandler: permissionOnly(app.authenticate, db, 'fleet.manage'), schema: { params: idParamSchema, body: { type: 'object', additionalProperties: false, minProperties: 1, properties: { number: { type: 'string', minLength: 1, maxLength: 40 }, plate: { type: 'string', minLength: 2, maxLength: 40 }, driverName: { type: 'string', maxLength: 160 }, driverPhone: phoneSchema, active: { type: 'boolean' } } } },
  }, async (request, reply) => {
    const scopes = await permissionScopes(db, request.user.sub, request.user.tenantId, 'fleet.manage');
    const current = await db.query<{ school_id: string }>(`SELECT school_id FROM vehicles WHERE tenant_id=$1 AND id=$2`, [request.user.tenantId, request.params.id]);
    if (!current.rows[0] || !(await schoolWithinScopes(db, request.user.tenantId, current.rows[0].school_id, scopes))) return reply.code(404).send({ code: 'VEHICLE_NOT_FOUND' });
    const result = await db.query(`UPDATE vehicles SET number=COALESCE($1,number),plate=COALESCE($2,plate),driver_name=COALESCE($3,driver_name),driver_phone=COALESCE($4,driver_phone),active=COALESCE($5,active),updated_at=now() WHERE tenant_id=$6 AND id=$7 RETURNING id,school_id AS "schoolId",number,plate,driver_name AS "driverName",driver_phone AS "driverPhone",active,updated_at AS "updatedAt"`, [request.body.number?.trim() ?? null, request.body.plate?.trim() ?? null, request.body.driverName?.trim() ?? null, request.body.driverPhone ? normalizePhone(request.body.driverPhone) : null, request.body.active ?? null, request.user.tenantId, request.params.id]);
    return { data: result.rows[0] };
  });

  app.delete<{ Params: { id: string } }>('/api/v1/admin/vehicles/:id', { preHandler: permissionOnly(app.authenticate, db, 'fleet.manage'), schema: { params: idParamSchema } }, async (request, reply) => {
    const scopes = await permissionScopes(db, request.user.sub, request.user.tenantId, 'fleet.manage');
    const current = await db.query<{ school_id: string }>(`SELECT school_id FROM vehicles WHERE tenant_id=$1 AND id=$2`, [request.user.tenantId, request.params.id]);
    if (!current.rows[0] || !(await schoolWithinScopes(db, request.user.tenantId, current.rows[0].school_id, scopes))) return reply.code(404).send({ code: 'VEHICLE_NOT_FOUND' });
    const activeTrip = await db.query(`SELECT 1 FROM trips WHERE tenant_id=$1 AND vehicle_id=$2 AND status='active' LIMIT 1`, [request.user.tenantId, request.params.id]);
    if (activeTrip.rowCount) return reply.code(409).send({ code: 'ACTIVE_TRIP_EXISTS', message: 'لا يمكن تعطيل حافلة أثناء رحلة نشطة' });
    await db.query(`UPDATE vehicles SET active=false,updated_at=now() WHERE tenant_id=$1 AND id=$2`, [request.user.tenantId, request.params.id]);
    return reply.code(204).send();
  });

  app.post<{ Params: { id: string }; Body: { supervisorId: string; direction: 'go' | 'return' } }>('/api/v1/admin/vehicles/:id/supervisors', {
    preHandler: permissionOnly(app.authenticate, db, 'fleet.manage'), schema: { params: idParamSchema, body: { type: 'object', additionalProperties: false, required: ['supervisorId','direction'], properties: { supervisorId: { type: 'string', format: 'uuid' }, direction: { enum: ['go','return'] } } } },
  }, async (request, reply) => {
    const vehicle = await db.query<{ school_id: string }>(`SELECT school_id FROM vehicles WHERE tenant_id=$1 AND id=$2 AND active=true`, [request.user.tenantId, request.params.id]);
    if (!vehicle.rows[0]) return reply.code(404).send({ code: 'VEHICLE_NOT_FOUND' });
    const scopes = await permissionScopes(db, request.user.sub, request.user.tenantId, 'fleet.manage');
    if (!(await schoolWithinScopes(db, request.user.tenantId, vehicle.rows[0].school_id, scopes))) return reply.code(404).send({ code: 'VEHICLE_NOT_FOUND' });
    const supervisor = await db.query(`SELECT 1 FROM users WHERE tenant_id=$1 AND id=$2 AND school_id=$3 AND role='supervisor' AND active=true`, [request.user.tenantId, request.body.supervisorId, vehicle.rows[0].school_id]);
    if (!supervisor.rowCount) return reply.code(404).send({ code: 'SUPERVISOR_NOT_FOUND' });
    await db.query(`DELETE FROM supervisor_vehicles WHERE tenant_id=$1 AND vehicle_id=$2 AND direction=$3`, [request.user.tenantId, request.params.id, request.body.direction]);
    await db.query(`INSERT INTO supervisor_vehicles(tenant_id,supervisor_id,vehicle_id,direction) VALUES($1,$2,$3,$4)`, [request.user.tenantId, request.body.supervisorId, request.params.id, request.body.direction]);
    return reply.code(201).send({ data: request.body });
  });

  app.get('/api/v1/admin/trips', { preHandler: permissionOnly(app.authenticate, db, 'trips.read') }, async (request) => {
    const scopes = await permissionScopes(db, request.user.sub, request.user.tenantId, 'trips.read');
    const select = `SELECT t.id,t.school_id AS "schoolId",s.name AS "schoolName",t.vehicle_id AS "vehicleId",v.number AS "vehicleNumber",v.plate,t.supervisor_id AS "supervisorId",u.name AS "supervisorName",t.direction,t.status,t.scheduled_at AS "scheduledAt",t.started_at AS "startedAt",t.ended_at AS "endedAt",t.updated_at AS "updatedAt",(SELECT count(*)::int FROM children c WHERE c.tenant_id=t.tenant_id AND c.vehicle_id=t.vehicle_id AND c.active=true) AS "studentCount" FROM trips t JOIN schools s ON s.tenant_id=t.tenant_id AND s.id=t.school_id JOIN vehicles v ON v.tenant_id=t.tenant_id AND v.id=t.vehicle_id LEFT JOIN users u ON u.tenant_id=t.tenant_id AND u.id=t.supervisor_id`;
    const result = scopes.includes(null)
      ? await db.query(`${select} WHERE t.tenant_id=$1 ORDER BY COALESCE(t.scheduled_at,t.started_at) DESC LIMIT 300`, [request.user.tenantId])
      : await db.query(`WITH RECURSIVE allowed AS (SELECT id FROM organization_units WHERE tenant_id=$1 AND id=ANY($2::uuid[]) UNION ALL SELECT child.id FROM organization_units child JOIN allowed parent ON child.parent_id=parent.id WHERE child.tenant_id=$1), visible_schools AS (SELECT id FROM schools WHERE tenant_id=$1 AND unit_id IN (SELECT id FROM allowed)) ${select} WHERE t.tenant_id=$1 AND t.school_id IN (SELECT id FROM visible_schools) ORDER BY COALESCE(t.scheduled_at,t.started_at) DESC LIMIT 300`, [request.user.tenantId, scopes]);
    return { data: result.rows };
  });

  app.post<{ Body: { vehicleId: string; supervisorId: string; direction: 'go' | 'return'; scheduledAt: string } }>('/api/v1/admin/trips', {
    preHandler: permissionOnly(app.authenticate, db, 'trips.manage'), schema: { body: { type: 'object', additionalProperties: false, required: ['vehicleId','supervisorId','direction','scheduledAt'], properties: { vehicleId: { type: 'string', format: 'uuid' }, supervisorId: { type: 'string', format: 'uuid' }, direction: { enum: ['go','return'] }, scheduledAt: { type: 'string', format: 'date-time' } } } },
  }, async (request, reply) => {
    const vehicle = await db.query<{ school_id: string }>(`SELECT school_id FROM vehicles WHERE tenant_id=$1 AND id=$2 AND active=true`, [request.user.tenantId, request.body.vehicleId]);
    if (!vehicle.rows[0]) return reply.code(404).send({ code: 'VEHICLE_NOT_FOUND' });
    const scopes = await permissionScopes(db, request.user.sub, request.user.tenantId, 'trips.manage');
    if (!(await schoolWithinScopes(db, request.user.tenantId, vehicle.rows[0].school_id, scopes))) return reply.code(404).send({ code: 'VEHICLE_NOT_FOUND' });
    const assignment = await db.query(`SELECT 1 FROM supervisor_vehicles WHERE tenant_id=$1 AND vehicle_id=$2 AND supervisor_id=$3 AND direction=$4`, [request.user.tenantId, request.body.vehicleId, request.body.supervisorId, request.body.direction]);
    if (!assignment.rowCount) return reply.code(400).send({ code: 'SUPERVISOR_NOT_ASSIGNED', message: 'يجب تعيين المشرف للحافلة والاتجاه أولًا' });
    const duplicate = await db.query(`SELECT 1 FROM trips WHERE tenant_id=$1 AND vehicle_id=$2 AND status IN ('scheduled','active') AND direction=$3 LIMIT 1`, [request.user.tenantId, request.body.vehicleId, request.body.direction]);
    if (duplicate.rowCount) return reply.code(409).send({ code: 'OPEN_TRIP_EXISTS', message: 'توجد رحلة مجدولة أو نشطة لنفس الحافلة والاتجاه' });
    const result = await db.query(`INSERT INTO trips(tenant_id,school_id,vehicle_id,supervisor_id,direction,status,scheduled_at) VALUES($1,$2,$3,$4,$5,'scheduled',$6) RETURNING id,school_id AS "schoolId",vehicle_id AS "vehicleId",supervisor_id AS "supervisorId",direction,status,scheduled_at AS "scheduledAt"`, [request.user.tenantId, vehicle.rows[0].school_id, request.body.vehicleId, request.body.supervisorId, request.body.direction, request.body.scheduledAt]);
    return reply.code(201).send({ data: result.rows[0] });
  });

  app.delete<{ Params: { id: string } }>('/api/v1/admin/trips/:id', { preHandler: permissionOnly(app.authenticate, db, 'trips.manage'), schema: { params: idParamSchema } }, async (request, reply) => {
    const scopes = await permissionScopes(db, request.user.sub, request.user.tenantId, 'trips.manage');
    const current = await db.query<{ school_id: string; status: string }>(`SELECT school_id,status FROM trips WHERE tenant_id=$1 AND id=$2`, [request.user.tenantId, request.params.id]);
    if (!current.rows[0] || !(await schoolWithinScopes(db, request.user.tenantId, current.rows[0].school_id, scopes))) return reply.code(404).send({ code: 'TRIP_NOT_FOUND' });
    if (current.rows[0].status === 'completed') return reply.code(409).send({ code: 'COMPLETED_TRIP_IMMUTABLE', message: 'لا يمكن إلغاء رحلة مكتملة' });
    await db.query(`UPDATE trips SET status='cancelled',ended_at=CASE WHEN status='active' THEN now() ELSE ended_at END,updated_at=now() WHERE tenant_id=$1 AND id=$2`, [request.user.tenantId, request.params.id]);
    return reply.code(204).send();
  });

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
    const result = await db.query(`INSERT INTO absences(tenant_id,child_id,absence_date,scope,notes,created_by) VALUES($1,$2,$3,$4,$5,$6) RETURNING id,child_id AS "childId",absence_date AS date,scope,notes`, [request.user.tenantId,request.body.childId,request.body.date,request.body.scope,request.body.notes ?? null,request.user.sub]); return reply.code(201).send({ data: result.rows[0] });
  });
  app.delete<{ Params: { id: string } }>('/api/v1/parent/absences/:id', { preHandler: parentOnly(app.authenticate), schema: { params: idParamSchema } }, async (request, reply) => { const result = await db.query(`DELETE FROM absences a USING children c WHERE a.id=$1 AND a.child_id=c.id AND c.parent_id=$2 RETURNING a.id`, [request.params.id,request.user.sub]); return result.rowCount ? reply.code(204).send() : reply.code(404).send({ code: 'ABSENCE_NOT_FOUND' }); });

  app.get('/api/v1/parent/permissions', { preHandler: parentOnly(app.authenticate) }, async (request) => ({ data: (await db.query(`SELECT p.id,p.child_id AS "childId",c.name AS child,p.permission_type AS type,p.permission_at AS "permissionAt",p.notes,p.status,p.created_at AS "createdAt" FROM permissions p JOIN children c ON c.id=p.child_id WHERE c.parent_id=$1 ORDER BY p.permission_at DESC`, [request.user.sub])).rows }));
  app.post<{ Body: { childId: string; type: string; permissionAt: string; notes?: string } }>('/api/v1/parent/permissions', { preHandler: parentOnly(app.authenticate), schema: { body: { type: 'object', additionalProperties: false, required: ['childId','type','permissionAt'], properties: { childId: { type: 'string', format: 'uuid' }, type: { type: 'string', minLength: 2, maxLength: 80 }, permissionAt: { type: 'string', format: 'date-time' }, notes: { type: 'string', maxLength: 500 } } } } }, async (request, reply) => { if (!(await ownsChild(db,request.user.sub,request.body.childId))) return reply.code(404).send({ code: 'CHILD_NOT_FOUND' }); const result=await db.query(`INSERT INTO permissions(tenant_id,child_id,permission_type,permission_at,notes,created_by) VALUES($1,$2,$3,$4,$5,$6) RETURNING id,child_id AS "childId",permission_type AS type,permission_at AS "permissionAt",notes,status`,[request.user.tenantId,request.body.childId,request.body.type,request.body.permissionAt,request.body.notes??null,request.user.sub]); return reply.code(201).send({data:result.rows[0]}); });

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
    let result = await db.query(`UPDATE trips SET status='active',started_at=now(),updated_at=now() WHERE id=(SELECT id FROM trips WHERE tenant_id=$1 AND vehicle_id=$2 AND supervisor_id=$3 AND direction=$4 AND status='scheduled' ORDER BY scheduled_at LIMIT 1) RETURNING id,vehicle_id AS "vehicleId",direction,status,started_at AS "startedAt"`, [request.user.tenantId, request.body.vehicleId, request.user.sub, request.body.direction]);
    if (!result.rowCount) result = await db.query(`INSERT INTO trips(tenant_id,school_id,vehicle_id,supervisor_id,direction,status,scheduled_at,started_at) SELECT tenant_id,school_id,id,$1,$3,'active',now(),now() FROM vehicles WHERE id=$2 AND tenant_id=$4 RETURNING id,vehicle_id AS "vehicleId",direction,status,started_at AS "startedAt"`, [request.user.sub, request.body.vehicleId, request.body.direction, request.user.tenantId]);
    await db.query(`INSERT INTO trip_children(tenant_id,trip_id,child_id,status) SELECT $1,$2,id,CASE WHEN EXISTS(SELECT 1 FROM absences a WHERE a.tenant_id=$1 AND a.child_id=children.id AND a.absence_date=CURRENT_DATE AND (a.scope=$4 OR a.scope='both')) THEN 'absent' ELSE 'waiting' END FROM children WHERE vehicle_id=$3 AND tenant_id=$1 ON CONFLICT DO NOTHING`, [request.user.tenantId, (result.rows[0] as { id: string }).id, request.body.vehicleId, request.body.direction]);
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
    const child = await db.query<{ parent_id: string; name: string; tripStatus: 'waiting' | 'boarded' | 'dropped' | 'absent' }>(`SELECT c.parent_id,c.name,COALESCE(tc.status,'waiting') AS "tripStatus" FROM children c JOIN trips t ON t.vehicle_id=c.vehicle_id LEFT JOIN trip_children tc ON tc.trip_id=t.id AND tc.child_id=c.id WHERE t.id=$1 AND c.id=$2`, [request.params.id, request.params.childId]);
    if (!child.rows[0]) return reply.code(404).send({ code: 'CHILD_NOT_ON_TRIP', message: 'الطالب غير موجود في هذه الرحلة' });
    const status = request.body.status;
    const currentStatus = child.rows[0].tripStatus;
    if (status === currentStatus) return { data: { childId: request.params.childId, status, unchanged: true } };
    const allowedTransitions: Record<typeof currentStatus, Array<typeof status>> = {
      waiting: ['boarded', 'absent'],
      absent: ['boarded'],
      boarded: ['dropped'],
      dropped: [],
    };
    if (!allowedTransitions[currentStatus].includes(status)) return reply.code(409).send({ code: 'INVALID_STUDENT_STATUS_TRANSITION', message: 'ترتيب حالة الطالب غير صحيح؛ يجب تسجيل الصعود قبل النزول' });
    await db.query(`INSERT INTO trip_children(tenant_id,trip_id,child_id,status,boarded_at,dropped_at) VALUES($1,$2,$3,$4,CASE WHEN $4='boarded' THEN now() END,CASE WHEN $4='dropped' THEN now() END) ON CONFLICT(trip_id,child_id) DO UPDATE SET status=EXCLUDED.status,boarded_at=CASE WHEN EXCLUDED.status='boarded' THEN now() ELSE trip_children.boarded_at END,dropped_at=CASE WHEN EXCLUDED.status='dropped' THEN now() ELSE trip_children.dropped_at END`, [request.user.tenantId, request.params.id, request.params.childId, status]);
    const childStatus = status === 'boarded' ? 'on_bus' : status === 'dropped' ? (trip.rows[0].direction === 'go' ? 'at_school' : 'home') : 'home';
    await db.query(`UPDATE children SET status=$1 WHERE id=$2`, [childStatus, request.params.childId]);
    const title = status === 'boarded' ? `${child.rows[0].name} ركب الحافلة` : status === 'dropped' ? `${child.rows[0].name} وصل بأمان` : `تم تسجيل غياب ${child.rows[0].name}`;
    const body = status === 'boarded' ? 'تم تسجيل صعود الطالب إلى الحافلة.' : status === 'dropped' ? 'تم تسجيل نزول الطالب من الحافلة.' : 'لن تتوقف الحافلة عند نقطة الاستلام.';
    await db.query(`INSERT INTO alerts(tenant_id,user_id,child_id,type,title,body) VALUES($1,$2,$3,$4,$5,$6)`, [request.user.tenantId, child.rows[0].parent_id, request.params.childId, status, title, body]);
    return { data: { childId: request.params.childId, status, childStatus } };
  });

  app.get('/api/v1/chat/conversations', { preHandler: app.authenticate }, async (request) => ({ data: (await db.query(`SELECT c.id,c.subject,MAX(m.created_at) AS "lastMessageAt",(array_agg(m.body ORDER BY m.created_at DESC))[1] AS "lastMessage" FROM conversations c JOIN conversation_members cm ON cm.conversation_id=c.id LEFT JOIN messages m ON m.conversation_id=c.id WHERE cm.user_id=$1 GROUP BY c.id ORDER BY "lastMessageAt" DESC NULLS LAST`, [request.user.sub])).rows }));
  app.get<{ Params: { id: string } }>('/api/v1/chat/conversations/:id/messages', { preHandler: app.authenticate, schema: { params: idParamSchema } }, async (request, reply) => { if (!(await isMember(db,request.user.sub,request.params.id))) return reply.code(404).send({code:'CONVERSATION_NOT_FOUND'}); return {data:(await db.query(`SELECT m.id,m.body,m.sender_id AS "senderId",u.name AS sender,m.created_at AS "createdAt" FROM messages m JOIN users u ON u.id=m.sender_id WHERE m.conversation_id=$1 ORDER BY m.created_at ASC LIMIT 200`,[request.params.id])).rows}; });
  app.post<{ Params: { id: string }; Body: { body: string } }>('/api/v1/chat/conversations/:id/messages', { preHandler: app.authenticate, schema: { params: idParamSchema, body: { type:'object',additionalProperties:false,required:['body'],properties:{body:{type:'string',minLength:1,maxLength:2000}} } } }, async (request, reply) => { if (!(await isMember(db,request.user.sub,request.params.id))) return reply.code(404).send({code:'CONVERSATION_NOT_FOUND'}); const result=await db.query(`INSERT INTO messages(tenant_id,conversation_id,sender_id,body) VALUES($1,$2,$3,$4) RETURNING id,body,sender_id AS "senderId",created_at AS "createdAt"`,[request.user.tenantId,request.params.id,request.user.sub,request.body.body.trim()]); return reply.code(201).send({data:result.rows[0]}); });

  app.setErrorHandler((error, request, reply) => {
    request.log.error(error);
    const failure = error as { validation?: unknown; code?: string; statusCode?: number };
    if (failure.validation) {
      const issue = Array.isArray(failure.validation) ? failure.validation[0] as { instancePath?: string; params?: { missingProperty?: string } } : undefined;
      const field = issue?.instancePath?.split('/').filter(Boolean).at(-1) ?? issue?.params?.missingProperty;
      const messages: Record<string, string> = {
        code: 'الرمز يقبل حروفًا إنجليزية وأرقامًا وشرطة فقط',
        phone: 'رقم الهاتف غير صحيح',
        startTime: 'وقت بداية الدوام غير صحيح',
        endTime: 'وقت نهاية الدوام غير صحيح',
        name: 'الاسم غير صحيح أو قصير جدًا',
        address: 'العنوان غير صحيح أو قصير جدًا',
      };
      return reply.code(400).send({ code: 'VALIDATION_ERROR', message: field ? (messages[field] ?? `قيمة الحقل ${field} غير صحيحة`) : 'بيانات الطلب غير صحيحة', details: failure.validation });
    }
    if (failure.code === '23505') return reply.code(409).send({ code: 'DUPLICATE_RECORD', message: 'السجل موجود بالفعل' });
    const status = failure.statusCode && failure.statusCode < 500 ? failure.statusCode : 500;
    return reply.code(status).send({ code: 'INTERNAL_ERROR', message: 'حدث خطأ غير متوقع' });
  });
  app.addHook('onClose', async () => { await db.end(); });
  return app;
}

function normalizePhone(phone: string) { return phone.replace(/[\s()-]/g, ''); }
function normalizeCode(code: string) { return code.trim().toLowerCase().replace(/['’]/g, '').replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '').replace(/-+/g, '-').replace(/^-|-$/g, ''); }
function hashToken(token: string) { return createHash('sha256').update(token).digest('hex'); }
function parentOnly(authenticate: (request: FastifyRequest) => Promise<void>) { return async (request: FastifyRequest, reply: FastifyReply) => { await authenticate(request); if (request.user.role !== 'parent') return reply.code(403).send({ code: 'PARENT_ONLY' }); }; }
function supervisorOnly(authenticate: (request: FastifyRequest) => Promise<void>) { return async (request: FastifyRequest, reply: FastifyReply) => { await authenticate(request); if (request.user.role !== 'supervisor') return reply.code(403).send({ code: 'SUPERVISOR_ONLY', message: 'هذه الخدمة متاحة للمشرف فقط' }); }; }
function platformOnly(authenticate: (request: FastifyRequest) => Promise<void>, db: Database) { return async (request: FastifyRequest, reply: FastifyReply) => { await authenticate(request); const platformAdmin = await db.query('SELECT 1 FROM platform_admins WHERE user_id=$1', [request.user.sub]); if (!platformAdmin.rowCount) return reply.code(403).send({ code: 'PLATFORM_ADMIN_ONLY', message: 'هذه الخدمة متاحة لإدارة المنصة فقط' }); }; }
function permissionOnly(authenticate: (request: FastifyRequest) => Promise<void>, db: Database, permission: string) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    await authenticate(request);
    const allowed = await db.query(`SELECT 1 FROM user_role_scopes urs JOIN role_permissions rp ON rp.role_key=urs.role_key WHERE urs.tenant_id=$1 AND urs.user_id=$2 AND rp.permission_key=$3 AND urs.valid_from<=now() AND (urs.valid_to IS NULL OR urs.valid_to>now()) LIMIT 1`, [request.user.tenantId, request.user.sub, permission]);
    if (!allowed.rowCount) return reply.code(403).send({ code: 'PERMISSION_DENIED', message: 'ليس لديك صلاحية لتنفيذ هذا الإجراء' });
  };
}
async function permissionScopes(db: Database, userId: string, tenantId: string, permission: string) {
  const result = await db.query<{ unit_id: string | null }>(`SELECT DISTINCT urs.unit_id FROM user_role_scopes urs JOIN role_permissions rp ON rp.role_key=urs.role_key WHERE urs.tenant_id=$1 AND urs.user_id=$2 AND rp.permission_key=$3 AND urs.valid_from<=now() AND (urs.valid_to IS NULL OR urs.valid_to>now())`, [tenantId,userId,permission]);
  return result.rows.map((row) => row.unit_id);
}
async function unitWithinScopes(db: Database, tenantId: string, unitId: string, scopes: string[]) {
  if (!scopes.length) return false;
  const result = await db.query(`WITH RECURSIVE allowed AS (SELECT id FROM organization_units WHERE tenant_id=$1 AND id=ANY($2::uuid[]) UNION ALL SELECT child.id FROM organization_units child JOIN allowed parent ON child.parent_id=parent.id WHERE child.tenant_id=$1) SELECT 1 FROM allowed WHERE id=$3 LIMIT 1`, [tenantId,scopes,unitId]);
  return Boolean(result.rowCount);
}
async function schoolWithinScopes(db: Database, tenantId: string, schoolId: string, scopes: Array<string | null>) {
  if (scopes.includes(null)) return Boolean((await db.query(`SELECT 1 FROM schools WHERE tenant_id=$1 AND id=$2 LIMIT 1`, [tenantId,schoolId])).rowCount);
  const scopedUnits = scopes.filter((scope): scope is string => scope !== null);
  if (!scopedUnits.length) return false;
  const result = await db.query(`WITH RECURSIVE allowed AS (SELECT id FROM organization_units WHERE tenant_id=$1 AND id=ANY($2::uuid[]) UNION ALL SELECT child.id FROM organization_units child JOIN allowed parent ON child.parent_id=parent.id WHERE child.tenant_id=$1) SELECT 1 FROM schools WHERE tenant_id=$1 AND id=$3 AND unit_id IN (SELECT id FROM allowed) LIMIT 1`, [tenantId,scopedUnits,schoolId]);
  return Boolean(result.rowCount);
}
async function userWithinScopes(db: Database, tenantId: string, userId: string, scopes: Array<string | null>) {
  if (scopes.includes(null)) return Boolean((await db.query(`SELECT 1 FROM users WHERE tenant_id=$1 AND id=$2 LIMIT 1`, [tenantId,userId])).rowCount);
  const scopedUnits = scopes.filter((scope): scope is string => scope !== null);
  if (!scopedUnits.length) return false;
  const result = await db.query(`WITH RECURSIVE allowed AS (SELECT id FROM organization_units WHERE tenant_id=$1 AND id=ANY($2::uuid[]) UNION ALL SELECT child.id FROM organization_units child JOIN allowed parent ON child.parent_id=parent.id WHERE child.tenant_id=$1), visible_schools AS (SELECT id FROM schools WHERE tenant_id=$1 AND unit_id IN (SELECT id FROM allowed)) SELECT 1 FROM users u WHERE u.tenant_id=$1 AND u.id=$3 AND (u.school_id IN (SELECT id FROM visible_schools) OR EXISTS(SELECT 1 FROM user_role_scopes urs WHERE urs.tenant_id=u.tenant_id AND urs.user_id=u.id AND urs.unit_id IN (SELECT id FROM allowed))) LIMIT 1`, [tenantId,scopedUnits,userId]);
  return Boolean(result.rowCount);
}
function validChildTypes(parent: UnitType): UnitType[] {
  if (parent === 'organization') return ['branch','school','campus','transport_center'];
  if (parent === 'branch') return ['school','campus','transport_center'];
  if (parent === 'school') return ['campus','transport_center'];
  return [];
}
function childRows(db: Database, parentId: string) { return db.query(`SELECT c.id,c.name,c.grade,c.classroom,c.emoji,c.status,c.home_latitude AS "homeLatitude",c.home_longitude AS "homeLongitude",v.id AS "vehicleId",v.number AS bus,v.plate FROM children c LEFT JOIN vehicles v ON v.id=c.vehicle_id WHERE c.parent_id=$1 ORDER BY c.created_at`, [parentId]); }
async function ownsChild(db: Database,parentId:string,childId:string){return Boolean((await db.query('SELECT 1 FROM children WHERE id=$1 AND parent_id=$2',[childId,parentId])).rowCount);}
async function supervisesVehicle(db: Database,supervisorId:string,vehicleId:string,direction:'go'|'return'){return Boolean((await db.query('SELECT 1 FROM supervisor_vehicles WHERE supervisor_id=$1 AND vehicle_id=$2 AND direction=$3',[supervisorId,vehicleId,direction])).rowCount);}
async function isMember(db: Database,userId:string,conversationId:string){return Boolean((await db.query('SELECT 1 FROM conversation_members WHERE conversation_id=$1 AND user_id=$2',[conversationId,userId])).rowCount);}
