-- ============================================================================
-- CTU INTEGRATED OPERATIONS MANAGEMENT SYSTEM
-- Schema Migration 0002: Operational Modules
-- Units, Assets, PCTGL, Inventory, Material Request
-- ============================================================================

PRAGMA foreign_keys = ON;

-- ============================================================================
-- ASSET MANAGEMENT: UNITS
-- ============================================================================

CREATE TABLE IF NOT EXISTS units (
  id TEXT PRIMARY KEY,
  unit_code TEXT UNIQUE NOT NULL,
  unit_name TEXT NOT NULL,
  unit_type TEXT,                        -- 'ctu_unit', 'pump', 'generator', 'blender', 'crane', 'tractor', 'trailer'
  location_id TEXT,
  description TEXT,
  operational_status TEXT DEFAULT 'operational', -- 'operational', 'standby', 'maintenance', 'non_operational', 'decommissioned'
  active_indicator INTEGER DEFAULT 1,    -- 1 = active, 0 = inactive
  manufacture_year INTEGER,
  last_inspection_date DATE,
  next_inspection_due DATE,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (location_id) REFERENCES locations(id)
);

-- ============================================================================
-- ASSET MANAGEMENT: ASSETS
-- ============================================================================

CREATE TABLE IF NOT EXISTS assets (
  id TEXT PRIMARY KEY,
  asset_tag TEXT UNIQUE NOT NULL,
  asset_name TEXT NOT NULL,
  asset_type TEXT,                       -- 'equipment', 'tool', 'instrument', 'container', 'vehicle'
  unit_id TEXT,
  parent_asset_id TEXT,                  -- For hierarchical assets
  serial_number TEXT UNIQUE,
  manufacturer TEXT,
  model TEXT,
  specifications TEXT,                   -- JSON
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

-- Asset documents (certificates, manuals, photos, inspection reports)
CREATE TABLE IF NOT EXISTS asset_documents (
  id TEXT PRIMARY KEY,
  asset_id TEXT NOT NULL,
  document_type TEXT,                    -- 'certificate', 'manual', 'inspection_report', 'test_certificate', 'photo'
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

-- Asset history / maintenance history
CREATE TABLE IF NOT EXISTS asset_history (
  id TEXT PRIMARY KEY,
  asset_id TEXT NOT NULL,
  event_type TEXT NOT NULL,              -- 'install', 'inspect', 'maintain', 'repair', 'replace', 'relocate', 'decommission'
  event_date DATE NOT NULL,
  description TEXT,
  performed_by TEXT,
  cost REAL,
  spare_parts_used TEXT,                 -- JSON
  downtime_hours REAL,
  next_due_date DATE,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (asset_id) REFERENCES assets(id) ON DELETE CASCADE,
  FOREIGN KEY (performed_by) REFERENCES users(id)
);

-- ============================================================================
-- PCTGL STRING MANAGEMENT
-- ============================================================================

CREATE TABLE IF NOT EXISTS pctgl_strings (
  id TEXT PRIMARY KEY,
  string_number TEXT UNIQUE NOT NULL,
  string_type TEXT,                      -- '5inch', '7inch', 'coiled_tubing', 'drill_pipe'
  outer_diameter REAL,
  inner_diameter REAL,
  wall_thickness REAL,
  grade TEXT,
  length_meters REAL,
  weight_kg REAL,
  serial_number TEXT UNIQUE,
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

-- PCTGL String components
CREATE TABLE IF NOT EXISTS string_components (
  id TEXT PRIMARY KEY,
  string_id TEXT NOT NULL,
  component_sequence INTEGER NOT NULL,
  component_type TEXT,                   -- 'connector', 'tubing', 'gooseneck', 'bottom_hole_assembly'
  part_number TEXT,
  serial_number TEXT,
  manufacturer TEXT,
  dimensions TEXT,                       -- JSON
  install_date DATE,
  replacement_due_date DATE,
  status TEXT DEFAULT 'installed',       -- 'installed', 'replaced', 'inspection'
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (string_id) REFERENCES pctgl_strings(id) ON DELETE CASCADE
);

-- PCTGL String usage history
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

-- PCTGL String inspections
CREATE TABLE IF NOT EXISTS string_inspections (
  id TEXT PRIMARY KEY,
  string_id TEXT NOT NULL,
  inspection_type TEXT,                  -- 'visual', 'dimensional', 'electromagnetic', 'ultrasonic', 'magnetic_particle'
  inspection_date DATE NOT NULL,
  inspector_id TEXT,
  result TEXT,                           -- 'pass', 'fail', 'conditional'
  findings TEXT,
  recommendations TEXT,
  next_inspection_due DATE,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (string_id) REFERENCES pctgl_strings(id) ON DELETE CASCADE,
  FOREIGN KEY (inspector_id) REFERENCES users(id)
);

-- ============================================================================
-- INVENTORY: CATEGORIES, WAREHOUSES, ITEMS
-- ============================================================================

CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  category_code TEXT UNIQUE NOT NULL,
  category_name TEXT UNIQUE NOT NULL,
  description TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS warehouses (
  id TEXT PRIMARY KEY,
  warehouse_code TEXT UNIQUE NOT NULL,
  warehouse_name TEXT NOT NULL,
  location_id TEXT,
  type TEXT DEFAULT 'storage',           -- 'storage', 'consignment', 'yard'
  description TEXT,
  is_active INTEGER DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (location_id) REFERENCES locations(id)
);

CREATE TABLE IF NOT EXISTS items (
  id TEXT PRIMARY KEY,
  item_code TEXT UNIQUE NOT NULL,
  item_name TEXT NOT NULL,
  category_id TEXT,
  unit_of_measure TEXT DEFAULT 'pcs',    -- 'pcs', 'kg', 'liter', 'meter', 'box', 'set'
  minimum_stock REAL DEFAULT 0,
  reorder_level REAL DEFAULT 0,
  description TEXT,
  image_url TEXT,
  is_active INTEGER DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (category_id) REFERENCES categories(id)
);

-- Stock balances per warehouse/item
CREATE TABLE IF NOT EXISTS stock_balances (
  warehouse_id TEXT NOT NULL,
  item_id TEXT NOT NULL,
  quantity REAL DEFAULT 0,
  reserved_quantity REAL DEFAULT 0,
  available_quantity REAL DEFAULT 0,
  last_updated DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (warehouse_id, item_id),
  FOREIGN KEY (warehouse_id) REFERENCES warehouses(id),
  FOREIGN KEY (item_id) REFERENCES items(id)
);

-- ============================================================================
-- INVENTORY: STOCK TRANSACTIONS
-- ============================================================================

CREATE TABLE IF NOT EXISTS stock_transactions (
  id TEXT PRIMARY KEY,
  transaction_number TEXT UNIQUE NOT NULL,
  warehouse_id TEXT NOT NULL,
  item_id TEXT NOT NULL,
  transaction_type TEXT NOT NULL,        -- 'stock_in', 'stock_out', 'transfer_in', 'transfer_out', 'adjustment', 'ppe_receipt', 'ppe_distribution', 'ppe_return'
  quantity REAL NOT NULL,
  reference_type TEXT,                   -- 'material_request', 'ppe_receipt', 'ppe_distribution', 'ppe_return', 'stock_opname'
  reference_id TEXT,
  unit_cost REAL,
  total_cost REAL,
  transaction_date DATETIME DEFAULT CURRENT_TIMESTAMP,
  performed_by TEXT,
  notes TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (warehouse_id) REFERENCES warehouses(id),
  FOREIGN KEY (item_id) REFERENCES items(id),
  FOREIGN KEY (performed_by) REFERENCES users(id)
);

-- Stock transfers between warehouses
CREATE TABLE IF NOT EXISTS stock_transfers (
  id TEXT PRIMARY KEY,
  transfer_number TEXT UNIQUE NOT NULL,
  source_warehouse_id TEXT NOT NULL,
  dest_warehouse_id TEXT NOT NULL,
  item_id TEXT NOT NULL,
  quantity REAL NOT NULL,
  status TEXT DEFAULT 'pending',         -- 'pending', 'in_transit', 'completed', 'cancelled'
  transfer_date DATE,
  received_date DATE,
  performed_by TEXT,
  notes TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (source_warehouse_id) REFERENCES warehouses(id),
  FOREIGN KEY (dest_warehouse_id) REFERENCES warehouses(id),
  FOREIGN KEY (item_id) REFERENCES items(id),
  FOREIGN KEY (performed_by) REFERENCES users(id)
);

-- Stock opname
CREATE TABLE IF NOT EXISTS stock_opnames (
  id TEXT PRIMARY KEY,
  opname_number TEXT UNIQUE NOT NULL,
  warehouse_id TEXT NOT NULL,
  item_id TEXT NOT NULL,
  system_quantity REAL NOT NULL,
  physical_quantity REAL NOT NULL,
  difference REAL NOT NULL,
  status TEXT DEFAULT 'open',            -- 'open', 'approved', 'rejected'
  opname_date DATE,
  performed_by TEXT,
  approved_by TEXT,
  notes TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (warehouse_id) REFERENCES warehouses(id),
  FOREIGN KEY (item_id) REFERENCES items(id),
  FOREIGN KEY (performed_by) REFERENCES users(id),
  FOREIGN KEY (approved_by) REFERENCES users(id)
);

-- ============================================================================
-- MATERIAL REQUEST MANAGEMENT
-- ============================================================================

CREATE TABLE IF NOT EXISTS material_requests (
  id TEXT PRIMARY KEY,
  request_number TEXT UNIQUE NOT NULL,
  crew_id TEXT NOT NULL,
  job_id TEXT,
  unit_id TEXT,
  purpose TEXT NOT NULL,
  required_location TEXT,
  status TEXT DEFAULT 'pending',         -- 'pending', 'approved', 'rejected', 'returned_for_revision', 'issued', 'completed'
  required_date DATE,
  approval_comments TEXT,
  approved_by TEXT,
  approved_at DATETIME,
  confirmed_by TEXT,
  confirmed_at DATETIME,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (crew_id) REFERENCES users(id),
  FOREIGN KEY (job_id) REFERENCES jobs(id),
  FOREIGN KEY (unit_id) REFERENCES units(id),
  FOREIGN KEY (approved_by) REFERENCES users(id),
  FOREIGN KEY (confirmed_by) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS material_request_lines (
  id TEXT PRIMARY KEY,
  material_request_id TEXT NOT NULL,
  item_id TEXT NOT NULL,
  requested_quantity REAL NOT NULL,
  approved_quantity REAL DEFAULT 0,
  issued_quantity REAL DEFAULT 0,
  unit_of_measure TEXT,
  status TEXT DEFAULT 'pending',         -- 'pending', 'approved', 'issued', 'partial', 'unavailable'
  unit_cost REAL,
  total_cost REAL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (material_request_id) REFERENCES material_requests(id) ON DELETE CASCADE,
  FOREIGN KEY (item_id) REFERENCES items(id)
);

CREATE TABLE IF NOT EXISTS material_approvals (
  id TEXT PRIMARY KEY,
  material_request_id TEXT NOT NULL,
  approver_id TEXT NOT NULL,
  action TEXT NOT NULL,                  -- 'approve', 'reject', 'return_for_revision'
  comments TEXT,
  approved_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (material_request_id) REFERENCES material_requests(id) ON DELETE CASCADE,
  FOREIGN KEY (approver_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS material_issues (
  id TEXT PRIMARY KEY,
  issue_number TEXT UNIQUE NOT NULL,
  material_request_id TEXT NOT NULL,
  item_id TEXT NOT NULL,
  issued_quantity REAL NOT NULL,
  warehouse_id TEXT NOT NULL,
  issued_by TEXT,
  issue_date DATETIME DEFAULT CURRENT_TIMESTAMP,
  notes TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (material_request_id) REFERENCES material_requests(id),
  FOREIGN KEY (item_id) REFERENCES items(id),
  FOREIGN KEY (warehouse_id) REFERENCES warehouses(id),
  FOREIGN KEY (issued_by) REFERENCES users(id)
);

-- ============================================================================
-- INDEXES FOR OPERATIONAL MODULES
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_units_code ON units(unit_code);
CREATE INDEX IF NOT EXISTS idx_units_status ON units(operational_status);
CREATE INDEX IF NOT EXISTS idx_assets_tag ON assets(asset_tag);
CREATE INDEX IF NOT EXISTS idx_assets_unit ON assets(unit_id);
CREATE INDEX IF NOT EXISTS idx_assets_serial ON assets(serial_number);
CREATE INDEX IF NOT EXISTS idx_asset_docs_asset ON asset_documents(asset_id);
CREATE INDEX IF NOT EXISTS idx_asset_history_asset ON asset_history(asset_id);

CREATE INDEX IF NOT EXISTS idx_pctgl_number ON pctgl_strings(string_number);
CREATE INDEX IF NOT EXISTS idx_pctgl_serial ON pctgl_strings(serial_number);
CREATE INDEX IF NOT EXISTS idx_pctgl_unit ON pctgl_strings(current_unit_id);
CREATE INDEX IF NOT EXISTS idx_pctgl_status ON pctgl_strings(operational_status);
CREATE INDEX IF NOT EXISTS idx_string_components_string ON string_components(string_id);
CREATE INDEX IF NOT EXISTS idx_string_usage_string ON string_usage(string_id);
CREATE INDEX IF NOT EXISTS idx_string_inspections_string ON string_inspections(string_id);

CREATE INDEX IF NOT EXISTS idx_categories_name ON categories(category_name);
CREATE INDEX IF NOT EXISTS idx_warehouses_code ON warehouses(warehouse_code);
CREATE INDEX IF NOT EXISTS idx_items_code ON items(item_code);
CREATE INDEX IF NOT EXISTS idx_items_category ON items(category_id);
CREATE INDEX IF NOT EXISTS idx_stock_balance_warehouse_item ON stock_balances(warehouse_id, item_id);
CREATE INDEX IF NOT EXISTS idx_stock_transactions_item ON stock_transactions(item_id);
CREATE INDEX IF NOT EXISTS idx_stock_transactions_type ON stock_transactions(transaction_type);
CREATE INDEX IF NOT EXISTS idx_stock_transactions_date ON stock_transactions(transaction_date);
CREATE INDEX IF NOT EXISTS idx_stock_transfers_item ON stock_transfers(item_id);
CREATE INDEX IF NOT EXISTS idx_stock_opnames_warehouse ON stock_opnames(warehouse_id);

CREATE INDEX IF NOT EXISTS idx_mr_number ON material_requests(request_number);
CREATE INDEX IF NOT EXISTS idx_mr_crew ON material_requests(crew_id);
CREATE INDEX IF NOT EXISTS idx_mr_status ON material_requests(status);
CREATE INDEX IF NOT EXISTS idx_mr_lines_request ON material_request_lines(material_request_id);
CREATE INDEX IF NOT EXISTS idx_mr_approvals_request ON material_approvals(material_request_id);
CREATE INDEX IF NOT EXISTS idx_mr_issues_request ON material_issues(material_request_id);
