-- ============================================================================
-- CTU INTEGRATED OPERATIONS MANAGEMENT SYSTEM
-- Schema Migration 0005: PPE, Personnel & HSSE Management
-- ============================================================================

PRAGMA foreign_keys = ON;

-- ============================================================================
-- PPE TYPES
-- ============================================================================

CREATE TABLE IF NOT EXISTS ppe_types (
  id TEXT PRIMARY KEY,
  ppe_type_code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  service_life_months INTEGER,
  is_active INTEGER DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- PPE Receipts
CREATE TABLE IF NOT EXISTS ppe_receipts (
  id TEXT PRIMARY KEY,
  receipt_number TEXT UNIQUE NOT NULL,
  receipt_date DATE NOT NULL,
  ppe_type_id TEXT NOT NULL,
  brand TEXT,
  specifications TEXT,
  size TEXT,
  quantity INTEGER NOT NULL,
  condition TEXT DEFAULT 'good',         -- 'good', 'damaged', 'new'
  warehouse_id TEXT NOT NULL,
  supplier_or_reference TEXT,
  received_by TEXT NOT NULL,
  notes TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (ppe_type_id) REFERENCES ppe_types(id),
  FOREIGN KEY (warehouse_id) REFERENCES warehouses(id),
  FOREIGN KEY (received_by) REFERENCES users(id)
);

-- PPE Distributions
CREATE TABLE IF NOT EXISTS ppe_distributions (
  id TEXT PRIMARY KEY,
  distribution_number TEXT UNIQUE NOT NULL,
  personnel_id TEXT NOT NULL,
  ppe_type_id TEXT NOT NULL,
  brand TEXT,
  specifications TEXT,
  size TEXT,
  quantity INTEGER NOT NULL,
  handover_date DATE NOT NULL,
  issued_by TEXT NOT NULL,
  recipient_acknowledgement_uid TEXT,
  digital_signature_url TEXT,
  warehouse_id TEXT NOT NULL,
  stock_transaction_id TEXT,
  notes TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (personnel_id) REFERENCES personnel(id),
  FOREIGN KEY (ppe_type_id) REFERENCES ppe_types(id),
  FOREIGN KEY (issued_by) REFERENCES users(id),
  FOREIGN KEY (recipient_acknowledgement_uid) REFERENCES users(id),
  FOREIGN KEY (warehouse_id) REFERENCES warehouses(id),
  FOREIGN KEY (stock_transaction_id) REFERENCES stock_transactions(id)
);

-- PPE Personnel History
CREATE TABLE IF NOT EXISTS ppe_personnel_history (
  id TEXT PRIMARY KEY,
  personnel_id TEXT NOT NULL,
  distribution_id TEXT,
  ppe_type_id TEXT NOT NULL,
  brand TEXT,
  size TEXT,
  status TEXT DEFAULT 'active',          -- 'active', 'damaged', 'expired', 'replaced', 'returned'
  received_date DATE,
  return_date DATE,
  replacement_date DATE,
  replacement_reason TEXT,               -- 'damaged', 'expired', 'lost', 'end_of_service_life', 'other'
  inspection_history TEXT,               -- JSON
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (personnel_id) REFERENCES personnel(id),
  FOREIGN KEY (distribution_id) REFERENCES ppe_distributions(id),
  FOREIGN KEY (ppe_type_id) REFERENCES ppe_types(id)
);

-- PPE Replacements
CREATE TABLE IF NOT EXISTS ppe_replacements (
  id TEXT PRIMARY KEY,
  replacement_number TEXT UNIQUE NOT NULL,
  personnel_id TEXT NOT NULL,
  old_distribution_id TEXT,
  new_distribution_id TEXT,
  ppe_type_id TEXT NOT NULL,
  replacement_date DATE NOT NULL,
  replacement_reason TEXT NOT NULL,      -- 'damaged', 'expired', 'lost', 'end_of_service_life', 'other'
  quantity INTEGER NOT NULL,
  remarks TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (personnel_id) REFERENCES personnel(id),
  FOREIGN KEY (old_distribution_id) REFERENCES ppe_distributions(id),
  FOREIGN KEY (new_distribution_id) REFERENCES ppe_distributions(id),
  FOREIGN KEY (ppe_type_id) REFERENCES ppe_types(id)
);

-- PPE Inspections
CREATE TABLE IF NOT EXISTS ppe_inspections (
  id TEXT PRIMARY KEY,
  personnel_id TEXT NOT NULL,
  distribution_id TEXT,
  ppe_type_id TEXT NOT NULL,
  inspection_date DATE NOT NULL,
  inspector_id TEXT,
  condition TEXT DEFAULT 'good',         -- 'good', 'damaged', 'expired'
  remarks TEXT,
  next_inspection_due DATE,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (personnel_id) REFERENCES personnel(id),
  FOREIGN KEY (distribution_id) REFERENCES ppe_distributions(id),
  FOREIGN KEY (ppe_type_id) REFERENCES ppe_types(id),
  FOREIGN KEY (inspector_id) REFERENCES users(id)
);

-- PPE Acknowledgements (Digital Acknowledgement)
CREATE TABLE IF NOT EXISTS ppe_acknowledgements (
  id TEXT PRIMARY KEY,
  personnel_id TEXT NOT NULL,
  distribution_id TEXT,
  acknowledgement_type TEXT NOT NULL,    -- 'receipt', 'return', 'inspection_accepted', 'replacement'
  acknowledgement_date DATE NOT NULL,
  signature_data TEXT,                   -- base64 or URL to signature image
  device_info TEXT,
  ip_address TEXT,
  notes TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (personnel_id) REFERENCES personnel(id),
  FOREIGN KEY (distribution_id) REFERENCES ppe_distributions(id)
);

-- ============================================================================
-- PERSONNEL MANAGEMENT
-- ============================================================================

CREATE TABLE IF NOT EXISTS personnel (
  id TEXT PRIMARY KEY,
  employee_id TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  position TEXT,
  department_id TEXT,
  location_id TEXT,
  phone TEXT,
  email TEXT,
  hire_date DATE,
  status TEXT DEFAULT 'active',          -- 'active', 'inactive', 'terminated', 'on_leave'
  safety_induction_date DATE,
  safety_induction_expiry DATE,
  emergency_contact TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (department_id) REFERENCES departments(id),
  FOREIGN KEY (location_id) REFERENCES locations(id)
);

-- Personnel Certificates
CREATE TABLE IF NOT EXISTS personnel_certificates (
  id TEXT PRIMARY KEY,
  personnel_id TEXT NOT NULL,
  certificate_name TEXT NOT NULL,
  certificate_number TEXT,
  issuing_authority TEXT,
  issue_date DATE,
  expiry_date DATE,
  file_object_id TEXT,
  notes TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (personnel_id) REFERENCES personnel(id) ON DELETE CASCADE,
  FOREIGN KEY (file_object_id) REFERENCES file_objects(id)
);

-- Training Records
CREATE TABLE IF NOT EXISTS training_records (
  id TEXT PRIMARY KEY,
  personnel_id TEXT NOT NULL,
  training_name TEXT NOT NULL,
  training_type TEXT,
  training_date DATE NOT NULL,
  expiry_date DATE,
  trainer TEXT,
  notes TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (personnel_id) REFERENCES personnel(id) ON DELETE CASCADE
);

-- ============================================================================
-- HSSE MANAGEMENT
-- ============================================================================

CREATE TABLE IF NOT EXISTS hsse_observations (
  id TEXT PRIMARY KEY,
  observation_number TEXT UNIQUE NOT NULL,
  reporter_id TEXT NOT NULL,
  location_id TEXT,
  unit_id TEXT,
  observation_type TEXT,                 -- 'safe_act', 'unsafe_act', 'safe_condition', 'unsafe_condition'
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

-- Incidents & Near Misses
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

-- Corrective Actions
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

-- Toolbox Meetings
CREATE TABLE IF NOT EXISTS toolbox_meetings (
  id TEXT PRIMARY KEY,
  meeting_number TEXT UNIQUE NOT NULL,
  topic TEXT NOT NULL,
  conducted_by TEXT NOT NULL,
  meeting_date DATE NOT NULL,
  location_id TEXT,
  attendees_count INTEGER DEFAULT 0,
  attendees_list TEXT,                   -- JSON array of personnel IDs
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

CREATE INDEX IF NOT EXISTS idx_ppe_types_name ON ppe_types(name);
CREATE INDEX IF NOT EXISTS idx_ppe_receipts_type ON ppe_receipts(ppe_type_id);
CREATE INDEX IF NOT EXISTS idx_ppe_dist_personnel ON ppe_distributions(personnel_id);
CREATE INDEX IF NOT EXISTS idx_ppe_history_personnel ON ppe_personnel_history(personnel_id);
CREATE INDEX IF NOT EXISTS idx_personnel_emp_id ON personnel(employee_id);
CREATE INDEX IF NOT EXISTS idx_hsse_reporter ON hsse_observations(reporter_id);
CREATE INDEX IF NOT EXISTS idx_incidents_type ON incidents(incident_type);
CREATE INDEX IF NOT EXISTS idx_toolbox_meetings_date ON toolbox_meetings(meeting_date);