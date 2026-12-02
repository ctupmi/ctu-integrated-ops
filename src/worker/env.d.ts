export interface Env {
  DB: D1Database;
  SESSION_KV: KVNamespace;
  TEMP_FILES: R2Bucket;

  // Environment variables
  ENVIRONMENT: string;
  APP_NAME: string;
  DEFAULT_LANGUAGE: string;
  JWT_SECRET: string;

  // Backblaze B2 credentials - Bucket 1: cloudflare-inventory
  // Categories: Inventory, HSSE, Request Barang
  B2_APPLICATION_KEY_ID_1: string;
  B2_APPLICATION_KEY_1: string;
  B2_BUCKET_ID_1: string;
  B2_BUCKET_NAME_1: string;

  // Backblaze B2 credentials - Bucket 2: cloudflare-ctu-pctgl
  // Categories: Operation CTU, Utilisasi PCTGL, SOP CTU
  B2_APPLICATION_KEY_ID_2: string;
  B2_APPLICATION_KEY_2: string;
  B2_BUCKET_ID_2: string;
  B2_BUCKET_NAME_2: string;

  // Common B2 endpoint
  B2_ENDPOINT: string;
}

export type Role =
  | 'Super Admin'
  | 'Department Manager'
  | 'Supervisor'
  | 'Crew'
  | 'Materialman'
  | 'Maintenance Personnel'
  | 'HSSE Personnel'
  | 'Document Controller'
  | 'Management Viewer';

export interface UserContext {
  id: string;
  username: string;
  email: string;
  full_name: string;
  role_id: string;
  role_name: Role;
  department_id?: string;
  location_id?: string;
  permissions: string[];
}