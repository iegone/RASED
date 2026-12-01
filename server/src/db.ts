import { readdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import pg from 'pg';
import type { AppConfig } from './config.js';

const { Pool } = pg;
export type Database = InstanceType<typeof Pool>;

export function createDatabase(config: AppConfig): Database { return new Pool({ ...config.database, max: 10, idleTimeoutMillis: 30_000 }); }

export async function migrate(db: Database) {
  await db.query('CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())');
  const directory = resolve(process.cwd(), 'migrations');
  const migrations = (await readdir(directory)).filter((name) => /^\d+_.+\.sql$/.test(name)).sort();
  for (const name of migrations) {
    const exists = await db.query<{ name: string }>('SELECT name FROM schema_migrations WHERE name=$1', [name]);
    if (exists.rowCount) continue;
    const sql = await readFile(resolve(directory, name), 'utf8');
    const client = await db.connect();
    try { await client.query('BEGIN'); await client.query(sql); await client.query('INSERT INTO schema_migrations(name) VALUES($1)', [name]); await client.query('COMMIT'); }
    catch (error) { await client.query('ROLLBACK'); throw error; }
    finally { client.release(); }
  }
}
