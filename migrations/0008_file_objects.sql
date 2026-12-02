-- ============================================================================
-- CTU INTEGRATED OPERATIONS MANAGEMENT SYSTEM
-- Schema Migration 0008: File Objects & Storage
-- ============================================================================

PRAGMA foreign_keys = ON;

-- File Objects (metadata for files stored in Backblaze B2)
CREATE TABLE IF NOT EXISTS file_objects (
  id TEXT PRIMARY KEY,
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  file_size INTEGER NOT NULL,
  b2_bucket_id TEXT NOT NULL,
  b2_object_key TEXT NOT NULL,
  b2_file_id TEXT,                 -- B2 file ID returned after upload
  checksum_sha1 TEXT,              -- SHA1 checksum for verification
  uploaded_by TEXT,
  uploaded_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (uploaded_by) REFERENCES users(id)
);

-- Archive Jobs (for scheduled archive processing at 00:00 WIB)
CREATE TABLE IF NOT EXISTS archive_jobs (
  id TEXT PRIMARY KEY,
  file_object_id TEXT NOT NULL,
  source_bucket_id TEXT NOT NULL,
  destination_bucket_id TEXT NOT NULL,
  status TEXT DEFAULT 'pending',        -- 'pending', 'processing', 'verified', 'failed', 'retry'
  attempts INTEGER DEFAULT 0,
  max_attempts INTEGER DEFAULT 3,
  error_message TEXT,
  source_file_size INTEGER,
  destination_file_size INTEGER,
  checksum_verified BOOLEAN DEFAULT 0,
  started_at DATETIME,
  completed_at DATETIME,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (file_object_id) REFERENCES file_objects(id),
  FOREIGN KEY (source_bucket_id) REFERENCES storage_locations(id),
  FOREIGN KEY (destination_bucket_id) REFERENCES storage_locations(id)
);

-- Archive Logs
CREATE TABLE IF NOT EXISTS archive_logs (
  id TEXT PRIMARY KEY,
  archive_job_id TEXT NOT NULL,
  action TEXT NOT NULL,                 -- 'start', 'upload', 'verify', 'complete', 'retry', 'fail'
  status TEXT NOT NULL,                 -- 'success', 'failed'
  message TEXT,
  file_size INTEGER,
  duration_ms INTEGER,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (archive_job_id) REFERENCES archive_jobs(id) ON DELETE CASCADE
);

-- Storage Locations (B2 bucket configurations)
CREATE TABLE IF NOT EXISTS storage_locations (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,                   -- e.g., 'Primary B2', 'Secondary B2'
  bucket_id TEXT UNIQUE NOT NULL,
  bucket_name TEXT NOT NULL,
  endpoint TEXT NOT NULL,               -- e.g., 'https://s3.us-west-004.backblazeb2.com'
  region TEXT,
  is_active INTEGER DEFAULT 1,
  is_primary INTEGER DEFAULT 0,
  description TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Documents (document management)
CREATE TABLE IF NOT EXISTS documents (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  category_id TEXT,
  file_object_id TEXT NOT NULL,
  document_type TEXT,                   -- 'sop', 'manual', 'form', 'certificate', 'drawing', 'report'
  version TEXT,
  effective_date DATE,
  expiry_date DATE,
  linked_to_type TEXT,                  -- 'unit', 'asset', 'personnel', 'maintenance', 'material_request', 'incident'
  linked_to_id TEXT,
  uploaded_by TEXT NOT NULL,
  notes TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (category_id) REFERENCES document_categories(id),
  FOREIGN KEY (file_object_id) REFERENCES file_objects(id),
  FOREIGN KEY (uploaded_by) REFERENCES users(id)
);

-- Document Categories
CREATE TABLE IF NOT EXISTS document_categories (
  id TEXT PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,
  code TEXT UNIQUE NOT NULL,
  description TEXT,
  parent_id TEXT,                       -- For hierarchical categories
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (parent_id) REFERENCES document_categories(id)
);

-- Document Versions
CREATE TABLE IF NOT EXISTS document_versions (
  id TEXT PRIMARY KEY,
  document_id TEXT NOT NULL,
  version TEXT NOT NULL,
  file_object_id TEXT NOT NULL,
  change_summary TEXT,
  created_by TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE,
  FOREIGN KEY (file_object_id) REFERENCES file_objects(id),
  FOREIGN KEY (created_by) REFERENCES users(id)
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_file_objects_bucket ON file_objects(b2_bucket_id);
CREATE INDEX IF NOT EXISTS idx_file_objects_uploaded_by ON file_objects(uploaded_by);
CREATE INDEX IF NOT EXISTS idx_archive_jobs_status ON archive_jobs(status);
CREATE INDEX IF NOT EXISTS idx_archive_jobs_file ON archive_jobs(file_object_id);
CREATE INDEX IF NOT EXISTS idx_archive_logs_job ON archive_logs(archive_job_id);
CREATE INDEX IF NOT EXISTS idx_documents_category ON documents(category_id);
CREATE INDEX IF NOT EXISTS idx_documents_linked ON documents(linked_to_type, linked_to_id);
CREATE INDEX IF NOT EXISTS idx_documents_file ON documents(file_object_id);
CREATE INDEX IF NOT EXISTS idx_document_versions_doc ON document_versions(document_id);
CREATE INDEX IF NOT EXISTS idx_document_categories_parent ON document_categories(parent_id);

-- Seed default storage locations (will be updated with actual B2 credentials via secrets)
INSERT OR IGNORE INTO storage_locations (id, name, bucket_id, bucket_name, endpoint, region, is_active, is_primary, description) VALUES
  ('storage_primary', 'Primary B2 Storage', 'B2_BUCKET_ID_1_PLACEHOLDER', 'B2_BUCKET_NAME_1_PLACEHOLDER', 'https://s3.us-west-004.backblazeb2.com', 'us-west-004', 1, 1, 'Primary Backblaze B2 bucket for operational files'),
  ('storage_secondary', 'Secondary B2 Storage', 'B2_BUCKET_ID_2_PLACEHOLDER', 'B2_BUCKET_NAME_2_PLACEHOLDER', 'https://s3.us-west-004.backblazeb2.com', 'us-west-004', 1, 0, 'Secondary Backblaze B2 bucket for backup/archive');

-- Seed default document categories
INSERT OR IGNORE INTO document_categories (id, code, name, description) VALUES
  ('doc_cat_sop', 'SOP', 'Standard Operating Procedures', 'Prosedur operasional standar'),
  ('doc_cat_manual', 'MANUAL', 'Technical Manuals', 'Manual teknis peralatan'),
  ('doc_cat_form', 'FORM', 'Operational Forms', 'Formulir operasional'),
  ('doc_cat_cert', 'CERT', 'Certificates & Permits', 'Sertifikat dan izin'),
  ('doc_cat_drawing', 'DWG', 'Engineering Drawings', 'Gambar teknis dan skema'),
  ('doc_cat_report', 'RPT', 'Reports', 'Laporan operasional'),
  ('doc_cat_hsse', 'HSSE', 'HSSE Documents', 'Dokumen HSSE'),
  ('doc_cat_legal', 'LEGAL', 'Legal & Contracts', 'Dokumen hukum dan kontrak');