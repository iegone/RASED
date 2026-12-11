ALTER TABLE schools
  ADD COLUMN status text NOT NULL DEFAULT 'active' CHECK(status IN ('active','suspended','archived')),
  ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now();

CREATE INDEX schools_tenant_status_idx ON schools(tenant_id,status);
