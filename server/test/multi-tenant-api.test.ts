import assert from 'node:assert/strict';
import test from 'node:test';
import { buildApp } from '../src/app.js';
import type { AppConfig } from '../src/config.js';
import type { Database } from '../src/db.js';

const config = {
  port: 3000,
  host: '127.0.0.1',
  database: { host: '127.0.0.1', port: 5432, database: 'test', user: 'test', password: 'test' },
  jwtSecret: 'test-jwt-secret-that-is-long-enough',
  refreshSecret: 'test-refresh-secret-that-is-long-enough',
  seedParentPhone: '+96890000000',
  seedParentPassword: 'test-password',
  corsOrigins: [],
} satisfies AppConfig;

function fakeDatabase(scope: string | null = null): Database {
  return {
    async query(text: string, params?: unknown[]) {
      if (text.includes('SELECT 1 FROM user_role_scopes')) {
        const allowed = params?.[1] !== 'parent-user';
        return { rows: allowed ? [{ '?column?': 1 }] : [], rowCount: allowed ? 1 : 0 };
      }
      if (text.includes('SELECT DISTINCT urs.unit_id')) return { rows: [{ unit_id: scope }], rowCount: 1 };
      if (text.includes('FROM tenants WHERE id=')) return { rows: [{ id: 'tenant-1', code: 'test', name: 'Test Tenant', status: 'active' }], rowCount: 1 };
      if (text.includes('FROM organization_units WHERE tenant_id=') && text.includes('ORDER BY name')) return { rows: [{ id: 'unit-1', parentId: null, type: 'school', code: 'school-1', name: 'School 1', status: 'active' }], rowCount: 1 };
      if (text.includes('INSERT INTO organization_units')) return { rows: [{ id: 'unit-new', parentId: null, type: params?.[2], code: params?.[3], name: params?.[4], status: 'active' }], rowCount: 1 };
      if (text.includes('UPDATE organization_units SET code=')) return { rows: [{ id: params?.[4], code: params?.[0], name: params?.[1], status: params?.[2] }], rowCount: 1 };
      if (text.includes('FROM schools s JOIN organization_units ou')) return { rows: [{ id: 'school-1', unitId: 'unit-1', code: 'school-1', name: 'School 1', address: 'Muscat', status: 'active' }], rowCount: 1 };
      if (text.includes('SELECT 1 FROM users WHERE tenant_id=')) return { rows: [{ '?column?': 1 }], rowCount: 1 };
      if (text.includes("UPDATE users SET active=false")) return { rows: [{ id: params?.[1] }], rowCount: 1 };
      if (text.includes('UPDATE sessions SET revoked_at=now()')) return { rows: [], rowCount: 1 };
      if (text.includes('AS "unitCount"')) return { rows: [{ unitCount: 2, schoolCount: 1, userCount: 4, studentCount: 8, vehicleCount: 2, activeTripCount: 1 }], rowCount: 1 };
      if (text.includes('FROM users u') && text.includes('jsonb_agg')) return { rows: [{ id: 'admin-user', name: 'Admin', phone: '+96890000000', active: true, roles: [{ role: 'tenant_admin', unitId: null }] }], rowCount: 1 };
      if (text.includes('FROM children c JOIN schools s')) return { rows: [{ id: 'student-1', name: 'Student 1', schoolId: 'school-1', schoolName: 'School 1', parentName: 'Parent 1', active: true }], rowCount: 1 };
      if (text.includes('FROM vehicles v JOIN schools s')) return { rows: [{ id: 'vehicle-1', number: 'B-1', schoolId: 'school-1', schoolName: 'School 1', active: true, supervisors: [] }], rowCount: 1 };
      if (text.includes('FROM trips t JOIN schools s')) return { rows: [{ id: 'trip-1', vehicleNumber: 'B-1', direction: 'go', status: 'scheduled' }], rowCount: 1 };
      throw new Error(`Unexpected test query: ${text}`);
    },
    async end() {},
  } as unknown as Database;
}

