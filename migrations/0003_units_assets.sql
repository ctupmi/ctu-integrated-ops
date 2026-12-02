-- CTU Integrated Operations Management System
-- Schema Migration 0003: Unit & Asset Management

PRAGMA foreign_keys = ON;

-- ============================================================================
-- UNITS AND ASSETS
-- ============================================================================

CREATE TABLE IF NOT EXISTS units (
  id TEXT PRIMARY KEY,
  unit_code TEXT UNIQUE NOT NULL,
  unit_name TEXT NOT NULL,
  unit_type TEXT, -- 'ctu_unit', 'pump', 'generator', 'blender', 'crane', 'tractor', 'trailer'
  location_id TEXT,
  description TEXT,
  operational_status TEXT DEFAULT 'operational', -- 'operational', 'standby', 'maintenance', 'non_operational', 'decommissioned'
  active_indicator INTEGER DEFAULT 1, -- 1 = active, 0 = inactive
  manufacture_year INTEGER,
  last_inspection_date DATE,
  next_inspection_due DATE,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (location_id) REFERENCES locations(id)
);

CREATE TABLE IF NOT EXISTS assets (
  id TEXT PRIMARY KEY,
  asset_tag TEXT UNIQUE NOT NULL,
  asset_name TEXT NOT NULL,
  asset_type TEXT, -- 'equipment', 'tool', 'instrument', 'container'
  unit_id TEXT,
  parent_asset_id TEXT, -- For hierarchical assets
  serial_number TEXT,
  manufacturer TEXT,
  model TEXT,
  specifications TEXT, -- JSON
  location_id TEXT,
  operational_status TEXT DEFAULT 'operational',
  active_indicator INTEGER DEFAULT 1,
  acquisition_date DATE,
  acquisition_cost REAL,
  depreciation_method TEXT,
  useful_life_years INTEGER,
  last_maintenance_date DATE,
  next_maintenance_due DATE,
  certificate_number TEXT,
  certificate_expiry DATE,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (unit_id) REFERENCES units(id),
  FOREIGN KEY (parent_asset_id) REFERENCES assets(id),
  FOREIGN KEY (location_id) REFERENCES locations(id)
);

CREATE TABLE IF NOT EXISTS asset_documents (
  id TEXT PRIMARY KEY,
  asset_id TEXT NOT NULL,
  document_type TEXT, -- 'certificate', 'manual', 'inspection_report', 'test_certificate', 'photo'
  title TEXT NOT NULL,
  file_object_id TEXT,
  issue_date DATE,
  expiry_date DATE,
  issuing_authority TEXT,
  description TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (asset_id) REFERENCES assets(id) ON DELETE CASCADE,
  FOREIGN KEY (file_object_id) REFERENCES file_objects(id)
);

CREATE TABLE IF NOT EXISTS asset_history (
  id TEXT PRIMARY KEY,
  asset_id TEXT NOT NULL,
  event_type TEXT NOT NULL, -- 'install', 'inspect', 'maintain', 'repair', 'replace', 'relocate', 'decommission'
  event_date DATE NOT NULL,
  description TEXT,
  performed_by TEXT,
  cost REAL,
  spare_parts_used TEXT, -- JSON
  downtime_hours REAL,
  next_due_date DATE,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (asset_id) REFERENCES assets(id) ON DELETE CASCADE,
  FOREIGN KEY (performed_by) REFERENCES users(id)
);

-- PCTGL Strings
CREATE TABLE IF NOT EXISTS pctgl_strings (
  id TEXT PRIMARY KEY,
  string_number TEXT UNIQUE NOT NULL,
  string_type TEXT, -- '5inch', '7inch', 'coiled_tubing', 'drill_pipe'
  outer_diameter REAL,
  inner_diameter REAL,
  wall_thickness REAL,
  grade TEXT,
  length_meters REAL,
  weight_kg REAL,
  serial_number TEXT,
  manufacturer TEXT,
  heat_number TEXT,
  current_unit_id TEXT,
  current_job_id TEXT,
  operational_status TEXT DEFAULT 'available', -- 'available', 'in_use', 'inspection', 'maintenance', 'retired'
  total_running_hours REAL DEFAULT 0,
  total_operating_hours REAL DEFAULT 0,
  fatigue_index REAL,
  last_inspection_date DATE,
  next_inspection_due DATE,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (current_unit_id) REFERENCES units(id),
  FOREIGN KEY (current_job_id) REFERENCES jobs(id)
);

CREATE TABLE IF NOT EXISTS string_components (
  id TEXT PRIMARY KEY,
  string_id TEXT NOT NULL,
  component_sequence INTEGER NOT NULL,
  component_type TEXT, -- 'connector', 'tubing', 'gooseneck', 'bottom_hole_assembly'
  part_number TEXT,
  serial_number TEXT,
  manufacturer TEXT,
  dimensions TEXT, -- JSON
  install_date DATE,
  replacement_due_date DATE,
  status TEXT DEFAULT 'installed', -- 'installed', 'replaced', 'inspection'
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (string_id) REFERENCES pctgl_strings(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS string_usage (
  id TEXT PRIMARY KEY,
  string_id TEXT NOT NULL,
  job_id TEXT,
  unit_id TEXT,
  start_date DATE NOT NULL,
  end_date DATE,
  running_hours REAL,
  operating_hours REAL,
  operations_count INTEGER DEFAULT 0,
  depth_achieved REAL,
  remarks TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (string_id) REFERENCES pctgl_strings(id) ON DELETE CASCADE,
  FOREIGN KEY (job_id) REFERENCES jobs(id),
  FOREIGN KEY (unit_id) REFERENCES units(id)
);

CREATE TABLE IF NOT EXISTS string_inspections (
  id TEXT PRIMARY KEY,
  string_id TEXT NOT NULL,
  inspection_type TEXT, -- 'visual', 'dimensional', 'electromagnetic', 'ultrasonic', 'magnetic_particle'
  inspection_date DATE NOT NULL,
  inspector_id TEXT,
  result TEXT, -- 'pass', 'fail', 'conditional'
  findings TEXT,
  recommendations TEXT,
  next_inspection_due DATE,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (string_id) REFERENCES pctgl_strings(id) ON DELETE CASCADE,
  FOREIGN KEY (inspector_id) REFERENCES users(id)
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_units_code ON units(unit_code);
CREATE INDEX IF NOT EXISTS idx_assets_tag ON assets(asset_tag);
CREATE INDEX IF NOT EXISTS idx_assets_unit ON assets(unit_id);
CREATE INDEX IF NOT EXISTS idx_asset_docs_asset ON asset_documents(asset_id);
CREATE INDEX IF NOT EXISTS idx_asset_history_asset ON asset_history(asset_id);
CREATE INDEX IF NOT EXISTS idx_pctgl_number ON pctgl_strings(string_number);
CREATE INDEX IF NOT EXISTS idx_pctgl_unit ON pctgl_strings(current_unit_id);