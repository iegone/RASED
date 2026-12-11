import { buildApp } from './app.js';
import { loadConfig } from './config.js';
import { createDatabase, migrate } from './db.js';
import { seed } from './seed.js';

const config = loadConfig();
const db = createDatabase(config);
await migrate(db);
if (process.env.SEED_ENABLED === 'true') await seed(db, config);
const app = buildApp(config, db);

const shutdown = async (signal: string) => { app.log.info({ signal }, 'Shutting down'); await app.close(); process.exit(0); };
process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));

try { await app.listen({ port: config.port, host: config.host }); }
catch (error) { app.log.error(error); await app.close(); process.exit(1); }