async function tokenFor(app: ReturnType<typeof buildApp>, sub: string, role: 'admin' | 'parent' | 'supervisor') {
  await app.ready();
  return app.jwt.sign({ sub, role, tenantId: 'tenant-1', schoolId: null, sessionId: 'session-1' });
}

test('tenant admin can read its tenant and organization units', async () => {
  const app = buildApp(config, fakeDatabase());
  const token = await tokenFor(app, 'admin-user', 'admin');
  const tenant = await app.inject({ method: 'GET', url: '/api/v1/admin/tenant', headers: { authorization: `Bearer ${token}` } });
  const units = await app.inject({ method: 'GET', url: '/api/v1/admin/organization-units', headers: { authorization: `Bearer ${token}` } });
  assert.equal(tenant.statusCode, 200);
  assert.equal(units.statusCode, 200);
  assert.equal(units.json().data[0].code, 'school-1');
  await app.close();
});

test('parent cannot access administration routes', async () => {
  const app = buildApp(config, fakeDatabase());
  const token = await tokenFor(app, 'parent-user', 'parent');
  const response = await app.inject({ method: 'GET', url: '/api/v1/admin/tenant', headers: { authorization: `Bearer ${token}` } });
  assert.equal(response.statusCode, 403);
  assert.equal(response.json().code, 'PERMISSION_DENIED');
  await app.close();
});

test('tenant admin can create a root school unit', async () => {
  const app = buildApp(config, fakeDatabase());
  const token = await tokenFor(app, 'admin-user', 'admin');
  const response = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/organization-units',
    headers: { authorization: `Bearer ${token}` },
    payload: { type: 'school', code: 'school-new', name: 'New School' },
  });
  assert.equal(response.statusCode, 201);
  assert.equal(response.json().data.code, 'school-new');
  await app.close();
});

test('technical codes are normalized before storage', async () => {
  const app = buildApp(config, fakeDatabase());
  const token = await tokenFor(app, 'admin-user', 'admin');
  const response = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/organization-units',
    headers: { authorization: `Bearer ${token}` },
    payload: { type: 'organization', code: "A'Soud Global", name: 'A Soud Global' },
  });
  assert.equal(response.statusCode, 201);
  assert.equal(response.json().data.code, 'asoud-global');
  await app.close();
});

test('tenant admin dashboard and users are tenant scoped', async () => {
  const app = buildApp(config, fakeDatabase());
  const token = await tokenFor(app, 'admin-user', 'admin');
  const dashboard = await app.inject({ method: 'GET', url: '/api/v1/admin/dashboard', headers: { authorization: `Bearer ${token}` } });
  const users = await app.inject({ method: 'GET', url: '/api/v1/admin/users', headers: { authorization: `Bearer ${token}` } });
  assert.equal(dashboard.statusCode, 200);
  assert.equal(dashboard.json().data.studentCount, 8);
  assert.equal(users.statusCode, 200);
  assert.equal(users.json().data[0].roles[0].role, 'tenant_admin');
  await app.close();
});

test('tenant admin can list schools and update an organization unit', async () => {
  const app = buildApp(config, fakeDatabase());
  const token = await tokenFor(app, 'admin-user', 'admin');
  const schools = await app.inject({ method: 'GET', url: '/api/v1/admin/schools', headers: { authorization: `Bearer ${token}` } });
  const updated = await app.inject({ method: 'PATCH', url: '/api/v1/admin/organization-units/11111111-1111-4111-8111-111111111111', headers: { authorization: `Bearer ${token}` }, payload: { code: 'muscat-branch', name: 'Muscat Branch', status: 'active' } });
  assert.equal(schools.statusCode, 200);
  assert.equal(schools.json().data[0].address, 'Muscat');
  assert.equal(updated.statusCode, 200);
  assert.equal(updated.json().data.code, 'muscat-branch');
  await app.close();
});

