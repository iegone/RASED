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
        const allowed = params?.[1] === 'admin-user';
        return { rows: allowed ? [{ '?column?': 1 }] : [], rowCount: allowed ? 1 : 0 };
      }
      if (text.includes('SELECT DISTINCT urs.unit_id')) return { rows: [{ unit_id: scope }], rowCount: 1 };
      if (text.includes('FROM tenants WHERE id=')) return { rows: [{ id: 'tenant-1', code: 'test', name: 'Test Tenant', status: 'active' }], rowCount: 1 };
      if (text.includes('FROM organization_units WHERE tenant_id=') && text.includes('ORDER BY name')) return { rows: [{ id: 'unit-1', parentId: null, type: 'school', code: 'school-1', name: 'School 1', status: 'active' }], rowCount: 1 };
      if (text.includes('INSERT INTO organization_units')) return { rows: [{ id: 'unit-new', parentId: null, type: params?.[2], code: params?.[3], name: params?.[4], status: 'active' }], rowCount: 1 };
      throw new Error(`Unexpected test query: ${text}`);
    },
    async end() {},
  } as unknown as Database;
}

async function tokenFor(app: ReturnType<typeof buildApp>, sub: string, role: 'admin' | 'parent') {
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
