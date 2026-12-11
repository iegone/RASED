ALTER TABLE children
  ADD COLUMN active boolean NOT NULL DEFAULT true,
  ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE vehicles
  ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now();

CREATE INDEX children_tenant_school_active_idx ON children(tenant_id,school_id,active);
CREATE INDEX vehicles_tenant_school_active_idx ON vehicles(tenant_id,school_id,active);
CREATE INDEX supervisor_vehicles_tenant_vehicle_idx ON supervisor_vehicles(tenant_id,vehicle_id);
