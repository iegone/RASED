# RASED API

Fastify 5 + PostgreSQL backend for the RASED mobile applications.

## Production deployment

- Installation directory: `/opt/omanbus`
- API origin: `http://127.0.0.1:8092`
- Public URL: `https://omanbus-api.iegone.com`
- Cloudflare tunnel: `omanbus` (`4206974e-2a31-4742-8fc0-2e893084eb90`)
- Cloudflare service: `omanbus-cloudflared.service`
- PostgreSQL is available only on the private Compose network.

The API and database run as the Compose project `omanbus`. Useful commands:

```bash
cd /opt/omanbus
docker compose ps
docker compose logs -f api
docker compose up -d --build
curl -fsS http://127.0.0.1:8092/health
```

## Tenant administrator bootstrap

Create or rotate a tenant administrator from the server without placing credentials in source control:

```bash
ADMIN_PHONE="+968..." \
ADMIN_NAME="Tenant administrator" \
ADMIN_PASSWORD="a-long-random-password" \
TENANT_CODE="rased-pilot" \
docker compose exec -T \
  -e ADMIN_PHONE -e ADMIN_NAME -e ADMIN_PASSWORD -e TENANT_CODE \
  api node --input-type=module < scripts/create-tenant-admin.mjs
```

Keep the password in the server secrets directory and never in an `EXPO_PUBLIC_` variable.

## Secrets

Run `scripts/create-secrets.sh` once before the first start. Secret files are kept in `server/secrets/`, ignored by Git, and mounted under `/run/secrets/` in the containers.

The initial parent phone is configured as `+96890000000`. Its generated password is stored in `secrets/seed_parent_password.txt`; it is not committed or exposed to the mobile bundle.

## Backups

`scripts/backup.sh` creates a compressed PostgreSQL dump and retains 14 days by default. The production backup directory is `/opt/omanbus/backups`; the directory is mode `700` and dumps are mode `600`.

Production uses `omanbus-backup.timer` to run it daily at 02:30 server time, with up to ten minutes of randomized delay. Check it with:

```bash
systemctl status omanbus-backup.timer
systemctl list-timers omanbus-backup.timer
```

## API groups

- `/health`
- `/api/v1/auth/*`
- `/api/v1/me`
- `/api/v1/parent/*`
- `/api/v1/chat/*`

Access tokens expire after 15 minutes. Refresh tokens are opaque, hashed in PostgreSQL, rotated on use, and expire after 30 days.
