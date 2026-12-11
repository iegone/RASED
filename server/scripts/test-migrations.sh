#!/usr/bin/env sh
set -eu

container_name="rased-migration-test"
cleanup() { docker rm -f "$container_name" >/dev/null 2>&1 || true; }
trap cleanup EXIT INT TERM
cleanup

docker run -d --name "$container_name" -e POSTGRES_PASSWORD=rased_migration_test postgres:17-alpine >/dev/null
attempt=0
until docker exec "$container_name" psql -U postgres -d postgres -Atc 'SELECT 1' >/dev/null 2>&1; do
  attempt=$((attempt + 1))
  [ "$attempt" -lt 30 ] || { echo "PostgreSQL test container did not become ready"; exit 1; }
  sleep 1
done

docker exec "$container_name" createdb -U postgres fresh
docker exec "$container_name" createdb -U postgres upgrade

docker exec -i "$container_name" psql -v ON_ERROR_STOP=1 -U postgres -d fresh < migrations/001_initial.sql >/dev/null
docker exec -i "$container_name" psql -v ON_ERROR_STOP=1 -U postgres -d fresh < migrations/002_multi_tenant_foundation.sql >/dev/null
docker exec -i "$container_name" psql -v ON_ERROR_STOP=1 -U postgres -d fresh < migrations/003_admin_master_data.sql >/dev/null
docker exec -i "$container_name" psql -v ON_ERROR_STOP=1 -U postgres -d fresh < migrations/004_operational_master_data.sql >/dev/null

docker exec -i "$container_name" psql -v ON_ERROR_STOP=1 -U postgres -d upgrade < migrations/001_initial.sql >/dev/null
docker exec -i "$container_name" psql -v ON_ERROR_STOP=1 -U postgres -d upgrade < test/fixtures/legacy_minimal.sql >/dev/null
docker exec -i "$container_name" psql -v ON_ERROR_STOP=1 -U postgres -d upgrade < migrations/002_multi_tenant_foundation.sql >/dev/null
docker exec -i "$container_name" psql -v ON_ERROR_STOP=1 -U postgres -d upgrade < migrations/003_admin_master_data.sql >/dev/null
docker exec -i "$container_name" psql -v ON_ERROR_STOP=1 -U postgres -d upgrade < migrations/004_operational_master_data.sql >/dev/null

fresh_result="$(docker exec "$container_name" psql -U postgres -d fresh -Atc "SELECT count(*)||':'||(SELECT count(*) FROM roles) FROM tenants")"
upgrade_result="$(docker exec "$container_name" psql -U postgres -d upgrade -Atc "SELECT (SELECT count(*) FROM schools)||':'||(SELECT count(*) FROM organization_units)||':'||(SELECT count(*) FROM user_role_scopes)||':'||(SELECT count(*) FROM users WHERE tenant_id IS NULL)")"
school_columns="$(docker exec "$container_name" psql -U postgres -d fresh -Atc "SELECT count(*) FROM information_schema.columns WHERE table_name='schools' AND column_name IN ('status','updated_at')")"
operations_columns="$(docker exec "$container_name" psql -U postgres -d fresh -Atc "SELECT count(*) FROM information_schema.columns WHERE (table_name='children' AND column_name IN ('active','updated_at')) OR (table_name='vehicles' AND column_name='updated_at')")"

[ "$fresh_result" = "1:10" ] || { echo "Unexpected fresh migration result: $fresh_result"; exit 1; }
[ "$upgrade_result" = "1:1:1:0" ] || { echo "Unexpected upgrade migration result: $upgrade_result"; exit 1; }
[ "$school_columns" = "2" ] || { echo "Admin school migration columns are missing: $school_columns"; exit 1; }
[ "$operations_columns" = "3" ] || { echo "Operational migration columns are missing: $operations_columns"; exit 1; }
echo "Migration tests passed (fresh=$fresh_result upgrade=$upgrade_result school_columns=$school_columns operations_columns=$operations_columns)"