test('deleting a user is a soft deactivation and current user is protected', async () => {
  const app = buildApp(config, fakeDatabase());
  const token = await tokenFor(app, 'admin-user', 'admin');
  const deactivated = await app.inject({ method: 'DELETE', url: '/api/v1/admin/users/22222222-2222-4222-8222-222222222222', headers: { authorization: `Bearer ${token}` } });
  assert.equal(deactivated.statusCode, 204);
  await app.close();

  const selfApp = buildApp(config, fakeDatabase());
  const selfId = '33333333-3333-4333-8333-333333333333';
  const selfToken = await tokenFor(selfApp, selfId, 'admin');
  const rejected = await selfApp.inject({ method: 'DELETE', url: `/api/v1/admin/users/${selfId}`, headers: { authorization: `Bearer ${selfToken}` } });
  assert.equal(rejected.statusCode, 409);
  assert.equal(rejected.json().code, 'SELF_DEACTIVATION_DENIED');
  await selfApp.close();
});

test('tenant admin can read students, fleet and scheduled trips', async () => {
  const app = buildApp(config, fakeDatabase());
  const token = await tokenFor(app, 'admin-user', 'admin');
  const headers = { authorization: `Bearer ${token}` };
  const [students, vehicles, trips] = await Promise.all([
    app.inject({ method: 'GET', url: '/api/v1/admin/students', headers }),
    app.inject({ method: 'GET', url: '/api/v1/admin/vehicles', headers }),
    app.inject({ method: 'GET', url: '/api/v1/admin/trips', headers }),
  ]);
  assert.equal(students.statusCode, 200);
  assert.equal(students.json().data[0].name, 'Student 1');
  assert.equal(vehicles.statusCode, 200);
  assert.equal(vehicles.json().data[0].number, 'B-1');
  assert.equal(trips.statusCode, 200);
  assert.equal(trips.json().data[0].status, 'scheduled');
  await app.close();
});

function supervisorTransitionDatabase(currentStatus: 'waiting' | 'boarded' | 'dropped' | 'absent', writes: string[] = []): Database {
  return {
    async query(text: string) {
      if (text.includes('SELECT direction FROM trips')) return { rows: [{ direction: 'go' }], rowCount: 1 };
      if (text.includes(`COALESCE(tc.status,'waiting') AS "tripStatus"`)) return { rows: [{ parent_id: 'parent-1', name: 'Student 1', tripStatus: currentStatus }], rowCount: 1 };
      if (text.includes('INSERT INTO trip_children')) { writes.push('trip-child'); return { rows: [], rowCount: 1 }; }
      if (text.includes('UPDATE children SET status=')) { writes.push('child'); return { rows: [], rowCount: 1 }; }
      if (text.includes('INSERT INTO alerts')) { writes.push('alert'); return { rows: [], rowCount: 1 }; }
      throw new Error(`Unexpected test query: ${text}`);
    },
    async end() {},
  } as unknown as Database;
}

test('supervisor cannot drop a student before boarding', async () => {
  const writes: string[] = [];
  const app = buildApp(config, supervisorTransitionDatabase('waiting', writes));
  const token = await tokenFor(app, 'supervisor-1', 'supervisor');
  const response = await app.inject({
    method: 'POST',
    url: '/api/v1/supervisor/trips/11111111-1111-4111-8111-111111111111/children/22222222-2222-4222-8222-222222222222/status',
    headers: { authorization: `Bearer ${token}` },
    payload: { status: 'dropped' },
  });
  assert.equal(response.statusCode, 409);
  assert.equal(response.json().code, 'INVALID_STUDENT_STATUS_TRANSITION');
  assert.deepEqual(writes, []);
  await app.close();
});

test('supervisor boarding transition updates the trip, child and parent alert', async () => {
  const writes: string[] = [];
  const app = buildApp(config, supervisorTransitionDatabase('waiting', writes));
  const token = await tokenFor(app, 'supervisor-1', 'supervisor');
  const response = await app.inject({
    method: 'POST',
    url: '/api/v1/supervisor/trips/11111111-1111-4111-8111-111111111111/children/22222222-2222-4222-8222-222222222222/status',
    headers: { authorization: `Bearer ${token}` },
    payload: { status: 'boarded' },
  });
  assert.equal(response.statusCode, 200);
  assert.deepEqual(writes, ['trip-child', 'child', 'alert']);
  await app.close();
});
