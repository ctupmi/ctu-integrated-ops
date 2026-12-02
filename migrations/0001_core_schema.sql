-- ============================================================================
-- CTU INTEGRATED OPERATIONS MANAGEMENT SYSTEM
-- Complete Database Schema - Phase 0
-- Database: Cloudflare D1 (SQLite)
-- Language: Bahasa Indonesia
-- ============================================================================

PRAGMA foreign_keys = ON;

-- ============================================================================
-- 1. IDENTITY AND ACCESS MANAGEMENT
-- ============================================================================

-- Roles: Super Admin, Department Manager, Supervisor, Crew, Materialman, etc.
CREATE TABLE IF NOT EXISTS roles (
  id TEXT PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,
  description TEXT,
  is_system INTEGER DEFAULT 0,           -- 1 = built-in, 0 = custom role
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Permissions with module/submodule/action structure
CREATE TABLE IF NOT EXISTS permissions (
  id TEXT PRIMARY KEY,
  module TEXT NOT NULL,                  -- e.g., 'dashboard', 'unit', 'inventory'
  submodule TEXT,                        -- e.g., 'ppe', 'function_test', NULL for module-level
  action TEXT NOT NULL,                  -- 'view', 'add', 'edit', 'delete', 'approve', 'export', 'manage'
  name TEXT UNIQUE NOT NULL,             -- e.g., 'inventory:item:view'
  description TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Role-Permission mapping
CREATE TABLE IF NOT EXISTS role_permissions (
  role_id TEXT NOT NULL,
  permission_id TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (role_id, permission_id),
  FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE,
  FOREIGN KEY (permission_id) REFERENCES permissions(id) ON DELETE CASCADE
);

-- Departments (CTU Department structure)
CREATE TABLE IF NOT EXISTS departments (
  id TEXT PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Locations (warehouses, yards, field sites, offices)
CREATE TABLE IF NOT EXISTS locations (
  id TEXT PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  type TEXT NOT NULL,                    -- 'warehouse', 'yard', 'field_site', 'office'
  address TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Jobs (operational jobs/projects)
CREATE TABLE IF NOT EXISTS jobs (
  id TEXT PRIMARY KEY,
  job_number TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  client TEXT,
  location_id TEXT,
  status TEXT DEFAULT 'planned',         -- 'planned', 'ongoing', 'completed', 'cancelled'
  start_date DATE,
  end_date DATE,
  supervisor_id TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (location_id) REFERENCES locations(id),
  FOREIGN KEY (supervisor_id) REFERENCES users(id)
);

-- Users (system personnel)
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  phone TEXT,
  employee_id TEXT UNIQUE,
  role_id TEXT NOT NULL,
  department_id TEXT,
  location_id TEXT,
  status TEXT DEFAULT 'active',          -- 'active', 'inactive', 'suspended'
  last_login DATETIME,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (role_id) REFERENCES roles(id),
  FOREIGN KEY (department_id) REFERENCES departments(id),
  FOREIGN KEY (location_id) REFERENCES locations(id)
);

-- User profiles (extended user info)
CREATE TABLE IF NOT EXISTS user_profiles (
  user_id TEXT PRIMARY KEY,
  avatar_url TEXT,
  position TEXT,
  certifications TEXT,                   -- JSON array
  emergency_contact TEXT,
  notes TEXT,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- User roles (many-to-many for custom role assignment)
CREATE TABLE IF NOT EXISTS user_roles (
  user_id TEXT NOT NULL,
  role_id TEXT NOT NULL,
  assigned_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  assigned_by TEXT,
  PRIMARY KEY (user_id, role_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE
);

-- ============================================================================
-- 2. AUDIT TRAIL AND SYSTEM LOGS
-- ============================================================================

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  action TEXT NOT NULL,                  -- 'create', 'update', 'delete', 'login', 'approve', etc.
  module TEXT NOT NULL,
  record_id TEXT,
  old_values TEXT,                       -- JSON
  new_values TEXT,                       -- JSON
  ip_address TEXT,
  user_agent TEXT,
  timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS system_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  category TEXT DEFAULT 'general',
  description TEXT,
  updated_by TEXT,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (updated_by) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS job_queue (
  id TEXT PRIMARY KEY,
  job_type TEXT NOT NULL,                -- 'archive', 'notification', 'export', 'maintenance'
  payload TEXT,                          -- JSON
  status TEXT DEFAULT 'pending',         -- 'pending', 'processing', 'completed', 'failed'
  attempts INTEGER DEFAULT 0,
  max_attempts INTEGER DEFAULT 3,
  error_message TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  processed_at DATETIME
);

-- ============================================================================
-- INDEXES FOR CORE TABLES
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role_id);
CREATE INDEX IF NOT EXISTS idx_users_status ON users(status);
CREATE INDEX IF NOT EXISTS idx_permissions_module ON permissions(module);
CREATE INDEX IF NOT EXISTS idx_permissions_name ON permissions(name);
CREATE INDEX IF NOT EXISTS idx_role_permissions_role ON role_permissions(role_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_user ON audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_module ON audit_logs(module);
CREATE INDEX IF NOT EXISTS idx_audit_logs_timestamp ON audit_logs(timestamp);
CREATE INDEX IF NOT EXISTS idx_job_queue_status ON job_queue(status);
CREATE INDEX IF NOT EXISTS idx_job_queue_type ON job_queue(job_type);

-- ============================================================================
-- SEED DATA: DEFAULT ROLES
-- ============================================================================

INSERT OR IGNORE INTO roles (id, name, description, is_system) VALUES
  ('role_super_admin',   'Super Admin',   'Full system access and management', 1),
  ('role_dept_manager',  'Department Manager', 'Department operational management and high-level approvals', 1),
  ('role_supervisor',    'Supervisor',    'Operational supervision, field team leadership and approvals', 1),
  ('role_crew',          'Crew',          'Operational field execution and material requests', 1),
  ('role_materialman',   'Materialman',   'Warehouse and inventory management, material issuance', 1),
  ('role_maint_personnel','Maintenance Personnel','Equipment maintenance and function test execution', 1),
  ('role_hsse_personnel','HSSE Personnel','HSSE inspection, incident tracking and PPE management', 1),
  ('role_doc_controller','Document Controller','SOP and technical documentation management', 1),
  ('role_mgmt_viewer',   'Management Viewer','Read-only access to dashboards and operational reports', 1);

-- ============================================================================
-- SEED DATA: DEFAULT PERMISSIONS
-- ============================================================================

INSERT OR IGNORE INTO permissions (id, module, submodule, action, name, description) VALUES
  -- Dashboard
  ('p_dash_view', 'dashboard', NULL, 'view', 'dashboard:view', 'View operational dashboard'),

  -- User & RBAC
  ('p_user_view', 'user', NULL, 'view', 'user:view', 'View user list and details'),
  ('p_user_add',  'user', NULL, 'add',    'user:add',    'Add new user'),
  ('p_user_edit', 'user', NULL, 'edit',   'user:edit',   'Edit user details'),
  ('p_user_delete','user', NULL, 'delete','user:delete', 'Deactivate or delete user'),
  ('p_user_manage','user', NULL, 'manage','user:manage', 'Manage roles and permissions'),

  -- Unit & Asset
  ('p_unit_view', 'unit', NULL, 'view', 'unit:view', 'View units and assets'),
  ('p_unit_add',  'unit', NULL, 'add',    'unit:add',    'Add new unit or asset'),
  ('p_unit_edit', 'unit', NULL, 'edit',   'unit:edit',   'Edit unit or asset'),
  ('p_unit_delete','unit', NULL, 'delete','unit:delete', 'Delete unit or asset'),

  -- PCTGL String
  ('p_pctgl_view', 'pctgl', NULL, 'view', 'pctgl:view', 'View PCTGL strings'),
  ('p_pctgl_add',  'pctgl', NULL, 'add',    'pctgl:add',    'Add new PCTGL string'),
  ('p_pctgl_edit', 'pctgl', NULL, 'edit',   'pctgl:edit',   'Edit PCTGL string'),

  -- Inventory
  ('p_inv_view', 'inventory', NULL, 'view', 'inventory:view', 'View inventory and stock'),
  ('p_inv_add',  'inventory', NULL, 'add',    'inventory:add',    'Add inventory items/stock in'),
  ('p_inv_edit', 'inventory', NULL, 'edit',   'inventory:edit',   'Adjust inventory stock'),
  ('p_inv_manage','inventory', NULL, 'manage','inventory:manage', 'Manage warehouses and categories'),

  -- Material Request
  ('p_mr_view', 'material_request', NULL, 'view', 'material_request:view', 'View material requests'),
  ('p_mr_add',  'material_request', NULL, 'add',    'material_request:add',    'Create material request'),
  ('p_mr_approve','material_request', NULL, 'approve','material_request:approve', 'Approve/reject material request'),
  ('p_mr_issue', 'material_request', NULL, 'manage','material_request:issue', 'Process and issue materials'),

  -- HSSE & PPE
  ('p_hsse_view', 'hsse', NULL, 'view', 'hsse:view', 'View HSSE records'),
  ('p_hsse_add',  'hsse', NULL, 'add',    'hsse:add',    'Create HSSE report/observation'),
  ('p_ppe_manage','hsse', 'ppe', 'manage','hsse:ppe:manage', 'Manage PPE inventory and distribution'),

  -- Maintenance
  ('p_maint_view', 'maintenance', NULL, 'view', 'maintenance:view', 'View maintenance schedules and work orders'),
  ('p_maint_add',  'maintenance', NULL, 'add',    'maintenance:add',    'Create maintenance order'),
  ('p_maint_edit', 'maintenance', NULL, 'edit',   'maintenance:edit',   'Execute and update work order'),

  -- Fuel
  ('p_fuel_view', 'fuel', NULL, 'view', 'fuel:view', 'View fuel records'),
  ('p_fuel_add',  'fuel', NULL, 'add',    'fuel:add',    'Log fuel consumption'),

  -- Documents
  ('p_doc_view', 'document', NULL, 'view', 'document:view', 'View documents'),
  ('p_doc_add',  'document', NULL, 'add',    'document:add',    'Upload documents'),

  -- Reports
  ('p_report_export','report', NULL, 'export','report:export', 'Export operational reports');

-- Grant all permissions to Super Admin
INSERT OR IGNORE INTO role_permissions (role_id, permission_id)
SELECT 'role_super_admin', id FROM permissions;

-- ============================================================================
-- SEED DATA: DEFAULT DEPARTMENTS & LOCATIONS
-- ============================================================================

INSERT OR IGNORE INTO departments (id, code, name, description) VALUES
  ('dept_ctu', 'CTU', 'Coiled Tubing Unit Department', 'Main Operational Department');

INSERT OR IGNORE INTO locations (id, code, name, type, address) VALUES
  ('loc_main_yard', 'YARD-01', 'Main Operational Yard', 'yard', 'Headquarters Main Yard'),
  ('loc_wh_central', 'WH-01', 'Central Warehouse', 'warehouse', 'Central Storage Facility'),
  ('loc_office', 'OFF-01', 'Main Office', 'office', 'Administration Office');

-- ============================================================================
-- SEED DATA: DEFAULT SUPER ADMIN USER
-- Password: admin123 (bcrypt hashed)
-- ============================================================================

INSERT OR IGNORE INTO users (id, username, email, password_hash, full_name, employee_id, role_id, department_id, location_id, status) VALUES
  ('usr_admin', 'superadmin', 'admin@ctu-ops.com', '$2a$10$eE89E19Qx/lVp7k5Q/iN5.H8/2E4C2v1k9m0L3n2O1p2Q3r4S5t6U', 'System Super Admin', 'EMP-0001', 'role_super_admin', 'dept_ctu', 'loc_main_yard', 'active');

INSERT OR IGNORE INTO user_profiles (user_id, position, notes) VALUES
  ('usr_admin', 'System Administrator', 'Initial Super Admin User');

-- ============================================================================
-- SEED DATA: SYSTEM SETTINGS
-- ============================================================================

INSERT OR IGNORE INTO system_settings (key, value, category, description) VALUES
  ('app_title', 'CTU Integrated Operations Management System', 'general', 'Application Display Title'),
  ('default_language', 'id', 'general', 'Default system interface language'),
  ('b2_storage_location_active', '1', 'storage', 'Primary active B2 storage configuration ID'),
  ('archive_cron_enabled', 'true', 'system', 'Automated midnight archive processing switch'),
  ('whatsapp_notifications_enabled', 'false', 'notifications', 'WhatsApp Integration Switch (Default disabled)'),
  ('pdf_optimization_enabled', 'true', 'storage', 'PDF optimization switch'),
  ('photo_compression_quality', '75', 'storage', 'Photo compression quality percentage'),
  ('notification_check_interval_hours', '24', 'notifications', 'Notification check interval in hours');
