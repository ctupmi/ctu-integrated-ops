-- ============================================================================
-- CTU INTEGRATED OPERATIONS MANAGEMENT SYSTEM
-- Schema Migration 0007: Personnel Training & HSSE Monitoring
-- ============================================================================

PRAGMA foreign_keys = ON;

-- ============================================================================
-- TRAINING RECORDS
-- ============================================================================

CREATE TABLE IF NOT EXISTS training_records (
  id TEXT PRIMARY KEY,
  personnel_id TEXT NOT NULL,
  training_name TEXT NOT NULL,
  training_type TEXT,                      -- 'safety', 'technical', 'leadership', 'compliance'
  training_date DATE NOT NULL,
  expiry_date DATE,                      -- NULL if no expiry
  trainer TEXT,
  notes TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (personnel_id) REFERENCES personnel(id) ON DELETE CASCADE
);

-- ============================================================================
-- SAFETY INDUCTION & CERTIFICATES
-- ============================================================================

CREATE TABLE IF NOT EXISTS safety_inductions (
  id TEXT PRIMARY KEY,
  personnel_id TEXT NOT NULL,
  induction_date DATE NOT NULL,
  expiry_date DATE,
  trainer TEXT,
  location_id TEXT,
  status TEXT DEFAULT 'completed',       -- 'completed', 'expired', 'pending'
  notes TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (personnel_id) REFERENCES personnel(id) ON DELETE CASCADE,
  FOREIGN KEY (location_id) REFERENCES locations(id)
);

-- ============================================================================
-- INCIDENT & NEAR MISS REPORTING
-- ============================================================================

CREATE TABLE IF NOT EXISTS hsse_observations (
  id TEXT PRIMARY KEY,
  observation_number TEXT UNIQUE NOT NULL,
  reporter_id TEXT NOT NULL,
  location_id TEXT,
  unit_id TEXT,
  observation_type TEXT,                  -- 'safe_act', 'unsafe_act', 'safe_condition', 'unsafe_condition'
  description TEXT NOT NULL,
  observation_date DATE NOT NULL,
  risk_level TEXT DEFAULT 'low',         -- 'low', 'medium', 'high', 'critical'
  corrective_action_required INTEGER DEFAULT 0,
  status TEXT DEFAULT 'open',            -- 'open', 'in_progress', 'closed'
  closed_date DATE,
  closed_by TEXT,
  notes TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (reporter_id) REFERENCES users(id),
  FOREIGN KEY (location_id) REFERENCES locations(id),
  FOREIGN KEY (unit_id) REFERENCES units(id),
  FOREIGN KEY (closed_by) REFERENCES users(id)
);

-- ============================================================================
-- INCIDENTS & CORRECTIVE ACTIONS
-- ============================================================================

CREATE TABLE IF NOT EXISTS incidents (
  id TEXT PRIMARY KEY,
  incident_number TEXT UNIQUE NOT NULL,
  incident_type TEXT NOT NULL,           -- 'near_miss', 'first_aid', 'medical_treatment', 'lost_time_injury', 'fatality', 'property_damage', 'environmental'
  personnel_id TEXT,
  location_id TEXT,
  unit_id TEXT,
  incident_date DATE NOT NULL,
  description TEXT NOT NULL,
  root_cause TEXT,
  immediate_action TEXT,
  status TEXT DEFAULT 'open',            -- 'open', 'investigation', 'closed'
  severity TEXT DEFAULT 'low',
  reported_by TEXT NOT NULL,
  investigated_by TEXT,
  closed_date DATE,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (personnel_id) REFERENCES personnel(id),
  FOREIGN KEY (location_id) REFERENCES locations(id),
  FOREIGN KEY (unit_id) REFERENCES units(id),
  FOREIGN KEY (reported_by) REFERENCES users(id),
  FOREIGN KEY (investigated_by) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS corrective_actions (
  id TEXT PRIMARY KEY,
  incident_id TEXT,
  observation_id TEXT,
  action_number TEXT UNIQUE NOT NULL,
  description TEXT NOT NULL,
  assigned_to TEXT,
  due_date DATE,
  status TEXT DEFAULT 'open',            -- 'open', 'in_progress', 'completed', 'overdue'
  completion_date DATE,
  verification_by TEXT,
  notes TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (incident_id) REFERENCES incidents(id),
  FOREIGN KEY (observation_id) REFERENCES hsse_observations(id),
  FOREIGN KEY (assigned_to) REFERENCES users(id),
  FOREIGN KEY (verification_by) REFERENCES users(id)
);

-- ============================================================================
-- TOOLBOX MEETINGS
-- ============================================================================

CREATE TABLE IF NOT EXISTS toolbox_meetings (
  id TEXT PRIMARY KEY,
  meeting_number TEXT UNIQUE NOT NULL,
  topic TEXT NOT NULL,
  conducted_by TEXT NOT NULL,
  meeting_date DATE NOT NULL,
  location_id TEXT,
  attendees_count INTEGER DEFAULT 0,
  attendees_list TEXT,                    -- JSON array of personnel IDs
  discussion_points TEXT,
  safety_issues_raised TEXT,
  action_items TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (conducted_by) REFERENCES users(id),
  FOREIGN KEY (location_id) REFERENCES locations(id)
);

-- ============================================================================
-- INDEXES
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_training_personnel ON training_records(personnel_id);
CREATE INDEX IF NOT EXISTS idx_training_expiry ON training_records(expiry_date);
CREATE INDEX IF NOT EXISTS idx_safety_induction_personnel ON safety_inductions(personnel_id);
CREATE INDEX IF NOT EXISTS idx_safety_induction_location ON safety_inductions(location_id);
CREATE INDEX IF NOT EXISTS idx_hsse_observation_reporter ON hsse_observations(reporter_id);
CREATE INDEX IF NOT EXISTS idx_hsse_observation_unit ON hsse_observations(unit_id);
CREATE INDEX IF NOT EXISTS idx_hsse_observation_date ON hsse_observations(observation_date);
CREATE INDEX IF NOT EXISTS idx_incidents_incident_date ON incidents(incident_date);
CREATE INDEX IF NOT EXISTS idx_incidents_status ON incidents(status);
CREATE INDEX IF NOT EXISTS idx_corrective_actions_incident ON corrective_actions(incident_id);
CREATE INDEX IF NOT EXISTS idx_incident_severity ON incidents(severity);
CREATE INDEX IF NOT EXISTS idx_toolbox_meetings_date ON toolbox_meetings(meeting_date);