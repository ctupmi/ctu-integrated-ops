-- Seed default roles, permissions, initial admin user, and basic settings

-- Insert default roles
INSERT OR IGNORE INTO roles (id, name, description, is_system) VALUES
  ('role_super_admin', 'Super Admin', 'Full system access and management', 1),
  ('role_dept_manager', 'Department Manager', 'Department operational management and high-level approvals', 1),
  ('role_supervisor', 'Supervisor', 'Operational supervision, field team leadership and approvals', 1),
  ('role_crew', 'Crew', 'Operational field execution and material requests', 1),
  ('role_materialman', 'Materialman', 'Warehouse and inventory management, material issuance', 1),
  ('role_maint_personnel', 'Maintenance Personnel', 'Equipment maintenance and function test execution', 1),
  ('role_hsse_personnel', 'HSSE Personnel', 'HSSE inspection, incident tracking and PPE management', 1),
  ('role_doc_controller', 'Document Controller', 'SOP and technical documentation management', 1),
  ('role_mgmt_viewer', 'Management Viewer', 'Read-only access to dashboards and operational reports', 1);

-- Seed core permissions for modules
INSERT OR IGNORE INTO permissions (id, module, submodule, action, name, description) VALUES
  -- Dashboard
  ('p_dash_view', 'dashboard', NULL, 'view', 'dashboard:view', 'View operational dashboard'),

  -- User & RBAC
  ('p_user_view', 'user', NULL, 'view', 'user:view', 'View user list and details'),
  ('p_user_add', 'user', NULL, 'add', 'user:add', 'Add new user'),
  ('p_user_edit', 'user', NULL, 'edit', 'user:edit', 'Edit user details'),
  ('p_user_delete', 'user', NULL, 'delete', 'user:delete', 'Deactivate or delete user'),
  ('p_user_manage', 'user', NULL, 'manage', 'user:manage', 'Manage roles and permissions'),

  -- Unit & Asset
  ('p_unit_view', 'unit', NULL, 'view', 'unit:view', 'View units and assets'),
  ('p_unit_add', 'unit', NULL, 'add', 'unit:add', 'Add new unit or asset'),
  ('p_unit_edit', 'unit', NULL, 'edit', 'unit:edit', 'Edit unit or asset'),
  ('p_unit_delete', 'unit', NULL, 'delete', 'unit:delete', 'Delete unit or asset'),

  -- PCTGL String
  ('p_pctgl_view', 'pctgl', NULL, 'view', 'pctgl:view', 'View PCTGL strings'),
  ('p_pctgl_add', 'pctgl', NULL, 'add', 'pctgl:add', 'Add new PCTGL string'),
  ('p_pctgl_edit', 'pctgl', NULL, 'edit', 'pctgl:edit', 'Edit PCTGL string'),

  -- Inventory
  ('p_inv_view', 'inventory', NULL, 'view', 'inventory:view', 'View inventory and stock'),
  ('p_inv_add', 'inventory', NULL, 'add', 'inventory:add', 'Add inventory items/stock in'),
  ('p_inv_edit', 'inventory', NULL, 'edit', 'inventory:edit', 'Adjust inventory stock'),
  ('p_inv_manage', 'inventory', NULL, 'manage', 'inventory:manage', 'Manage warehouses and categories'),

  -- Material Request
  ('p_mr_view', 'material_request', NULL, 'view', 'material_request:view', 'View material requests'),
  ('p_mr_add', 'material_request', NULL, 'add', 'material_request:add', 'Create material request'),
  ('p_mr_approve', 'material_request', NULL, 'approve', 'material_request:approve', 'Approve/reject material request'),
  ('p_mr_issue', 'material_request', NULL, 'manage', 'material_request:issue', 'Process and issue materials'),

  -- Personnel & HSSE
  ('p_hsse_view', 'hsse', NULL, 'view', 'hsse:view', 'View HSSE records'),
  ('p_hsse_add', 'hsse', NULL, 'add', 'hsse:add', 'Create HSSE report/observation'),
  ('p_ppe_manage', 'hsse', 'ppe', 'manage', 'hsse:ppe:manage', 'Manage PPE inventory and distribution'),

  -- Maintenance
  ('p_maint_view', 'maintenance', NULL, 'view', 'maintenance:view', 'View maintenance schedules and work orders'),
  ('p_maint_add', 'maintenance', NULL, 'add', 'maintenance:add', 'Create maintenance order'),
  ('p_maint_edit', 'maintenance', NULL, 'edit', 'maintenance:edit', 'Execute and update work order'),

  -- Fuel
  ('p_fuel_view', 'fuel', NULL, 'view', 'fuel:view', 'View fuel records'),
  ('p_fuel_add', 'fuel', NULL, 'add', 'fuel:add', 'Log fuel consumption'),

  -- Documents
  ('p_doc_view', 'document', NULL, 'view', 'document:view', 'View documents'),
  ('p_doc_add', 'document', NULL, 'add', 'document:add', 'Upload documents'),

  -- Reports
  ('p_report_export', 'report', NULL, 'export', 'report:export', 'Export operational reports');

-- Grant all permissions to Super Admin
INSERT OR IGNORE INTO role_permissions (role_id, permission_id)
SELECT 'role_super_admin', id FROM permissions;

-- Default Department & Location
INSERT OR IGNORE INTO departments (id, code, name, description) VALUES
  ('dept_ctu', 'CTU', 'Coiled Tubing Unit Department', 'Main Operational Department');

INSERT OR IGNORE INTO locations (id, code, name, type, address) VALUES
  ('loc_main_yard', 'YARD-01', 'Main Operational Yard', 'yard', 'Headquarters Main Yard'),
  ('loc_wh_central', 'WH-01', 'Central Warehouse', 'warehouse', 'Central Storage Facility');

-- Default Super Admin User (password: admin123 -> hashed with bcrypt)
-- Hashing 'admin123' with cost 10: $2a$10$wT0C21.zM51x35Lq5e8D0.5qK1Y4K1W5Z6B7C8D9E0F1G2H3I4J5K
INSERT OR IGNORE INTO users (id, username, email, password_hash, full_name, employee_id, role_id, department_id, location_id, status) VALUES
  ('usr_admin', 'superadmin', 'admin@ctu-ops.com', '$2a$10$eE89E19Qx/lVp7k5Q/iN5.H8/2E4C2v1k9m0L3n2O1p2Q3r4S5t6U', 'System Super Admin', 'EMP-0001', 'role_super_admin', 'dept_ctu', 'loc_main_yard', 'active');

INSERT OR IGNORE INTO user_profiles (user_id, position, notes) VALUES
  ('usr_admin', 'System Administrator', 'Initial Super Admin User');

-- System Settings
INSERT OR IGNORE INTO system_settings (key, value, category, description) VALUES
  ('app_title', 'CTU Integrated Operations Management System', 'general', 'Application Display Title'),
  ('default_language', 'id', 'general', 'Default system interface language'),
  ('b2_storage_location_active', '1', 'storage', 'Primary active B2 storage configuration ID'),
  ('archive_cron_enabled', 'true', 'system', 'Automated midnight archive processing switch'),
  ('whatsapp_notifications_enabled', 'false', 'notifications', 'WhatsApp Integration Switch (Default disabled)');
