import { readFileSync } from 'node:fs';

function value(name: string, fallback?: string): string {
  const file = process.env[`${name}_FILE`];
  if (file) return readFileSync(file, 'utf8').trim();
  const direct = process.env[name] ?? fallback;
  if (!direct) throw new Error(`Missing required configuration: ${name}`);
  return direct;
}

export type AppConfig = ReturnType<typeof loadConfig>;

export function loadConfig() {
  const port = Number(value('PORT', '3000'));
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT must be a valid TCP port.');
  return {
    port,
    host: value('HOST', '0.0.0.0'),
    database: {
      host: value('DATABASE_HOST', '127.0.0.1'), port: Number(value('DATABASE_PORT', '5432')),
      database: value('DATABASE_NAME', 'omanbus'), user: value('DATABASE_USER', 'omanbus'), password: value('DATABASE_PASSWORD'),
    },
    jwtSecret: value('JWT_SECRET'), refreshSecret: value('REFRESH_SECRET'),
    seedParentPhone: value('SEED_PARENT_PHONE', '+96890000000'), seedParentPassword: value('SEED_PARENT_PASSWORD'),
    corsOrigins: value('CORS_ORIGINS', '').split(',').map((origin) => origin.trim()).filter(Boolean),
  };
}
