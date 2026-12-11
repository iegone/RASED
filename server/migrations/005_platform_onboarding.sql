ALTER TABLE tenants
  ADD COLUMN is_platform boolean NOT NULL DEFAULT false,
  ADD COLUMN onboarding_status text NOT NULL DEFAULT 'pending' CHECK(onboarding_status IN ('pending','in_progress','completed')),
  ADD COLUMN structure_type text CHECK(structure_type IN ('standalone_school','organization','transport_provider','custom'));

CREATE TABLE platform_admins (
  user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO platform_admins(user_id)
SELECT id FROM users WHERE role='admin'
ON CONFLICT DO NOTHING;

UPDATE tenants t
SET is_platform=true,onboarding_status='completed'
WHERE EXISTS (
  SELECT 1 FROM users u JOIN platform_admins pa ON pa.user_id=u.id WHERE u.tenant_id=t.id
);

UPDATE tenants SET onboarding_status='completed' WHERE onboarding_status='pending' AND EXISTS (
  SELECT 1 FROM organization_units ou WHERE ou.tenant_id=tenants.id
);

CREATE TABLE platform_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  platform_admin_id uuid NOT NULL REFERENCES platform_admins(user_id),
  action text NOT NULL,
  tenant_id uuid REFERENCES tenants(id),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX platform_audit_logs_created_idx ON platform_audit_logs(created_at DESC);
