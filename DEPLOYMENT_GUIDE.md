# 🚀 Panduan Lengkap Deployment CTU Integrated Operations Management System
## Untuk Pemula yang Pertama Kali Menggunakan Cloudflare

---

## 📋 DAFTAR ISI
1. [Persiapan Awal](#1-persiapan-awal)
2. [Membuat Akun Cloudflare](#2-membuat-akun-cloudflare)
3. [Setup Project Secara Local](#3-setup-project-secara-local)
4. [Konfigurasi Database D1](#4-konfigurasi-database-d1)
5. [Konfigurasi Storage Backblaze B2](#5-konfigurasi-storage-backblaze-b2)
6. [Deploy ke Cloudflare Workers](#6-deploy-ke-cloudflare-workers)
7. [Deploy Frontend ke Cloudflare Pages](#7-deploy-frontend-ke-cloudflare-pages)
8. [Testing & Verifikasi](#8-testing--verifikasi)
9. [Troubleshooting Umum](#9-troubleshooting-umum)
10. [Maintenance & Update](#10-maintenance--update)

---

## 1. PERSIAPAN AWAL

### 1.1 Software yang Harus Diinstall

| Software | Versi Minimum | Link Download |
|----------|---------------|---------------|
| **Node.js** | 18.x (LTS) | https://nodejs.org/ |
| **Git** | 2.x | https://git-scm.com/ |
| **VS Code** (opsional tapi disarankan) | Latest | https://code.visualstudio.com/ |

> ⚠️ **PENTING**: Install Node.js versi **LTS (Long Term Support)**. Jangan versi "Current" yang bisa tidak stabil.

### 1.2 Verifikasi Instalasi

Buka **Command Prompt** (Windows) / **Terminal** (Mac/Linux) dan jalankan:

```bash
node --version
# Harus muncul v18.x.x atau v20.x.x

npm --version
# Harus muncul 9.x.x atau 10.x.x

git --version
# Harus muncul git version 2.x.x
```

### 1.3 Persiapan Akun yang Dibutuhkan

1. **Cloudflare Account** (gratis) - https://dash.cloudflare.com/sign-up
2. **Backblaze B2 Account** (gratis 10GB) - https://www.backblaze.com/b2/cloud-storage.html
3. **GitHub Account** (opsional, untuk CI/CD) - https://github.com/

---

## 2. MEMBUAT AKUN CLOUDFLARE

### 2.1 Daftar Akun Baru

1. Buka https://dash.cloudflare.com/sign-up
2. Isi email & password
3. Verifikasi email
4. Login ke dashboard

### 2.2 Catat Informasi Penting

Setelah login, catat informasi berikut (akan digunakan nanti):

| Informasi | Di mana Ditemukan |
|------------|-------------------|
| **Account ID** | Dashboard → Kanan atas (profil) → "Account ID" |
| **Zone ID** (jika punya domain) | Dashboard → Pilih domain → "Zone ID" di sidebar kanan |
| **API Token** | My Profile → API Tokens → Create Token |

### 2.3 Buat API Token (Untuk Wrangler CLI)

1. Buka: https://dash.cloudflare.com/profile/api-tokens
2. Klik **"Create Token"**
3. Pilih **"Custom token"**
4. Konfigurasi:
   - **Token name**: `CTU-Ops-Wrangler`
   - **Permissions**:
     - `Account` → `D1` → `Edit`
     - `Account` → `Workers Scripts` → `Edit`
     - `Account` → `Workers KV Storage` → `Edit`
     - `Account` → `Pages` → `Edit`
     - `Zone` → `Zone` → `Read` (jika pakai custom domain)
   - **Account Resources**: `Include` → `All accounts` (atau pilih account spesifik)
   - **Zone Resources**: `All zones` (atau zona spesifik)
3. Klik **"Continue to summary"** → **"Create Token"**
4. **COPY TOKEN DAN SIMPAN** (tidak bisa dilihat lagi nanti!)

---

## 3. SETUP PROJECT SECARA LOCAL

### 3.1 Clone/Download Project

**Opsi A: Clone dari Git (jika sudah di-push)**
```bash
git clone <repository-url>
cd ctu-integrated-ops
```

**Opsi B: Extract dari ZIP**
```bash
# Extract file ZIP ke folder, lalu:
cd D:\CLAUDE NEW
```

### 3.2 Install Dependencies

```bash
# Masuk ke folder project
cd D:\CLAUDE NEW

# Install semua dependencies
npm install
```

> ⏳ Proses ini butuh 1-3 menit tergantung kecepatan internet.

### 3.3 Install Wrangler CLI (Cloudflare CLI Tool)

```bash
# Install secara global
npm install -g wrangler

# Verifikasi
wrangler --version
# Harus muncul versi terbaru (3.x.x)
```

### 3.4 Login Wrangler ke Cloudflare

```bash
wrangler login
```

- Akan membuka browser
- Pilih account Cloudflare Anda
- Klik "Allow"
- Kembali ke terminal, harus muncul: `Successfully logged in!`

> 💡 **Alternatif**: Jika `wrangler login` bermasalah, gunakan API Token:
> ```bash
> export CLOUDFLARE_API_TOKEN="your-api-token-here"
> # Windows PowerShell:
> $env:CLOUDFLARE_API_TOKEN="your-api-token-here"
> ```

---

## 4. KONFIGURASI DATABASE D1

### 4.1 Buat Database D1 Baru

```bash
# Buat database bernama ctu-integrated-ops-db
wrangler d1 create ctu-integrated-ops-db
```

**Output contoh:**
```
✅ Successfully created DB 'ctu-integrated-ops-db' in namespace 'xxx'
[[d1_databases]]
binding = "DB"
database_name = "ctu-integrated-ops-db"
database_id = "abc123-def456-ghi789"
```

### 4.2 **PENTING**: Update `wrangler.toml`

Buka file `wrangler.toml` dan **ganti `database_id`** dengan yang baru dibuat:

```toml
[[d1_databases]]
binding = "DB"
database_name = "ctu-integrated-ops-db"
database_id = "abc123-def456-ghi789"  # <-- GANTI INI!
```

### 4.3 Buat KV Namespace (Untuk Session)

```bash
# Production
wrangler kv:namespace create "SESSION_KV"

# Preview/Development
wrangler kv:namespace create "SESSION_KV" --preview
```

**Output contoh:**
```
Add the following to your wrangler.toml:
[[kv_namespaces]]
binding = "SESSION_KV"
id = "xyz789"
preview_id = "preview123"
```

Update `wrangler.toml` dengan ID yang didapat:

```toml
[[kv_namespaces]]
binding = "SESSION_KV"
id = "xyz789"
preview_id = "preview123"
```

### 4.4 Jalankan Migrasi Database (Local First)

```bash
# Jalankan migrasi ke local database (untuk development)
npm run db:migrate:local
```

**Output sukses:**
```
🚀 Applying migrations to local database...
 ✅ Migration 0001_core_schema.sql applied
 ✅ Migration 0002_operational_modules.sql applied
 ✅ Migration 0003_units_assets.sql applied
 ✅ Migration 0004_inventory_material_request.sql applied
 ✅ Migration 0005_ppe_personnel_hsse.sql applied
 ✅ Migration 0006_fuel_notifications.sql applied
 ✅ Migration 0007_personnel_hsse_training.sql applied
 🎉 All migrations applied successfully!
```

### 4.5 Verifikasi Database Local

```bash
# Cek tabel yang terbuat
wrangler d1 execute ctu-integrated-ops-db --local --command "SELECT name FROM sqlite_master WHERE type='table';"
```

### 4.6 Apply ke Production Database

```bash
# Jalankan migrasi ke production database (Cloudflare D1)
npm run db:migrate
```

---

## 5. KONFIGURASI STORAGE BACKBLAZE B2

### 5.1 Buat Akun Backblaze B2

1. Daftar di: https://www.backblaze.com/b2/cloud-storage.html
2. Verifikasi email
3. Login ke dashboard

### 5.2 Buat 2 Bucket Sesuai Kategori

Buat **2 bucket** di Backblaze B2 dengan nama dan kategori berikut:

| Bucket | Nama Bucket | Kategori/Isi | Credentials |
|--------|-------------|--------------|-------------|
| **Bucket 1** | `cloudflare-inventory` | Inventory, HSSE, Request Barang | keyID: `005844e175fd5330000000001`<br/>applicationKey: `K005JgpISvQ22GcL0iQ+tlQdDMYaZEQ` |
| **Bucket 2** | `cloudflare-ctu-pctgl` | Operation CTU, Utilisasi PCTGL, SOP CTU | keyID: `003c911c542db4a0000000003`<br/>applicationKey: `K003pAlTjtjpDHQ8vBgi1jj3jbJ2+2o` |

**Langkah di Backblaze Dashboard:**

1. Klik **"Buckets"** → **"Create a Bucket"**
2. **Bucket 1**:
   - **Bucket Name**: `cloudflare-inventory`
   - **Files are**: `Private`
   - **Encryption**: `Enabled`
   - Klik **"Create Bucket"**
   - Catat **Bucket ID** (klik bucket → "Bucket ID")
3. **Bucket 2**:
   - **Bucket Name**: `cloudflare-ctu-pctgl`
   - **Files are**: `Private`
   - **Encryption**: `Enabled`
   - Klik **"Create Bucket"**
   - Catat **Bucket ID**

### 5.3 Application Keys (Sudah Disediakan)

Dua Application Key sudah tersedia (jangan buat baru):

| Bucket | Key ID | Application Key |
|--------|--------|-----------------|
| cloudflare-inventory | `005844e175fd5330000000001` | `K005JgpISvQ22GcL0iQ+tlQdDMYaZEQ` |
| cloudflare-ctu-pctgl | `003c911c542db4a0000000003` | `K003pAlTjtjpDHQ8vBgi1jj3jbJ2+2o` |

> ⚠️ **JANGAN BUAT APPLICATION KEY BARU** - gunakan kredensial di atas.

### 5.4 Catat Informasi Bucket

| Info | Bucket 1 | Bucket 2 |
|------|----------|----------|
| **Bucket Name** | `cloudflare-inventory` | `cloudflare-ctu-pctgl` |
| **Bucket ID** | (dari dashboard) | (dari dashboard) |
| **Categories** | Inventory, HSSE, Request Barang | Operation CTU, Utilisasi PCTGL, SOP CTU |
| **Endpoint** | `s3.us-west-004.backblazeb2.com` | (sama) |

> 📝 Endpoint tergantung region. Default US West: `https://s3.us-west-004.backblazeb2.com`

### 5.5 Set Secrets di Cloudflare Workers

**Gunakan script otomatis (Direkomendasikan):**

```bash
# Linux/Mac
chmod +x scripts/setup_b2_secrets.sh
./scripts/setup_b2_secrets.sh

# Windows PowerShell
Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser
.\scripts\setup_b2_secrets.ps1
```

**Atau manual satu per satu:**

```bash
# Bucket 1: cloudflare-inventory (Inventory, HSSE, Request Barang)
wrangler secret put B2_APPLICATION_KEY_ID_1
# Input: 005844e175fd5330000000001

wrangler secret put B2_APPLICATION_KEY_1
# Input: K005JgpISvQ22GcL0iQ+tlQdDMYaZEQ

wrangler secret put B2_BUCKET_ID_1
# Input: Bucket ID dari bucket cloudflare-inventory

wrangler secret put B2_BUCKET_NAME_1
# Input: cloudflare-inventory

# Bucket 2: cloudflare-ctu-pctgl (Operation CTU, Utilisasi PCTGL, SOP CTU)
wrangler secret put B2_APPLICATION_KEY_ID_2
# Input: 003c911c542db4a0000000003

wrangler secret put B2_APPLICATION_KEY_2
# Input: K003pAlTjtjpDHQ8vBgi1jj3jbJ2+2o

wrangler secret put B2_BUCKET_ID_2
# Input: Bucket ID dari bucket cloudflare-ctu-pctgl

wrangler secret put B2_BUCKET_NAME_2
# Input: cloudflare-ctu-pctgl

# B2 Endpoint (US West default)
wrangler secret put B2_ENDPOINT
# Input: https://s3.us-west-004.backblazeb2.com

# JWT Secret (generate random string 32+ chars)
wrangler secret put JWT_SECRET
# Input: generate di https://generate-secret.vercel.app/32
```

> 💡 **Generate JWT Secret**: Buka https://generate-secret.vercel.app/32 lalu copy hasilnya.

> 💡 **Verifikasi**: Jalankan `wrangler secret list` untuk memastikan semua secret ter-set.

> 💡 **Generate JWT Secret**: Buka https://generate-secret.vercel.app/32 lalu copy hasilnya.

---

## 6. DEPLOY KE CLOUDFLARE WORKERS

### 6.1 Build & Deploy Worker

```bash
# Deploy worker ke Cloudflare
npm run deploy
```

**Output sukses:**
```
✨ Built successfully!
📦 Uploading...
✅ Uploaded!
🎉 Deployed to https://ctu-integrated-ops-worker.<your-subdomain>.workers.dev
```

### 6.2 Verifikasi Worker

Buka URL yang muncul di browser:
```
https://ctu-integrated-ops-worker.<your-subdomain>.workers.dev/api/health
```

Harus return:
```json
{
  "status": "ok",
  "app": "CTU Integrated Operations Management System",
  "environment": "production",
  "timestamp": "2026-..."
}
```

### 6.3 Test Login API

```bash
# Test login via curl
curl -X POST https://ctu-integrated-ops-worker.<your-subdomain>.workers.dev/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"superadmin","password":"admin123"}'
```

Harus return access_token dan refresh_token.

---

## 7. DEPLOY FRONTEND KE CLOUDFLARE PAGES

### 7.1 Deploy via Wrangler (Direkt)

```bash
# Deploy frontend ke Cloudflare Pages
npm run deploy:pages
```

**Output:**
```
✨ Built successfully!
📦 Uploading...
✅ Uploaded!
🎉 Deployed to https://ctu-integrated-ops.pages.dev
```

### 7.2 Atau Deploy via GitHub (Direkomendasikan untuk Production)

**Langkah di GitHub:**

1. Push project ke GitHub repository
2. Buka Cloudflare Dashboard → **Pages** → **Create a project**
3. **Connect to Git** → Pilih GitHub → Authorize → Pilih repo
4. **Build settings**:
   - **Project name**: `ctu-integrated-ops`
   - **Production branch**: `main`
   - **Build command**: `npm run build` (atau kosongkan kalau static)
   - **Build output directory**: `src/frontend`
   - **Root directory**: (kosongkan)
5. **Environment variables** (Add variable):
   - `API_BASE` = `/api` (atau URL worker production)
6. Klik **Save and Deploy**

### 7.3 Custom Domain (Opsional)

Jika punya domain sendiri:

1. Pages project → **Custom domains** → **Add custom domain**
2. Masukkan domain (contoh: `ops.ctu.company.com`)
3. Follow instruksi DNS (CNAME ke `<project>.pages.dev`)
4. Tunggu SSL certificate aktif (~5-15 menit)

### 7.4 Bind Worker ke Pages (Untuk API)

Di Pages project → **Settings** → **Functions** → **Worker bindings**:
- **Variable name**: `WORKER`
- **Worker**: `ctu-integrated-ops-worker` (nama worker yang di-deploy)

---

## 8. TESTING & VERIFIKASI

### 8.1 Checklist Testing

| Test | Cara | Expected |
|------|------|----------|
| **Health Check** | Buka `/api/health` | `{"status":"ok"}` |
| **Login** | Login `superadmin` / `admin123` | Redirect ke dashboard |
| **Dashboard** | Load halaman utama | Stats cards tampil |
| **Units CRUD** | Tambah/Edit/Hapus unit | Berhasil |
| **Material Request** | Buat request → Approve → Issue | Workflow lengkap |
| **PPE Distribution** | Receipt → Distribute → History | Terintegrasi inventory |
| **File Upload** | Upload PDF/Gambar di Documents | Tersimpan di B2 |
| **Mobile View** | Buka di HP / Chrome DevTools | Responsive, no horizontal scroll |
| **PWA Install** | "Add to Home Screen" di browser | Bisa diinstall |
| **Offline** | Matikan internet, refresh | Offline page tampil |

### 8.2 Test API Endpoints (via curl/Postman)

```bash
# 1. Health
curl https://your-worker.workers.dev/api/health

# 2. Login
curl -X POST https://your-worker.workers.dev/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"superadmin","password":"admin123"}'

# 3. Get Units (butuh token)
curl -H "Authorization: Bearer YOUR_TOKEN" \
  https://your-worker.workers.dev/api/units

# 4. Create Unit
curl -X POST -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"unit_code":"CTU-001","unit_name":"CTU Unit 1","unit_type":"ctu_unit"}' \
  https://your-worker.workers.dev/api/units
```

### 8.3 Verifikasi Database

```bash
# Cek user terbuat
wrangler d1 execute ctu-integrated-ops-db --command "SELECT * FROM users;"

# Cek roles & permissions
wrangler d1 execute ctu-integrated-ops-db --command "SELECT * FROM roles;"

# Cek tabel material_requests
wrangler d1 execute ctu-integrated-ops-db --command "SELECT * FROM material_requests;"
```

---

## 9. TROUBLESHOOTING UMUM

### 9.1 Error: "wrangler: command not found"
```bash
# Reinstall wrangler
npm uninstall -g wrangler
npm install -g wrangler

# Atau gunakan npx
npx wrangler --version
```

### 9.2 Error: "Authentication failed" / "Invalid API Token"
```bash
# Login ulang
wrangler logout
wrangler login

# Atau set env variable
export CLOUDFLARE_API_TOKEN="your-token"
# Windows:
$env:CLOUDFLARE_API_TOKEN="your-token"
```

### 9.3 Error: "D1 database not found" / "binding DB not found"
- Cek `wrangler.toml` → `database_id` harus sama dengan output `wrangler d1 create`
- Pastikan `[[d1_databases]]` binding = "DB"

### 9.4 Error: "KV namespace not found"
- Cek `wrangler.toml` → `[[kv_namespaces]]` id & preview_id harus valid
- Jalankan `wrangler kv:namespace create "SESSION_KV"` ulang

### 9.4 Error: "CORS blocked" di Frontend
- Cek `wrangler.toml` worker CORS config
- Pastikan `origin: '*'` atau domain frontend
- Pastikan `credentials: true`

### 9.5 Error: "JWT_SECRET not set"
```bash
wrangler secret put JWT_SECRET
# Input random string 32+ karakter
```

### 9.6 Error: "B2 upload failed" / "403 Forbidden"
- Cek `B2_APPLICATION_KEY_ID` & `B2_APPLICATION_KEY` benar
- Cek bucket `Private` tapi Application Key punya akses `Read and Write`
- Cek `B2_ENDPOINT` region sesuai bucket (US West = `s3.us-west-004.backblazeb2.com`)

### 9.7 Error: "Migration failed" / "table already exists"
```bash
# Reset local database
wrangler d1 execute ctu-integrated-ops-db --local --command "DROP TABLE IF EXISTS users;"
# Atau hapus folder .wrangler/state lalu jalankan migrate ulang
rm -rf .wrangler/state
npm run db:migrate:local
```

### 9.8 Frontend tidak load / blank page
- Buka DevTools (F12) → Console → Cek error
- Pastikan `API_BASE` di `app.js` benar (`/api` untuk same-origin, atau full URL worker)
- Cek service worker: Application → Service Workers → "Unregister" lalu refresh

### 9.9 PWA tidak bisa diinstall
- Pastikan `manifest.json` accessible (buka `/manifest.json` di browser)
- Pastikan HTTPS (Cloudflare Pages otomatis HTTPS)
- Pastikan `sw.js` registered (Console: "Service Worker registered")

---

## 10. MAINTENANCE & UPDATE

### 10.1 Update Code & Redeploy

```bash
# 1. Pull latest code (jika pakai git)
git pull origin main

# 2. Install dependency baru (jika ada)
npm install

# 3. Generate migration baru (jika schema berubah)
npm run db:generate
# Input nama migrasi, misal: "add_fuel_alert_threshold"

# 4. Edit file migrasi baru di migrations/xxxx_add_fuel_alert_threshold.sql

# 5. Test local
npm run db:migrate:local

# 6. Deploy worker
npm run deploy

# 7. Deploy pages (jika frontend berubah)
npm run deploy:pages

# 8. Apply migrasi ke production
npm run db:migrate
```

### 10.2 Backup Database

```bash
# Export data (untuk backup manual)
wrangler d1 execute ctu-integrated-ops-db --command ".dump" > backup_$(date +%Y%m%d).sql

# Atau gunakan Cloudflare Dashboard → D1 → Backup
```

### 10.3 Monitoring

| Metric | Cara Cek |
|--------|----------|
| **Worker Logs** | Dashboard → Workers → `ctu-integrated-ops-worker` → Logs |
| **D1 Query Stats** | Dashboard → D1 → Database → Metrics |
| **KV Usage** | Dashboard → Workers → KV → `SESSION_KV` |
| **Pages Deploy** | Dashboard → Pages → `ctu-integrated-ops` → Deployments |
| **B2 Usage** | Backblaze Dashboard → Buckets → Reports |

### 10.4 Scaling & Limits (Free Tier)

| Resource | Free Limit | Upgrade Path |
|----------|------------|--------------|
| **Workers Requests** | 100k/day | $5/month = 10M |
| **Workers CPU** | 10ms/request | $5/month = 50ms |
| **D1 Storage** | 5 GB | $5/GB/month |
| **D1 Reads** | 5M rows/day | Included in storage |
| **D1 Writes** | 100k rows/day | Included in storage |
| **KV Reads** | 100k/day | $0.50/M |
| **KV Writes** | 1k/day | $5/M |
| **Pages Requests** | Unlimited | - |
| **Pages Builds** | 500/month | $20/month = 5000 |
| **B2 Storage** | 10 GB | $6/TB/month |

---

## 🎯 QUICK REFERENCE COMMANDS

```bash
# ==================== DAILY DEVELOPMENT ====================
npm run dev                    # Local dev server (Pages + Worker)
npm run db:migrate:local       # Apply migrasi ke local D1
wrangler d1 execute ctu-integrated-ops-db --local --command "SELECT * FROM users;"

# ==================== DEPLOYMENT ====================
npm run deploy                 # Deploy Worker
npm run deploy:pages           # Deploy Pages
npm run db:migrate             # Apply migrasi ke production D1

# ==================== DEBUGGING ====================
wrangler tail                  # Live logs worker production
wrangler tail --format=json    # JSON logs
wrangler d1 execute ctu-integrated-ops-db --command "SELECT * FROM audit_logs ORDER BY timestamp DESC LIMIT 10;"

# ==================== SECRETS MANAGEMENT ====================
wrangler secret list           # List all secrets
wrangler secret put KEY_NAME   # Set secret
wrangler secret delete KEY_NAME # Delete secret

# ==================== KV OPERATIONS ====================
wrangler kv:key list --binding=SESSION_KV
wrangler kv:key get --binding=SESSION_KV "key-name"
wrangler kv:key put --binding=SESSION_KV "key-name" "value"
```

---

## 📞 BANTUAN & RESOURCE

| Resource | Link |
|----------|------|
| **Cloudflare Workers Docs** | https://developers.cloudflare.com/workers/ |
| **Cloudflare D1 Docs** | https://developers.cloudflare.com/d1/ |
| **Cloudflare Pages Docs** | https://developers.cloudflare.com/pages/ |
| **Wrangler CLI Docs** | https://developers.cloudflare.com/workers/wrangler/ |
| **Hono Framework** | https://hono.dev/ |
| **Backblaze B2 Docs** | https://www.backblaze.com/b2/docs/ |
| **PWA Checklist** | https://web.dev/pwa-checklist/ |

---

## ✅ CHECKLIST GO-LIVE

Sebelum launch ke production, pastikan:

- [ ] Semua migrasi di-apply ke production (`npm run db:migrate`)
- [ ] Semua secrets di-set di Cloudflare (JWT_SECRET, B2 keys, dll)
- [ ] Worker deploy sukses & health check OK
- [ ] Pages deploy sukses & load di browser
- [ ] Login superadmin berhasil
- [ ] Semua 11 modul accessible (cek permission)
- [ ] File upload/download ke B2 berfungsi
- [ ] PWA installable di mobile
- [ ] Offline page works
- [ ] Custom domain (jika pakai) + SSL aktif
- [ ] Backup database dilakukan
- [ ] Monitoring/logging dipantau

---

## 🎉 SELAMAT!

Sistem **CTU Integrated Operations Management System** sekarang berjalan di Cloudflare!

**URL Production:**
- **Frontend**: `https://ctu-integrated-ops.pages.dev` (atau custom domain)
- **API**: `https://ctu-integrated-ops-worker.<subdomain>.workers.dev`

**Default Login:**
- **Username**: `superadmin`
- **Password**: `admin123`

> ⚠️ **SEGERA GANTI PASSWORD DEFAULT** setelah login pertama kali!

---

*Dokumen ini dibuat untuk CTU Integrated Operations Management System v1.0.0*
*Last Updated: 2026-12-02*