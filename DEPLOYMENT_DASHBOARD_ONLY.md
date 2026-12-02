# 🌐 Panduan Deployment Hanya Menggunakan Cloudflare Dashboard (Web UI)
## CTU Integrated Operations Management System
### Tanpa Command Line / Terminal - 100% Via Browser

---

## 📋 PERSIAPAN SEBELUM MULAI

### File yang Harus Disiapkan
1. **Repository GitHub** - Push project ke GitHub dulu
2. **Backblaze B2 Account** - Sudah punya 2 bucket
3. **Cloudflare Account** - Sudah login di dash.cloudflare.com

---

## 🪣 LANGKAH 1: SETUP BACKBLAZE B2 (5 Menit)

### 1.1 Login ke Backblaze
1. Buka https://www.backblaze.com/b2/cloud-storage.html
2. Login dengan akun Anda

### 1.2 Buat 2 Bucket
Klik **"Buckets"** → **"Create a Bucket"** (ulangi 2x):

| Bucket | Nama | Settings |
|--------|------|----------|
| **1** | `cloudflare-inventory` | Files: Private ✓ Encryption: Enabled ✓ |
| **2** | `cloudflare-ctu-pctgl` | Files: Private ✓ Encryption: Enabled ✓ |

### 1.3 Catat Informasi Penting
Setelah bucket dibuat, klik masing-masing bucket → catat:
- **Bucket ID** (string panjang seperti `abc123def456`)
- **Bucket Name** (nama bucket)

### 1.4 Application Key (SUDAH ADA - JANGAN BUAT BARU)
Gunakan kredensial ini:

| Bucket | Key ID | Application Key |
|--------|--------|-----------------|
| cloudflare-inventory | `005844e175fd5330000000001` | `K005JgpISvQ22GcL0iQ+tlQdDMYaZEQ` |
| cloudflare-ctu-pctgl | `003c911c542db4a0000000003` | `K003pAlTjtjpDHQ8vBgi1jj3jbJ2+2o` |

---

## ☁️ LANGKAH 2: SETUP CLOUDFLARE D1 DATABASE (5 Menit)

### 2.1 Buka Cloudflare Dashboard
1. Login ke https://dash.cloudflare.com
2. Pilih **Account** Anda (kanan atas)

### 2.2 Buat Database D1
1. Menu kiri: **Workers & Pages** → **D1 SQL Database**
2. Klik **"Create Database"**
3. Nama: `ctu-integrated-ops-db`
4. Klik **"Create"**

### 2.3 Import Schema (SQL)
1. Klik database `ctu-integrated-ops-db` yang baru dibuat
2. Tab **Console** (atau **Query**)
3. **Copy-paste** isi file migrasi **satu per satu** dari folder `migrations/`:
   - `0001_core_schema.sql` → Run
   - `0002_operational_modules.sql` → Run
   - `0003_units_assets.sql` → Run
   - `0004_inventory_material_request.sql` → Run
   - `0005_ppe_personnel_hsse.sql` → Run
   - `0006_fuel_notifications.sql` → Run
   - `0007_personnel_hsse_training.sql` → Run
   - `0008_file_objects.sql` → Run

> ⚠️ **PENTING**: Jalankan **berurutan** 1-8. Tunggu sampai "Query successful" sebelum lanjut.

### 2.4 Verifikasi Tabel
Tab **Data** → pastikan ada tabel: `users`, `roles`, `permissions`, `units`, `items`, `material_requests`, `ppe_types`, `personnel`, `hsse_observations`, `incidents`, `file_objects`, `documents`, dll.

### 2.5 Catat Database ID
Di halaman database → **Settings** → catat **Database ID** (UUID panjang)

---

## 🗝️ LANGKAH 3: SETUP KV NAMESPACE (2 Menit)

### 3.1 Buat KV Namespace
1. Menu kiri: **Workers & Pages** → **KV**
2. Klik **"Create Namespace"**
3. Nama: `SESSION_KV`
4. Klik **"Add"**

### 3.2 Catat KV ID
- **KV Namespace ID** (string seperti `abc123...`)
- Klik namespace → **Settings** → catat **Preview ID** (untuk development)

---

## 🤖 LANGKAH 4: DEPLOY WORKER (BACKEND) - 10 Menit

### 4.1 Buat Worker Service
1. Menu kiri: **Workers & Pages** → **Workers**
2. Klik **"Create Service"**
3. Nama: `ctu-integrated-ops-worker`
4. **Build configuration**: 
   - **Build command**: `npm run build` (kosongkan jika error)
   - **Build output directory**: `dist` (kosongkan)
5. Klik **"Deploy"**

### 4.2 Konfigurasi Settings Worker
Masuk ke service `ctu-integrated-ops-worker` → **Settings** tab:

#### **Variables** (Environment Variables)
Klik **"Add variable"** untuk masing-masing:

| Variable Name | Value |
|---------------|-------|
| `ENVIRONMENT` | `production` |
| `APP_NAME` | `CTU Integrated Operations Management System` |
| `DEFAULT_LANGUAGE` | `id` |

