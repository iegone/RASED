import { readFileSync } from 'node:fs';
import bcrypt from 'bcryptjs';
import pg from 'pg';

const phone = process.env.ADMIN_PHONE?.replace(/[\s()-]/g, '');
const name = process.env.ADMIN_NAME?.trim() || 'مدير RASED';
const password = process.env.ADMIN_PASSWORD;
const tenantCode = process.env.TENANT_CODE || 'rased-pilot';
if (!phone || !password || password.length < 16) throw new Error('ADMIN_PHONE and a strong ADMIN_PASSWORD are required');

const databasePassword = process.env.DATABASE_PASSWORD_FILE
  ? readFileSync(process.env.DATABASE_PASSWORD_FILE, 'utf8').trim()
  : process.env.DATABASE_PASSWORD;
const pool = new pg.Pool({
  host: process.env.DATABASE_HOST,
  port: Number(process.env.DATABASE_PORT || 5432),
  database: process.env.DATABASE_NAME,
  user: process.env.DATABASE_USER,
  password: databasePassword,
});

const client = await pool.connect();
try {
  await client.query('BEGIN');
  const tenant = await client.query('SELECT id FROM tenants WHERE code=$1 AND status=$2', [tenantCode, 'active']);
  if (!tenant.rows[0]) throw new Error(`Active tenant not found: ${tenantCode}`);
  const passwordHash = await bcrypt.hash(password, 12);
  const user = await client.query(`
    INSERT INTO users(tenant_id,school_id,role,name,phone,password_hash)
    VALUES($1,NULL,'admin',$2,$3,$4)
    ON CONFLICT(phone) DO UPDATE SET tenant_id=EXCLUDED.tenant_id,school_id=NULL,role='admin',name=EXCLUDED.name,password_hash=EXCLUDED.password_hash,active=true,updated_at=now()
    RETURNING id,tenant_id,name,phone
  `, [tenant.rows[0].id, name, phone, passwordHash]);
  await client.query(`
    INSERT INTO user_role_scopes(tenant_id,user_id,role_key,unit_id)
    VALUES($1,$2,'tenant_admin',NULL)
    ON CONFLICT DO NOTHING
  `, [user.rows[0].tenant_id, user.rows[0].id]);
  await client.query('COMMIT');
  console.log(JSON.stringify({ created: true, user: user.rows[0], role: 'tenant_admin' }));
} catch (error) {
  await client.query('ROLLBACK');
  throw error;
} finally {
  client.release();
  await pool.end();
}
