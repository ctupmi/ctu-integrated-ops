-- ============================================================================
-- CTU INTEGRATED OPERATIONS MANAGEMENT SYSTEM
-- Schema Migration 0006: Fuel Management & Notifications
-- ============================================================================

PRAGMA foreign_keys = ON;

-- ============================================================================
-- FUEL MANAGEMENT
-- ============================================================================

CREATE TABLE IF NOT EXISTS fuel_transactions (
  id TEXT PRIMARY KEY,
  unit_id TEXT NOT NULL,                 -- Unit that consumed fuel
  fuel_date DATE NOT NULL,               -- Date of fuel transaction
  fuel_volume REAL NOT NULL,             -- Volume of fuel in liters or gallons
  engine_hours REAL,                     -- Engine hours at time of fueling
  odometer REAL,                         -- Odometer reading at time of fueling
  location TEXT,                         -- Fueling location
  cost_per_liter REAL,                     -- Cost per liter/gallon
  total_cost REAL,                       -- Total cost
  notes TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (unit_id) REFERENCES units(id)
);

-- ============================================================================
-- NOTIFICATIONS
-- ============================================================================

CREATE TABLE IF NOT EXISTS notification_rules (
  id TEXT PRIMARY KEY,
  module TEXT NOT NULL,                  -- 'maintenance', 'inventory', 'ppe', etc.
  action TEXT NOT NULL,                  -- 'create', 'update', 'delete', 'approve', 'expire', etc.
  enabled BOOLEAN DEFAULT 1,
  interval_hours INTEGER DEFAULT 0,      -- For periodic checks
  recipients JSON,                       -- Array of user IDs or role IDs
  description TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  message TEXT NOT NULL,
  module TEXT NOT NULL,
  action TEXT NOT NULL,
  title TEXT NOT NULL,                   -- Short title for UI
  is_read BOOLEAN DEFAULT 0,
  read_at DATETIME,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  expires_at DATETIME,                     -- Optional expiration date
  FOREIGN KEY (module) REFERENCES system_settings(key) -- Temporary, better design elsewhere
);

CREATE TABLE IF NOT EXISTS notification_recipients (
  id TEXT PRIMARY KEY,
  notification_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  role_id TEXT,                          -- e.g., 'Super Admin', 'Department Manager'
  unit_id TEXT,                          -- For unit-specific notifications
  location_id TEXT,
  read_at DATETIME,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (notification_id) REFERENCES notifications(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (role_id) REFERENCES roles(id),
  FOREIGN KEY (unit_id) REFERENCES units(id),
  FOREIGN KEY (location_id) REFERENCES locations(id)
);

-- ============================================================================
-- NOTIFICATION TYPES (for easier filtering and management)
-- ============================================================================

CREATE TABLE IF NOT EXISTS notification_types (
  id TEXT PRIMARY KEY,
  category TEXT NOT NULL,                -- 'maintenance', 'inventory', 'ppe', 'fuel', 'document', 'user', 'system'
  type TEXT NOT NULL,                    -- 'reminder', 'approval', 'warning', 'success', 'error', 'alert'
  description TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_fuel_unit_date ON fuel_transactions(unit_id, fuel_date);
CREATE INDEX IF NOT EXISTS idx_notifications_module ON notifications(module);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notification_recipients(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_status ON notifications(is_read);
CREATE INDEX IF NOT EXISTS idx_notification_types_category ON notification_types(category);
CREATE INDEX IF NOT EXISTS idx_notification_types_type ON notification_types(type);