#### **D1 Database Binding**
1. Scroll ke **D1 Database Bindings**
2. Klik **"Add binding"**
3. **Variable name**: `DB`
4. **Database**: pilih `ctu-integrated-ops-db`
5. Klik **"Deploy"** (muncul popup)

#### **KV Namespace Binding**
1. Scroll ke **KV Namespace Bindings**
2. Klik **"Add binding"**
3. **Variable name**: `SESSION_KV`
4. **KV Namespace**: pilih `SESSION_KV`
3. Klik **"Deploy"**

#### **R2 Bucket Binding** (Optional - untuk temp files)
1. Scroll ke **R2 Bucket Bindings**
2. Klik **"Add binding"**
3. **Variable name**: `TEMP_FILES`
4. **R2 Bucket**: buat baru `ctu-temp-files` atau pilih existing
4. Klik **"Deploy"**

#### **Triggers (Cron)**
1. Tab **Triggers** → **Cron Triggers**
2. Klik **"Add Cron Trigger"**
3. **Cron expression**: `0 17 * * *` (00:00 WIB = 17:00 UTC)
4. Klik **"Save"**

### 4.3 Secrets (PENTING - B2 Credentials)
1. Tab **Settings** → **Variables and Secrets** → **Secrets**
2. Klik **"Add Secret"** untuk **SETIAP** item berikut:

| Secret Name | Value (Input Manual) |
|-------------|---------------------|
| `JWT_SECRET` | Generate di: https://generate-secret.vercel.app/32 (copy 32+ char) |
| `B2_ENDPOINT` | `https://s3.us-west-004.backblazeb2.com` |
| `B2_APPLICATION_KEY_ID_1` | `005844e175fd5330000000001` |
| `B2_APPLICATION_KEY_1` | `K005JgpISvQ22GcL0iQ+tlQdDMYaZEQ` |
| `B2_BUCKET_ID_1` | **Bucket ID dari cloudflare-inventory** (dari Backblaze) |
| `B2_BUCKET_NAME_1` | `cloudflare-inventory` |
| `B2_APPLICATION_KEY_ID_2` | `003c911c542db4a0000000003` |
| `B2_APPLICATION_KEY_2` | `K003pAlTjtjpDHQ8vBgi1jj3jbJ2+2o` |
| `B2_BUCKET_ID_2` | **Bucket ID dari cloudflare-ctu-pctgl** (dari Backblaze) |
| `B2_BUCKET_NAME_2` | `cloudflare-ctu-pctgl` |

> ⚠️ **11 Secrets total** - pastikan semua terisi!

### 4.4 Deploy Code Worker
1. Tab **Quick Edit** (atau **Code**)
2. **Hapus semua kode** yang ada
3. **Copy-paste** isi file `src/worker/index.ts` ke editor
3. Klik **Save and Deploy** (kanan atas)

> ❗ Jika error "module not found" - lihat catatan di bawah

### 4.5 Fix Module Imports (Jika Error)
Jika error `Cannot find module` - Worker butuh bundle. Solusi:

**Opsi A: Gunakan Wrangler CLI (satu kali)**
```bash
# Di local computer sekali saja
npm install -g wrangler
wrangler login
cd project-folder
npm install
npm run deploy
```

**Opsi B: Manual Bundle via GitHub Actions** (lihat langkah 6)

---

## 📄 LANGKAH 5: DEPLOY PAGES (FRONTEND) - 5 Menit

### 5.1 Push ke GitHub (Wajib)
1. Buat repo GitHub baru: `ctu-integrated-ops`
2. Push **seluruh folder project** ke repo:
   ```bash
   git init
   git add .
   git commit -m "Initial commit"
   git remote add origin https://github.com/USERNAME/ctu-integrated-ops.git
   git push -u origin main
   ```

### 5.2 Deploy Pages via Dashboard
1. Menu kiri: **Workers & Pages** → **Pages**
2. Klik **"Create a project"**
3. **Connect to Git** → **GitHub** → Authorize
3. Pilih repo `ctu-integrated-ops`
4. **Project name**: `ctu-integrated-ops`
5. **Production branch**: `main`
6. **Build settings**:
   - **Build command**: `npm run build` (kosongkan jika static)
   - **Build output directory**: `src/frontend`
   - **Root directory**: (kosongkan)
7. Klik **"Save and Deploy"**

### 5.3 Environment Variables Pages
1. Setelah deploy, masuk project Pages
2. Tab **Settings** → **Environment variables**
3. **Add variable**:
   - `API_BASE` = `/api` (atau URL worker production: `https://ctu-integrated-ops-worker.xxx.workers.dev/api`)

### 5.4 Bind Worker ke Pages (Supaya API Jalan)
1. Masih di **Settings** → **Functions** → **Worker bindings**
2. **Variable name**: `WORKER`
3. **Worker**: pilih `ctu-integrated-ops-worker`
4. **Save** → Trigger redeploy otomatis

---

## ✅ LANGKAH 6: TESTING & VERIFIKASI (10 Menit)

### 6.1 Test Worker Health
Buka di browser:
```
https://ctu-integrated-ops-worker.<subdomain>.workers.dev/api/health
```
Harus return JSON: `{"status":"ok", ...}`

