CREATE TABLE tenants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE CHECK(code ~ '^[a-z0-9][a-z0-9-]{1,62}$'),
  name text NOT NULL CHECK(char_length(name) BETWEEN 2 AND 160),
  status text NOT NULL DEFAULT 'active' CHECK(status IN ('active','suspended','archived')),
  timezone text NOT NULL DEFAULT 'Asia/Muscat',
  locale text NOT NULL DEFAULT 'ar',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO tenants(code,name) VALUES('rased-pilot','RASED Pilot') ON CONFLICT(code) DO NOTHING;

CREATE TABLE organization_units (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  parent_id uuid,
  type text NOT NULL CHECK(type IN ('organization','branch','school','campus','transport_center')),
  code text NOT NULL CHECK(code ~ '^[a-z0-9][a-z0-9-]{1,62}$'),
  name text NOT NULL CHECK(char_length(name) BETWEEN 2 AND 160),
  status text NOT NULL DEFAULT 'active' CHECK(status IN ('active','suspended','archived')),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb CHECK(jsonb_typeof(metadata)='object'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(tenant_id,id),
  UNIQUE(tenant_id,code),
  FOREIGN KEY(tenant_id,parent_id) REFERENCES organization_units(tenant_id,id)
);

ALTER TABLE schools ADD COLUMN tenant_id uuid REFERENCES tenants(id);
ALTER TABLE schools ADD COLUMN unit_id uuid;
ALTER TABLE users ADD COLUMN tenant_id uuid REFERENCES tenants(id);
ALTER TABLE sessions ADD COLUMN tenant_id uuid REFERENCES tenants(id);
ALTER TABLE vehicles ADD COLUMN tenant_id uuid REFERENCES tenants(id);
ALTER TABLE children ADD COLUMN tenant_id uuid REFERENCES tenants(id);
ALTER TABLE supervisor_vehicles ADD COLUMN tenant_id uuid REFERENCES tenants(id);
ALTER TABLE trips ADD COLUMN tenant_id uuid REFERENCES tenants(id);
ALTER TABLE trip_children ADD COLUMN tenant_id uuid REFERENCES tenants(id);
ALTER TABLE alerts ADD COLUMN tenant_id uuid REFERENCES tenants(id);
ALTER TABLE absences ADD COLUMN tenant_id uuid REFERENCES tenants(id);
ALTER TABLE permissions ADD COLUMN tenant_id uuid REFERENCES tenants(id);
ALTER TABLE conversations ADD COLUMN tenant_id uuid REFERENCES tenants(id);
ALTER TABLE conversation_members ADD COLUMN tenant_id uuid REFERENCES tenants(id);
ALTER TABLE messages ADD COLUMN tenant_id uuid REFERENCES tenants(id);

UPDATE schools SET tenant_id=(SELECT id FROM tenants WHERE code='rased-pilot') WHERE tenant_id IS NULL;
INSERT INTO organization_units(tenant_id,type,code,name)
SELECT tenant_id,'school','school-'||replace(id::text,'-',''),name FROM schools
ON CONFLICT(tenant_id,code) DO NOTHING;
UPDATE schools s SET unit_id=ou.id FROM organization_units ou
WHERE ou.tenant_id=s.tenant_id AND ou.code='school-'||replace(s.id::text,'-','') AND s.unit_id IS NULL;

UPDATE users u SET tenant_id=COALESCE(s.tenant_id,(SELECT id FROM tenants WHERE code='rased-pilot')) FROM schools s WHERE u.school_id=s.id AND u.tenant_id IS NULL;
UPDATE users SET tenant_id=(SELECT id FROM tenants WHERE code='rased-pilot') WHERE tenant_id IS NULL;
UPDATE sessions x SET tenant_id=u.tenant_id FROM users u WHERE x.user_id=u.id AND x.tenant_id IS NULL;
UPDATE vehicles x SET tenant_id=s.tenant_id FROM schools s WHERE x.school_id=s.id AND x.tenant_id IS NULL;
UPDATE children x SET tenant_id=s.tenant_id FROM schools s WHERE x.school_id=s.id AND x.tenant_id IS NULL;
UPDATE supervisor_vehicles x SET tenant_id=u.tenant_id FROM users u WHERE x.supervisor_id=u.id AND x.tenant_id IS NULL;
UPDATE trips x SET tenant_id=s.tenant_id FROM schools s WHERE x.school_id=s.id AND x.tenant_id IS NULL;
UPDATE trip_children x SET tenant_id=t.tenant_id FROM trips t WHERE x.trip_id=t.id AND x.tenant_id IS NULL;
UPDATE alerts x SET tenant_id=u.tenant_id FROM users u WHERE x.user_id=u.id AND x.tenant_id IS NULL;
UPDATE absences x SET tenant_id=c.tenant_id FROM children c WHERE x.child_id=c.id AND x.tenant_id IS NULL;
UPDATE permissions x SET tenant_id=c.tenant_id FROM children c WHERE x.child_id=c.id AND x.tenant_id IS NULL;
UPDATE conversations x SET tenant_id=s.tenant_id FROM schools s WHERE x.school_id=s.id AND x.tenant_id IS NULL;
UPDATE conversation_members x SET tenant_id=c.tenant_id FROM conversations c WHERE x.conversation_id=c.id AND x.tenant_id IS NULL;
UPDATE messages x SET tenant_id=c.tenant_id FROM conversations c WHERE x.conversation_id=c.id AND x.tenant_id IS NULL;

ALTER TABLE schools ALTER COLUMN tenant_id SET NOT NULL;
ALTER TABLE schools ALTER COLUMN unit_id SET NOT NULL;
ALTER TABLE users ALTER COLUMN tenant_id SET NOT NULL;
ALTER TABLE sessions ALTER COLUMN tenant_id SET NOT NULL;
ALTER TABLE vehicles ALTER COLUMN tenant_id SET NOT NULL;
ALTER TABLE children ALTER COLUMN tenant_id SET NOT NULL;
ALTER TABLE supervisor_vehicles ALTER COLUMN tenant_id SET NOT NULL;
ALTER TABLE trips ALTER COLUMN tenant_id SET NOT NULL;
ALTER TABLE trip_children ALTER COLUMN tenant_id SET NOT NULL;
ALTER TABLE alerts ALTER COLUMN tenant_id SET NOT NULL;
ALTER TABLE absences ALTER COLUMN tenant_id SET NOT NULL;
ALTER TABLE permissions ALTER COLUMN tenant_id SET NOT NULL;
ALTER TABLE conversations ALTER COLUMN tenant_id SET NOT NULL;
ALTER TABLE conversation_members ALTER COLUMN tenant_id SET NOT NULL;
ALTER TABLE messages ALTER COLUMN tenant_id SET NOT NULL;

ALTER TABLE schools ADD CONSTRAINT schools_tenant_id_id_unique UNIQUE(tenant_id,id);
ALTER TABLE schools ADD CONSTRAINT schools_tenant_unit_fk FOREIGN KEY(tenant_id,unit_id) REFERENCES organization_units(tenant_id,id);
ALTER TABLE schools ADD CONSTRAINT schools_unit_unique UNIQUE(unit_id);
ALTER TABLE users ADD CONSTRAINT users_tenant_id_id_unique UNIQUE(tenant_id,id);
ALTER TABLE users ADD CONSTRAINT users_tenant_school_fk FOREIGN KEY(tenant_id,school_id) REFERENCES schools(tenant_id,id);
ALTER TABLE sessions ADD CONSTRAINT sessions_tenant_user_fk FOREIGN KEY(tenant_id,user_id) REFERENCES users(tenant_id,id);
ALTER TABLE vehicles ADD CONSTRAINT vehicles_tenant_id_id_unique UNIQUE(tenant_id,id);
ALTER TABLE vehicles ADD CONSTRAINT vehicles_tenant_school_fk FOREIGN KEY(tenant_id,school_id) REFERENCES schools(tenant_id,id);
ALTER TABLE children ADD CONSTRAINT children_tenant_id_id_unique UNIQUE(tenant_id,id);
ALTER TABLE children ADD CONSTRAINT children_tenant_school_fk FOREIGN KEY(tenant_id,school_id) REFERENCES schools(tenant_id,id);
ALTER TABLE children ADD CONSTRAINT children_tenant_parent_fk FOREIGN KEY(tenant_id,parent_id) REFERENCES users(tenant_id,id);
ALTER TABLE children ADD CONSTRAINT children_tenant_vehicle_fk FOREIGN KEY(tenant_id,vehicle_id) REFERENCES vehicles(tenant_id,id);
ALTER TABLE supervisor_vehicles ADD CONSTRAINT supervisor_vehicles_tenant_supervisor_fk FOREIGN KEY(tenant_id,supervisor_id) REFERENCES users(tenant_id,id);
ALTER TABLE supervisor_vehicles ADD CONSTRAINT supervisor_vehicles_tenant_vehicle_fk FOREIGN KEY(tenant_id,vehicle_id) REFERENCES vehicles(tenant_id,id);
ALTER TABLE trips ADD CONSTRAINT trips_tenant_id_id_unique UNIQUE(tenant_id,id);
ALTER TABLE trips ADD CONSTRAINT trips_tenant_school_fk FOREIGN KEY(tenant_id,school_id) REFERENCES schools(tenant_id,id);
ALTER TABLE trips ADD CONSTRAINT trips_tenant_vehicle_fk FOREIGN KEY(tenant_id,vehicle_id) REFERENCES vehicles(tenant_id,id);
ALTER TABLE trips ADD CONSTRAINT trips_tenant_supervisor_fk FOREIGN KEY(tenant_id,supervisor_id) REFERENCES users(tenant_id,id);
ALTER TABLE trip_children ADD CONSTRAINT trip_children_tenant_trip_fk FOREIGN KEY(tenant_id,trip_id) REFERENCES trips(tenant_id,id);
ALTER TABLE trip_children ADD CONSTRAINT trip_children_tenant_child_fk FOREIGN KEY(tenant_id,child_id) REFERENCES children(tenant_id,id);
ALTER TABLE alerts ADD CONSTRAINT alerts_tenant_user_fk FOREIGN KEY(tenant_id,user_id) REFERENCES users(tenant_id,id);
ALTER TABLE alerts ADD CONSTRAINT alerts_tenant_child_fk FOREIGN KEY(tenant_id,child_id) REFERENCES children(tenant_id,id);
ALTER TABLE absences ADD CONSTRAINT absences_tenant_child_fk FOREIGN KEY(tenant_id,child_id) REFERENCES children(tenant_id,id);
ALTER TABLE absences ADD CONSTRAINT absences_tenant_creator_fk FOREIGN KEY(tenant_id,created_by) REFERENCES users(tenant_id,id);
ALTER TABLE permissions ADD CONSTRAINT permissions_tenant_child_fk FOREIGN KEY(tenant_id,child_id) REFERENCES children(tenant_id,id);
ALTER TABLE permissions ADD CONSTRAINT permissions_tenant_creator_fk FOREIGN KEY(tenant_id,created_by) REFERENCES users(tenant_id,id);
ALTER TABLE conversations ADD CONSTRAINT conversations_tenant_id_id_unique UNIQUE(tenant_id,id);
ALTER TABLE conversations ADD CONSTRAINT conversations_tenant_school_fk FOREIGN KEY(tenant_id,school_id) REFERENCES schools(tenant_id,id);
ALTER TABLE conversation_members ADD CONSTRAINT conversation_members_tenant_conversation_fk FOREIGN KEY(tenant_id,conversation_id) REFERENCES conversations(tenant_id,id);
ALTER TABLE conversation_members ADD CONSTRAINT conversation_members_tenant_user_fk FOREIGN KEY(tenant_id,user_id) REFERENCES users(tenant_id,id);
ALTER TABLE messages ADD CONSTRAINT messages_tenant_conversation_fk FOREIGN KEY(tenant_id,conversation_id) REFERENCES conversations(tenant_id,id);
ALTER TABLE messages ADD CONSTRAINT messages_tenant_sender_fk FOREIGN KEY(tenant_id,sender_id) REFERENCES users(tenant_id,id);

CREATE TABLE roles (
  key text PRIMARY KEY,
  name_ar text NOT NULL,
  name_en text NOT NULL
);
CREATE TABLE permission_definitions (
  key text PRIMARY KEY,
  description text NOT NULL
);
CREATE TABLE role_permissions (
  role_key text NOT NULL REFERENCES roles(key) ON DELETE CASCADE,
  permission_key text NOT NULL REFERENCES permission_definitions(key) ON DELETE CASCADE,
  PRIMARY KEY(role_key,permission_key)
);
CREATE TABLE user_role_scopes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  user_id uuid NOT NULL,
  role_key text NOT NULL REFERENCES roles(key),
  unit_id uuid,
  valid_from timestamptz NOT NULL DEFAULT now(),
  valid_to timestamptz,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK(valid_to IS NULL OR valid_to>valid_from),
  FOREIGN KEY(tenant_id,user_id) REFERENCES users(tenant_id,id) ON DELETE CASCADE,
  FOREIGN KEY(tenant_id,unit_id) REFERENCES organization_units(tenant_id,id),
  FOREIGN KEY(tenant_id,created_by) REFERENCES users(tenant_id,id)
);
CREATE UNIQUE INDEX user_role_scopes_unique ON user_role_scopes(tenant_id,user_id,role_key,COALESCE(unit_id,'00000000-0000-0000-0000-000000000000'::uuid));

