-- CTU Integrated Operations Management System
-- Schema Migration 0004: Inventory & Material Request

PRAGMA foreign_keys = ON;

-- Inventory Categories
CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  category_code TEXT UNIQUE NOT NULL,
  category_name TEXT UNIQUE NOT NULL,
  description TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Warehouses
CREATE TABLE IF NOT EXISTS warehouses (
  id TEXT PRIMARY KEY,
  warehouse_code TEXT UNIQUE NOT NULL,
  warehouse_name TEXT NOT NULL,
  location_id TEXT,
  type TEXT DEFAULT 'storage', -- 'storage', 'consignment', 'yard'
  description TEXT,
  is_active INTEGER DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (location_id) REFERENCES locations(id)
);

-- Items
CREATE TABLE IF NOT EXISTS items (
  id TEXT PRIMARY KEY,
  item_code TEXT UNIQUE NOT NULL,
  item_name TEXT NOT NULL,
  category_id TEXT,
  unit_of_measure TEXT DEFAULT 'pcs', -- pcs, kg, liter, meter, box, set
  minimum_stock REAL DEFAULT 0,
  reorder_level REAL DEFAULT 0,
  description TEXT,
  image_url TEXT,
  is_active INTEGER DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (category_id) REFERENCES categories(id)
);

-- Stock Balances per warehouse/item
CREATE TABLE IF NOT EXISTS stock_balances (
  id TEXT PRIMARY KEY,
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

-- Stock Transactions
CREATE TABLE IF NOT EXISTS stock_transactions (
  id TEXT PRIMARY KEY,
  transaction_number TEXT UNIQUE NOT NULL,
  warehouse_id TEXT NOT NULL,
  item_id TEXT NOT NULL,
  transaction_type TEXT NOT NULL, -- 'stock_in', 'stock_out', 'transfer_in', 'transfer_out', 'adjustment', 'ppe_receipt', 'ppe_distribution', 'ppe_return'
  quantity REAL NOT NULL,
  reference_type TEXT, -- 'material_request', 'ppe_receipt', 'ppe_distribution', 'ppe_return', 'stock_opname'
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

-- Stock Transfer between warehouses
CREATE TABLE IF NOT EXISTS stock_transfers (
  id TEXT PRIMARY KEY,
  transfer_number TEXT UNIQUE NOT NULL,
  source_warehouse_id TEXT NOT NULL,
  dest_warehouse_id TEXT NOT NULL,
  item_id TEXT NOT NULL,
  quantity REAL NOT NULL,
  status TEXT DEFAULT 'pending', -- 'pending', 'in_transit', 'completed', 'cancelled'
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

-- Stock Opname
CREATE TABLE IF NOT EXISTS stock_opnames (
  id TEXT PRIMARY KEY,
  opname_number TEXT UNIQUE NOT NULL,
  warehouse_id TEXT NOT NULL,
  item_id TEXT NOT NULL,
  system_quantity REAL NOT NULL,
  physical_quantity REAL NOT NULL,
  difference REAL NOT NULL,
  status TEXT DEFAULT 'open', -- 'open', 'approved', 'rejected'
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

-- Material Requests
CREATE TABLE IF NOT EXISTS material_requests (
  id TEXT PRIMARY KEY,
  request_number TEXT UNIQUE NOT NULL,
  crew_id TEXT NOT NULL,
  job_id TEXT,
  unit_id TEXT,
  purpose TEXT NOT NULL,
  required_location TEXT,
  status TEXT DEFAULT 'pending', -- 'pending', 'approved', 'rejected', 'returned_for_revision', 'issued', 'completed'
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

-- Material Request Lines
CREATE TABLE IF NOT EXISTS material_request_lines (
  id TEXT PRIMARY KEY,
  material_request_id TEXT NOT NULL,
  item_id TEXT NOT NULL,
  requested_quantity REAL NOT NULL,
  approved_quantity REAL DEFAULT 0,
  issued_quantity REAL DEFAULT 0,
  unit_of_measure TEXT,
  status TEXT DEFAULT 'pending', -- 'pending', 'approved', 'issued', 'partial', 'unavailable'
  unit_cost REAL,
  total_cost REAL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (material_request_id) REFERENCES material_requests(id) ON DELETE CASCADE,
  FOREIGN KEY (item_id) REFERENCES items(id)
);

-- Material Approvals
CREATE TABLE IF NOT EXISTS material_approvals (
  id TEXT PRIMARY KEY,
  material_request_id TEXT NOT NULL,
  approver_id TEXT NOT NULL,
  action TEXT NOT NULL, -- 'approve', 'reject', 'return_for_revision'
  comments TEXT,
  approved_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (material_request_id) REFERENCES material_requests(id) ON DELETE CASCADE,
  FOREIGN KEY (approver_id) REFERENCES users(id)
);

-- Material Issues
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

-- Indexes
CREATE INDEX IF NOT EXISTS idx_items_code ON items(item_code);
CREATE INDEX IF NOT EXISTS idx_items_category ON items(category_id);
CREATE INDEX IF NOT EXISTS idx_stock_balance_warehouse_item ON stock_balances(warehouse_id, item_id);
CREATE INDEX IF NOT EXISTS idx_stock_transactions_item ON stock_transactions(item_id);
CREATE INDEX IF NOT EXISTS idx_stock_transactions_type ON stock_transactions(transaction_type);
CREATE INDEX IF NOT EXISTS idx_stock_transactions_date ON stock_transactions(transaction_date);
CREATE INDEX IF NOT EXISTS idx_mr_number ON material_requests(request_number);
CREATE INDEX IF NOT EXISTS idx_mr_crew ON material_requests(crew_id);
CREATE INDEX IF NOT EXISTS idx_mr_status ON material_requests(status);