### 6.2 Test Login
Buka frontend:
```
https://ctu-integrated-ops.pages.dev
```
Login:
- **Username**: `superadmin`
- **Password**: `admin123`

### 6.3 Test Semua Modul
Cek checklist:
- [ ] Dashboard load dengan stats
- [ ] Units: Tambah/Edit/Hapus
- [ ] Inventory: Tambah item, stock balance
- [ ] Material Request: Buat → Approve → Issue
- [ ] Documents: Upload PDF → Download
- [ ] PPE: Receipt → Distribution
- [ ] Mobile view responsive

---

## 🔧 TROUBLESHOOTING UMUM

### Error: "Module not found" / "Cannot find module"
**Penyebab**: Worker butuh bundling (TypeScript → JS)
**Solusi**:
1. Gunakan GitHub Actions untuk auto-build (lihat langkah 7)
2. Atau deploy via CLI sekali: `npm run deploy`

### Error: "D1 binding not found"
Cek: Settings → D1 Database Bindings → Variable name harus `DB`

### Error: "KV binding not found"
Cek: Settings → KV Namespace Bindings → Variable name `SESSION_KV`

### Error: "Secret not found"
Cek: Settings → Secrets → Pastikan 11 secrets semua ada

### Error: CORS / 403 Forbidden
Cek: Worker CORS config di `src/worker/index.ts` sudah `origin: '*'`

### Frontend blank / tidak load API
Cek: Pages Environment Variable `API_BASE` harus `/api` atau full URL worker

---

## 🔄 LANGKAH 7: AUTO-DEPLOY VIA GITHUB ACTIONS (Opsional - 15 Menit)

### 7.1 Buat File Workflow
Di repo GitHub, buat file: `.github/workflows/deploy.yml`

```yaml
name: Deploy to Cloudflare

on:
  push:
    branches: [main]
  workflow_dispatch:

jobs:
  deploy-worker:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
      - run: npm ci
      - run: npm run deploy
        env:
          CLOUDFLARE_API_TOKEN: ${{ secrets.CLOUDFLARE_API_TOKEN }}
          CLOUDFLARE_ACCOUNT_ID: ${{ secrets.CLOUDFLARE_ACCOUNT_ID }}

  deploy-pages:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
      - run: npm ci
      - run: npm run deploy:pages
        env:
          CLOUDFLARE_API_TOKEN: ${{ secrets.CLOUDFLARE_API_TOKEN }}
          CLOUDFLARE_ACCOUNT_ID: ${{ secrets.CLOUDFLARE_ACCOUNT_ID }}
```

### 7.2 Tambah Secrets di GitHub
Repo → **Settings** → **Secrets and variables** → **Actions** → **New repository secret**:

| Secret Name | Value |
|-------------|-------|
| `CLOUDFLARE_API_TOKEN` | Dari Cloudflare: My Profile → API Tokens → Create Token (Workers & Pages Edit) |
| `CLOUDFLARE_ACCOUNT_ID` | Dari Dashboard: kanan atas profil → Account ID |

---

## 📋 CHECKLIST DEPLOYMENT SELESAI

| Step | Status |
|------|--------|
| Backblaze 2 bucket dibuat | ☐ |
| D1 Database + 8 migrasi | ☐ |
| KV Namespace dibuat | ☐ |
| Worker Service dibuat | ☐ |
| Worker Bindings (DB, KV, R2) | ☐ |
| Worker Cron Trigger (0 17 * * *) | ☐ |
| **11 Secrets** dimasukkan | ☐ |
| Worker Code deployed | ☐ |
| Pages Project + GitHub connect | ☐ |
| Pages Build output: `src/frontend` | ☐ |
| Pages Env Var `API_BASE` | ☐ |
| Pages Worker Binding `WORKER` | ☐ |
| Test Health Check OK | ☐ |
| Test Login superadmin/admin123 | ☐ |
| Test Dashboard + 3 modul | ☐ |

---

## 🎯 URL PRODUCTION AKHIR

| Service | URL Format |
|---------|------------|
| **Frontend (Pages)** | `https://ctu-integrated-ops.pages.dev` |
| **API (Worker)** | `https://ctu-integrated-ops-worker.<subdomain>.workers.dev` |
| **Health Check** | `https://ctu-integrated-ops-worker.<subdomain>.workers.dev/api/health` |

> `<subdomain>` = subdomain Cloudflare Anda (lihat di Workers dashboard)

---

## 🔐 LOGIN PERTAMA KALI

| Credential | Value |
|------------|-------|
| **Username** | `superadmin` |
| **Password** | `admin123` |

> ⚠️ **SEGERA GANTI PASSWORD** setelah login pertama!

---

## 📞 BANTUAN

Jika stuck di step mana:
1. **Cloudflare Discord**: discord.gg/cloudflare
2. **Workers Docs**: developers.cloudflare.com/workers/
3. **Pages Docs**: developers.cloudflare.com/pages/
4. **D1 Docs**: developers.cloudflare.com/d1/

---

*Deployment Guide - Dashboard Only v1.0*  
*CTU Integrated Operations Management System*  
*Last Updated: 2026-12-02*