INSERT INTO roles(key,name_ar,name_en) VALUES
  ('platform_admin','مدير المنصة','Platform admin'),('tenant_admin','مدير العميل','Tenant admin'),
  ('organization_admin','مدير المؤسسة','Organization admin'),('branch_admin','مدير الفرع','Branch admin'),
  ('school_admin','مدير المدرسة','School admin'),('dispatcher','مسؤول الحركة','Dispatcher'),
  ('supervisor','مشرف الحافلة','Supervisor'),('driver','السائق','Driver'),
  ('parent','ولي الأمر','Parent'),('support_agent','الدعم','Support agent');

INSERT INTO permission_definitions(key,description) VALUES
  ('organization.read','Read organization hierarchy'),('organization.manage','Manage organization hierarchy'),
  ('users.read','Read users'),('users.manage','Manage users and roles'),
  ('students.read','Read students'),('students.manage','Manage students'),
  ('fleet.read','Read fleet'),('fleet.manage','Manage fleet'),
  ('routes.read','Read routes'),('routes.manage','Manage routes'),
  ('trips.read','Read trips'),('trips.manage','Manage trips'),
  ('reports.read','Read reports'),('audit.read','Read audit log');

INSERT INTO role_permissions(role_key,permission_key)
SELECT 'tenant_admin',key FROM permission_definitions;
INSERT INTO role_permissions(role_key,permission_key)
SELECT 'organization_admin',key FROM permission_definitions;
INSERT INTO role_permissions(role_key,permission_key) VALUES
  ('branch_admin','organization.read'),('branch_admin','users.read'),('branch_admin','users.manage'),
  ('branch_admin','students.read'),('branch_admin','students.manage'),('branch_admin','fleet.read'),
  ('branch_admin','fleet.manage'),('branch_admin','routes.read'),('branch_admin','routes.manage'),
  ('branch_admin','trips.read'),('branch_admin','trips.manage'),('branch_admin','reports.read'),
  ('school_admin','organization.read'),('school_admin','users.read'),('school_admin','users.manage'),
  ('school_admin','students.read'),('school_admin','students.manage'),('school_admin','fleet.read'),
  ('school_admin','fleet.manage'),('school_admin','routes.read'),('school_admin','routes.manage'),
  ('school_admin','trips.read'),('school_admin','trips.manage'),('school_admin','reports.read'),
  ('dispatcher','students.read'),('dispatcher','fleet.read'),('dispatcher','routes.read'),
  ('dispatcher','trips.read'),('dispatcher','trips.manage'),('supervisor','students.read'),
  ('supervisor','trips.read'),('supervisor','trips.manage'),('parent','trips.read');

INSERT INTO user_role_scopes(tenant_id,user_id,role_key,unit_id)
SELECT u.tenant_id,u.id,
  CASE u.role WHEN 'admin' THEN 'tenant_admin' WHEN 'school' THEN 'school_admin' ELSE u.role END,
  CASE WHEN u.role='admin' THEN NULL ELSE s.unit_id END
FROM users u LEFT JOIN schools s ON s.id=u.school_id
ON CONFLICT DO NOTHING;

CREATE INDEX organization_units_parent_idx ON organization_units(tenant_id,parent_id);
CREATE INDEX user_role_scopes_user_idx ON user_role_scopes(tenant_id,user_id);
CREATE INDEX users_tenant_idx ON users(tenant_id);
CREATE INDEX trips_tenant_status_idx ON trips(tenant_id,status);
CREATE INDEX messages_tenant_created_idx ON messages(tenant_id,created_at);
