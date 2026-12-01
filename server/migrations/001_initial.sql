CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE schools (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL, address text NOT NULL, phone text,
  latitude double precision, longitude double precision, start_time time, end_time time, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), school_id uuid REFERENCES schools(id), role text NOT NULL CHECK(role IN ('parent','supervisor','school','admin')),
  name text NOT NULL, phone text NOT NULL UNIQUE, password_hash text NOT NULL, active boolean NOT NULL DEFAULT true,
  locale text NOT NULL DEFAULT 'ar', created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  refresh_token_hash text NOT NULL, expires_at timestamptz NOT NULL, revoked_at timestamptz, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE vehicles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), school_id uuid NOT NULL REFERENCES schools(id), number text NOT NULL, plate text NOT NULL,
  driver_name text, driver_phone text, active boolean NOT NULL DEFAULT true, UNIQUE(school_id, number)
);
CREATE TABLE children (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), school_id uuid NOT NULL REFERENCES schools(id), parent_id uuid NOT NULL REFERENCES users(id),
  name text NOT NULL, grade text NOT NULL, classroom text, emoji text, vehicle_id uuid REFERENCES vehicles(id),
  home_latitude double precision, home_longitude double precision, status text NOT NULL DEFAULT 'home', created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE supervisor_vehicles (
  supervisor_id uuid NOT NULL REFERENCES users(id), vehicle_id uuid NOT NULL REFERENCES vehicles(id), direction text NOT NULL CHECK(direction IN ('go','return')),
  PRIMARY KEY(supervisor_id, vehicle_id, direction)
);
CREATE TABLE trips (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), school_id uuid NOT NULL REFERENCES schools(id), vehicle_id uuid NOT NULL REFERENCES vehicles(id),
  supervisor_id uuid REFERENCES users(id), direction text NOT NULL CHECK(direction IN ('go','return')),
  status text NOT NULL CHECK(status IN ('scheduled','active','completed','cancelled')), scheduled_at timestamptz,
  started_at timestamptz, ended_at timestamptz, latitude double precision, longitude double precision, updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE trip_children (
  trip_id uuid NOT NULL REFERENCES trips(id) ON DELETE CASCADE, child_id uuid NOT NULL REFERENCES children(id),
  status text NOT NULL DEFAULT 'waiting', boarded_at timestamptz, dropped_at timestamptz, PRIMARY KEY(trip_id, child_id)
);
CREATE TABLE alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE, child_id uuid REFERENCES children(id),
  type text NOT NULL, title text NOT NULL, body text NOT NULL, read_at timestamptz, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE absences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), child_id uuid NOT NULL REFERENCES children(id) ON DELETE CASCADE,
  absence_date date NOT NULL, scope text NOT NULL CHECK(scope IN ('go','return','both')), notes text,
  created_by uuid NOT NULL REFERENCES users(id), created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(child_id, absence_date)
);
CREATE TABLE permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), child_id uuid NOT NULL REFERENCES children(id) ON DELETE CASCADE,
  permission_type text NOT NULL, permission_at timestamptz NOT NULL, notes text,
  status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected','completed')),
  created_by uuid NOT NULL REFERENCES users(id), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), school_id uuid NOT NULL REFERENCES schools(id), subject text, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE conversation_members (
  conversation_id uuid NOT NULL REFERENCES conversations(id) ON DELETE CASCADE, user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  last_read_at timestamptz, PRIMARY KEY(conversation_id, user_id)
);
CREATE TABLE messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), conversation_id uuid NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES users(id), body text NOT NULL CHECK(char_length(body) BETWEEN 1 AND 2000), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_children_parent ON children(parent_id);
CREATE INDEX idx_trips_vehicle_status ON trips(vehicle_id, status);
CREATE INDEX idx_alerts_user_created ON alerts(user_id, created_at DESC);
CREATE INDEX idx_messages_conversation_created ON messages(conversation_id, created_at);
CREATE INDEX idx_absences_child_date ON absences(child_id, absence_date DESC);
