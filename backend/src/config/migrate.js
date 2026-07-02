require('dotenv').config();
const { pool } = require('./db');

const migrations = `

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ─────────────────────────────────────────
-- DEPARTMENTS
-- ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS departments (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name          VARCHAR(100) NOT NULL UNIQUE,
  description   TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─────────────────────────────────────────
-- USERS
-- ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
  id                    UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  full_name             VARCHAR(150) NOT NULL,
  email                 VARCHAR(255) NOT NULL UNIQUE,
  password_hash         TEXT NOT NULL,
  role                  VARCHAR(20) NOT NULL CHECK (role IN ('pmo', 'department_head', 'employee')),
  department_id         UUID REFERENCES departments(id) ON DELETE SET NULL,
  is_email_verified     BOOLEAN NOT NULL DEFAULT FALSE,
  email_verify_token    TEXT,
  email_verify_expires  TIMESTAMPTZ,
  password_reset_token  TEXT,
  password_reset_expires TIMESTAMPTZ,
  is_active             BOOLEAN NOT NULL DEFAULT TRUE,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Link departments to their head (after users table exists)
ALTER TABLE departments
  ADD COLUMN IF NOT EXISTS head_user_id UUID REFERENCES users(id) ON DELETE SET NULL;

-- ─────────────────────────────────────────
-- PROJECTS
-- ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS projects (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name            VARCHAR(200) NOT NULL,
  description     TEXT,
  objectives      TEXT,
  scope           TEXT,
  priority        VARCHAR(20) NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'critical')),
  status          VARCHAR(30) NOT NULL DEFAULT 'planning' CHECK (status IN ('planning', 'active', 'on_hold', 'completed', 'cancelled')),
  start_date      DATE,
  end_date        DATE,
  budget          NUMERIC(15, 2),
  client_name     VARCHAR(200),
  client_contact  VARCHAR(200),
  notes           TEXT,
  created_by      UUID NOT NULL REFERENCES users(id),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─────────────────────────────────────────
-- PROJECT STAGES
-- ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS project_stages (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id        UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  department_id     UUID NOT NULL REFERENCES departments(id),
  stage_name        VARCHAR(100) NOT NULL,
  description       TEXT,
  order_index       INTEGER NOT NULL,
  status            VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'done', 'skipped')),
  planned_start     DATE,
  planned_end       DATE,
  actual_start      DATE,
  actual_end        DATE,
  completed_by      UUID REFERENCES users(id),
  completion_note   TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(project_id, order_index)
);

-- ─────────────────────────────────────────
-- PROJECT DOCUMENTS
-- ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS project_documents (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id    UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  stage_id      UUID REFERENCES project_stages(id) ON DELETE SET NULL,
  uploaded_by   UUID NOT NULL REFERENCES users(id),
  title         VARCHAR(255) NOT NULL,
  description   TEXT,
  file_url      TEXT NOT NULL,
  file_name     VARCHAR(255) NOT NULL,
  file_size     INTEGER,
  mime_type     VARCHAR(100),
  doc_type      VARCHAR(50) NOT NULL DEFAULT 'other' CHECK (doc_type IN ('requirement', 'design', 'test_case', 'sign_off', 'meeting_minutes', 'other')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─────────────────────────────────────────
-- RESOURCE REQUESTS
-- ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS resource_requests (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id      UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  department_id   UUID NOT NULL REFERENCES departments(id),
  requested_by    UUID NOT NULL REFERENCES users(id),
  headcount       INTEGER NOT NULL CHECK (headcount > 0),
  instructions    TEXT,
  status          VARCHAR(30) NOT NULL DEFAULT 'pending'
                    CHECK (status IN ('pending', 'accepted', 'countered', 'rejected', 'cancelled')),
  current_round   INTEGER NOT NULL DEFAULT 1,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(project_id, department_id)
);

-- ─────────────────────────────────────────
-- RESOURCE REQUEST ROUNDS (negotiation history)
-- ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS resource_request_rounds (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  request_id    UUID NOT NULL REFERENCES resource_requests(id) ON DELETE CASCADE,
  responded_by  UUID NOT NULL REFERENCES users(id),
  actor_role    VARCHAR(20) NOT NULL CHECK (actor_role IN ('pmo', 'department_head')),
  action        VARCHAR(20) NOT NULL CHECK (action IN ('sent', 'accepted', 'countered', 'rejected')),
  headcount     INTEGER,
  note          TEXT,
  round_number  INTEGER NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─────────────────────────────────────────
-- ALLOCATIONS (confirmed employee assignments)
-- ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS allocations (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  request_id      UUID REFERENCES resource_requests(id) ON DELETE SET NULL,
  project_id      UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  employee_id     UUID NOT NULL REFERENCES users(id),
  confirmed_by    UUID NOT NULL REFERENCES users(id),
  start_date      DATE,
  end_date        DATE,
  status          VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'removed')),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(project_id, employee_id)
);

-- ─────────────────────────────────────────
-- STAGE RETURNS (QA → Tech, UAT → BA, etc.)
-- ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS stage_returns (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id      UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  from_stage_id   UUID NOT NULL REFERENCES project_stages(id),
  to_stage_id     UUID NOT NULL REFERENCES project_stages(id),
  raised_by       UUID NOT NULL REFERENCES users(id),
  reason          TEXT NOT NULL,
  severity        VARCHAR(20) NOT NULL DEFAULT 'major' CHECK (severity IN ('minor', 'major', 'critical')),
  status          VARCHAR(20) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved')),
  resolved_by     UUID REFERENCES users(id),
  resolved_at     TIMESTAMPTZ,
  resolution_note TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─────────────────────────────────────────
-- NOTIFICATIONS
-- ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS notifications (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type          VARCHAR(50) NOT NULL,
  title         VARCHAR(255) NOT NULL,
  message       TEXT NOT NULL,
  link          TEXT,
  is_read       BOOLEAN NOT NULL DEFAULT FALSE,
  metadata      JSONB,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─────────────────────────────────────────
-- INDEXES
-- ─────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_department ON users(department_id);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_projects_status ON projects(status);
CREATE INDEX IF NOT EXISTS idx_projects_created_by ON projects(created_by);
CREATE INDEX IF NOT EXISTS idx_stages_project ON project_stages(project_id);
CREATE INDEX IF NOT EXISTS idx_stages_department ON project_stages(department_id);
CREATE INDEX IF NOT EXISTS idx_stages_status ON project_stages(status);
CREATE INDEX IF NOT EXISTS idx_docs_project ON project_documents(project_id);
CREATE INDEX IF NOT EXISTS idx_docs_stage ON project_documents(stage_id);
CREATE INDEX IF NOT EXISTS idx_requests_project ON resource_requests(project_id);
CREATE INDEX IF NOT EXISTS idx_requests_department ON resource_requests(department_id);
CREATE INDEX IF NOT EXISTS idx_requests_status ON resource_requests(status);
CREATE INDEX IF NOT EXISTS idx_rounds_request ON resource_request_rounds(request_id);
CREATE INDEX IF NOT EXISTS idx_allocations_project ON allocations(project_id);
CREATE INDEX IF NOT EXISTS idx_allocations_employee ON allocations(employee_id);
CREATE INDEX IF NOT EXISTS idx_allocations_status ON allocations(status);
CREATE INDEX IF NOT EXISTS idx_returns_project ON stage_returns(project_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_read ON notifications(user_id, is_read);

-- ─────────────────────────────────────────
-- AUTO-UPDATE updated_at TRIGGER
-- ─────────────────────────────────────────
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ language 'plpgsql';

DROP TRIGGER IF EXISTS update_users_updated_at ON users;
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_projects_updated_at ON projects;
CREATE TRIGGER update_projects_updated_at BEFORE UPDATE ON projects FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_stages_updated_at ON project_stages;
CREATE TRIGGER update_stages_updated_at BEFORE UPDATE ON project_stages FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_requests_updated_at ON resource_requests;
CREATE TRIGGER update_requests_updated_at BEFORE UPDATE ON resource_requests FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_allocations_updated_at ON allocations;
CREATE TRIGGER update_allocations_updated_at BEFORE UPDATE ON allocations FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
`;

async function migrate() {
  const client = await pool.connect();
  try {
    console.log('🔄 Running migrations...');
    await client.query(migrations);
    console.log('✅ All tables created successfully');
    console.log('✅ Indexes created');
    console.log('✅ Triggers created');
  } catch (err) {
    console.error('❌ Migration failed:', err.message);
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

migrate();
