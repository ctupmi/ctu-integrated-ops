# 🧪 Test Plan & Verification Checklist
## CTU Integrated Operations Management System

---

## 📋 OVERVIEW

Dokumen ini berisi langkah-langkah testing komprehensif untuk memverifikasi semua fitur sistem berfungsi dengan benar sebelum dan sesudah deployment.

---

## 🔧 PREREQUISITE CHECKLIST

### Local Development Environment
- [ ] Node.js 18+ installed (`node --version`)
- [ ] npm 9+ installed (`npm --version`)
- [ ] Git installed (`git --version`)
- [ ] Wrangler CLI installed globally (`npm install -g wrangler`)
- [ ] Project dependencies installed (`npm install`)

### Cloudflare Account Setup
- [ ] Cloudflare account created
- [ ] API Token created with proper permissions
- [ ] `wrangler login` successful
- [ ] D1 database created (`wrangler d1 create`)
- [ ] KV namespace created (`wrangler kv:namespace create`)
- [ ] Backblaze B2 account created
- [ ] B2 Application Key created
- [ ] 2 B2 Buckets created (primary & secondary)
- [ ] All secrets set via `wrangler secret put`

---

## 🗄️ DATABASE MIGRATION TESTS

### Local Migration
```bash
npm run db:migrate:local
```
- [ ] Migration 0001_core_schema.sql applied
- [ ] Migration 0002_operational_modules.sql applied
- [ ] Migration 0003_units_assets.sql applied
- [ ] Migration 0004_inventory_material_request.sql applied
- [ ] Migration 0005_ppe_personnel_hsse.sql applied
- [ ] Migration 0006_fuel_notifications.sql applied
- [ ] Migration 0007_personnel_hsse_training.sql applied
- [ ] Migration 0008_file_objects.sql applied

### Verify Tables Created
```bash
wrangler d1 execute ctu-integrated-ops-db --local --command "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name;"
```
Expected tables (25+):
- [ ] audit_logs
- [ ] archive_jobs
- [ ] archive_logs
- [ ] assets
- [ ] asset_documents
- [ ] asset_history
- [ ] categories
- [ ] corrective_actions
- [ ] departments
- [ ] document_categories
- [ ] document_versions
- [ ] documents
- [ ] file_objects
- [ ] fuel_transactions
- [ ] hsse_observations
- [ ] incidents
- [ ] items
- [ ] jobs
- [ ] locations
- [ ] material_approvals
- [ ] material_issues
- [ ] material_request_lines
- [ ] material_requests
- [ ] notification_recipients
- [ ] notification_rules
- [ ] notification_types
- [ ] notifications
- [ ] personnel
- [ ] personnel_certificates
- [ ] ppe_acknowledgements
- [ ] ppe_distributions
- [ ] ppe_inspections
- [ ] ppe_personnel_history
- [ ] ppe_receipts
- [ ] ppe_replacements
- [ ] ppe_types
- [ ] roles
- [ ] stock_balances
- [ ] stock_opnames
- [ ] stock_transactions
- [ ] stock_transfers
- [ ] storage_locations
- [ ] string_components
- [ ] string_inspections
- [ ] string_usage
- [ ] system_settings
- [ ] toolbox_meetings
- [ ] training_records
- [ ] units
- [ ] user_profiles
- [ ] user_roles
- [ ] users
- [ ] warehouses

### Verify Seed Data
```bash
wrangler d1 execute ctu-integrated-ops-db --local --command "SELECT * FROM roles;"
```
- [ ] 9 default roles exist
- [ ] Super Admin role has is_system=1

```bash
wrangler d1 execute ctu-integrated-ops-db --local --command "SELECT COUNT(*) as count FROM permissions;"
```
- [ ] 33 permissions exist

```bash
wrangler d1 execute ctu-integrated-ops-db --local --command "SELECT * FROM users WHERE username='superadmin';"
```
- [ ] Superadmin user exists
- [ ] Password hash present
- [ ] role_id = 'role_super_admin'

```bash
wrangler d1 execute ctu-integrated-ops-db --local --command "SELECT * FROM departments;"
```
- [ ] CTU department exists

```bash
wrangler d1 execute ctu-integrated-ops-db --local --command "SELECT * FROM locations;"
```
- [ ] 3 locations exist (YARD-01, WH-01, OFF-01)

```bash
wrangler d1 execute ctu-integrated-ops-db --local --command "SELECT * FROM storage_locations;"
```
- [ ] 2 storage locations exist (primary & secondary)

```bash
wrangler d1 execute ctu-integrated-ops-db --local --command "SELECT * FROM document_categories;"
```
- [ ] 8 document categories exist

---

## 🔐 AUTHENTICATION TESTS

### Start Local Dev Server
```bash
npm run dev
```
Server runs at `http://localhost:8788` (or similar)

### Test Health Endpoint
```bash
curl http://localhost:8788/api/health
```
Expected:
```json
{
  "status": "ok",
  "app": "CTU Integrated Operations Management System",
  "environment": "development",
  "timestamp": "2026-..."
}
```

### Test Login API
```bash
curl -X POST http://localhost:8788/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"superadmin","password":"admin123"}'
```
Expected:
- [ ] HTTP 200
- [ ] Response contains `access_token`
- [ ] Response contains `refresh_token`
- [ ] Response contains `user` object with permissions

### Test Invalid Login
```bash
curl -X POST http://localhost:8788/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"superadmin","password":"wrong"}'
```
Expected:
- [ ] HTTP 401
- [ ] Error message: "Username atau password salah"

### Test Missing Credentials
```bash
curl -X POST http://localhost:8788/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{}'
```
Expected:
- [ ] HTTP 400
- [ ] Error message: "Username dan password wajib diisi"

### Test Protected Route Without Token
```bash
curl http://localhost:8788/api/users
```
Expected:
- [ ] HTTP 401
- [ ] Error: "Token otentikasi tidak ditemukan"

### Test Protected Route With Token
```bash
TOKEN="your_access_token_from_login"
curl -H "Authorization: Bearer $TOKEN" http://localhost:8788/api/users
```
Expected:
- [ ] HTTP 200
- [ ] Returns user list

### Test Profile Endpoint
```bash
curl -H "Authorization: Bearer $TOKEN" http://localhost:8788/api/auth/me
```
Expected:
- [ ] Returns user profile with role, department, location

---

## 👥 RBAC TESTS

### Test Super Admin Access
- [ ] Can view all users
- [ ] Can create users
- [ ] Can edit users
- [ ] Can delete users
- [ ] Can view all permissions
- [ ] Can view all roles

### Test Permission Checks
Create a test user with limited role:
```bash
curl -X POST -H "Authorization: Bearer $SUPER_ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"username":"testcrew","email":"test@test.com","password":"test123","full_name":"Test Crew","role_id":"role_crew"}' \
  http://localhost:8788/api/users
```

Login as test user:
```bash
curl -X POST http://localhost:8788/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"testcrew","password":"test123"}'
```

Test permissions:
- [ ] Crew CAN create material request (`POST /api/material-requests`)
- [ ] Crew CANNOT view all users (`GET /api/users` → 403)
- [ ] Crew CANNOT create units (`POST /api/units` → 403)
- [ ] Crew CAN view dashboard (`GET /api/dashboard/overview`)

---

## 📦 CORE MODULE API TESTS

### Units Module
```bash
# Create unit
curl -X POST -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"unit_code":"CTU-TEST","unit_name":"Test Unit","unit_type":"ctu_unit","location_id":"loc_main_yard"}' \
  http://localhost:8788/api/units

# List units
curl -H "Authorization: Bearer $TOKEN" http://localhost:8788/api/units

# Get unit by ID
curl -H "Authorization: Bearer $TOKEN" http://localhost:8788/api/units/{unit_id}

# Update unit
curl -X PUT -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"unit_name":"Updated Name"}' \
  http://localhost:8788/api/units/{unit_id}

# Delete unit
curl -X DELETE -H "Authorization: Bearer $TOKEN" \
  http://localhost:8788/api/units/{unit_id}
```

### Material Request Module (Full Workflow)
```bash
# 1. Crew creates request
curl -X POST -H "Authorization: Bearer $CREW_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "crew_id": "crew_user_id",
    "purpose": "Operational needs",
    "required_location": "YARD-01",
    "lines": [{"item_id": "item_id_1", "requested_quantity": 10, "unit_of_measure": "pcs"}]
  }' \
  http://localhost:8788/api/material-requests

# 2. Supervisor approves
curl -X PUT -H "Authorization: Bearer $SUPV_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"action": "approve", "comments": "Approved"}' \
  http://localhost:8788/api/material-requests/{mr_id}/approve

# 3. Materialman issues
curl -X POST -H "Authorization: Bearer $MATMAN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "lines": [{"item_id": "item_id_1", "issued_quantity": 10}],
    "warehouse_id": "warehouse_id"
  }' \
  http://localhost:8788/api/material-requests/{mr_id}/issue

# 4. Crew confirms receipt
curl -X POST -H "Authorization: Bearer $CREW_TOKEN" \
  http://localhost:8788/api/material-requests/{mr_id}/confirm
```

### Inventory Module
```bash
# Create item
curl -X POST -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"item_code":"ITEM-001","item_name":"Test Item","category_id":"cat_id","unit_of_measure":"pcs","minimum_stock":5}' \
  http://localhost:8788/api/inventory/items

# List items
curl -H "Authorization: Bearer $TOKEN" http://localhost:8788/api/inventory/items

# Stock balance
curl -H "Authorization: Bearer $TOKEN" http://localhost:8788/api/inventory/stock-balance

# Stock adjust
curl -X POST -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"item_id":"item_id","warehouse_id":"wh_id","adjustment_type":"stock_in","quantity":100}' \
  http://localhost:8788/api/inventory/stock-adjust
```

### Maintenance Module
```bash
# Create maintenance order
curl -X POST -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"maintenance_plan_id":"plan_id","unit_id":"unit_id","maintenance_type":"preventive"}' \
  http://localhost:8788/api/maintenance/orders

# List orders
curl -H "Authorization: Bearer $TOKEN" http://localhost:8788/api/maintenance/orders

# Complete order
curl -X PUT -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"completed_date":"2026-12-01","completion_notes":"Done","downtime_hours":2}' \
  http://localhost:8788/api/maintenance/orders/{order_id}/complete
```

### Fuel Module
```bash
# Create fuel transaction
curl -X POST -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"unit_id":"unit_id","fuel_date":"2026-12-01","fuel_volume":200,"engine_hours":1500}' \
  http://localhost:8788/api/fuel/transactions

# Monthly report
curl -H "Authorization: Bearer $TOKEN" \
  "http://localhost:8788/api/fuel/report/monthly?year=2026&month=12"
```

### PPE Module
```bash
# Create PPE receipt
curl -X POST -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"ppe_type_id":"ppe_type_id","warehouse_id":"wh_id","quantity":50,"received_by":"user_id"}' \
  http://localhost:8788/api/ppe/receipts

# Create distribution
curl -X POST -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"personnel_id":"per_id","ppe_type_id":"ppe_type_id","quantity":1,"handover_date":"2026-12-01","warehouse_id":"wh_id"}' \
  http://localhost:8788/api/ppe/distributions
```

### Dashboard
```bash
curl -H "Authorization: Bearer $TOKEN" http://localhost:8788/api/dashboard/overview
```
Expected: stats for units, assets, maintenance, certificates, stock, activities, PCTGL, PPE, fuel

---

## 🖥️ FRONTEND TESTS (Browser)

### Open Local Frontend
```bash
npm run dev
```
Frontend at `http://localhost:8788` (or Pages dev URL)

### Login Page
- [ ] Page loads with CTU branding
- [ ] Username/password fields work
- [ ] Login with `superadmin` / `admin123` succeeds
- [ ] Redirects to dashboard after login
- [ ] Invalid credentials show error message
- [ ] Empty fields show validation error

### Dashboard Page
- [ ] Stats cards display (Units, Assets, Maintenance, etc.)
- [ ] Quick action buttons navigate correctly
- [ ] Recent activities table shows data
- [ ] Responsive on mobile (test Chrome DevTools device toolbar)

### Navigation
- [ ] Sidebar opens/closes on mobile (hamburger menu)
- [ ] All 13 nav items present
- [ ] Active page highlighted
- [ ] User dropdown works (Profile, Settings, Logout)
- [ ] Notification bell shows badge count

### Units Page
- [ ] Table loads with data
- [ ] "Tambah Unit" button opens modal (if has permission)
- [ ] Modal form validates required fields
- [ ] Create unit succeeds and appears in table
- [ ] Edit button opens modal with pre-filled data
- [ ] Update unit succeeds
- [ ] Delete button shows confirmation
- [ ] Delete unit succeeds
- [ ] Status badges show correct colors

### Material Request Page (Placeholder Check)
- [ ] Page loads with "Dalam pengembangan" message

### Responsive Design Tests
Test these breakpoints in Chrome DevTools:
- [ ] Mobile: 375px (iPhone SE)
- [ ] Mobile: 414px (iPhone 12/13/14 Pro)
- [ ] Tablet: 768px (iPad)
- [ ] Desktop: 1024px
- [ ] Desktop: 1440px

Check:
- [ ] No horizontal scroll on any breakpoint
- [ ] Sidebar collapses on mobile
- [ ] Tables horizontally scrollable on mobile
- [ ] Touch targets ≥ 44px
- [ ] Font sizes readable (≥ 14px)

### PWA Tests
- [ ] Manifest.json loads (`/manifest.json`)
- [ ] Service Worker registers (DevTools → Application → Service Workers)
- [ ] "Install" prompt appears (or "Add to Home Screen" in browser menu)
- [ ] App installs successfully
- [ ] Offline page shows when network disconnected
- [ ] App works offline (cached resources load)

### Dark Mode Test
- [ ] System dark mode triggers dark theme
- [ ] All components readable in dark mode
- [ ] Colors have sufficient contrast

---

## 📁 FILE UPLOAD TESTS

### PDF Upload
```bash
# Test via API (requires multipart/form-data)
# Better tested via frontend file input
```
- [ ] Frontend file input accepts .pdf
- [ ] Max 25MB enforced
- [ ] Upload shows progress
- [ ] Success message appears
- [ ] File appears in documents list

### Image Upload
- [ ] Accepts .jpg, .png, .jpeg
- [ ] Max 10MB enforced
- [ ] Preview shows (if implemented)

### Download
- [ ] Download link generates signed URL
- [ ] File downloads correctly from B2

---

## 🔄 CRON & SCHEDULED JOBS

### Archive Processing (Manual Trigger)
```bash
# Simulate cron trigger
curl -X POST http://localhost:8788/__scheduled \
  -H "Authorization: Bearer $TOKEN"
```
- [ ] Logs show "Scheduled archive execution triggered"

### Check Archive Jobs Table
```bash
wrangler d1 execute ctu-integrated-ops-db --local --command "SELECT * FROM archive_jobs;"
```

---

## 🚀 PRODUCTION DEPLOYMENT TESTS

### Deploy Worker
```bash
npm run deploy
```
- [ ] Deploy succeeds
- [ ] Health check passes on production URL
- [ ] Login works on production

### Deploy Pages
```bash
npm run deploy:pages
```
- [ ] Deploy succeeds
- [ ] Frontend loads on `*.pages.dev`
- [ ] Login works
- [ ] All pages navigate correctly

### Apply Production Migrations
```bash
npm run db:migrate
```
- [ ] All migrations apply to production D1

### Verify Production Secrets
```bash
wrangler secret list
```
- [ ] JWT_SECRET
- [ ] B2_APPLICATION_KEY_ID
- [ ] B2_APPLICATION_KEY
- [ ] B2_BUCKET_ID_1
- [ ] B2_BUCKET_NAME_1
- [ ] B2_BUCKET_ID_2 (optional)
- [ ] B2_BUCKET_NAME_2 (optional)
- [ ] B2_ENDPOINT

### Production Smoke Tests
- [ ] Login works
- [ ] Dashboard loads with real data
- [ ] Create unit works
- [ ] Material request workflow works
- [ ] File upload to B2 works
- [ ] PWA installs on mobile

---

## 📱 MOBILE TESTING CHECKLIST

### iOS Safari
- [ ] Login works
- [ ] Dashboard scrolls smoothly
- [ ] Sidebar opens/closes
- [ ] Tables scroll horizontally
- [ ] Modals display correctly
- [ ] Touch targets work
- [ ] "Add to Home Screen" works
- [ ] App launches from home screen
- [ ] Offline page shows

### Android Chrome
- [ ] Login works
- [ ] Dashboard scrolls smoothly
- [ ] Sidebar opens/closes
- [ ] Tables scroll horizontally
- [ ] Modals display correctly
- [ ] Touch targets work
- [ ] "Install App" banner appears
- [ ] App installs and launches
- [ ] Offline page shows

---

## ⚡ PERFORMANCE TESTS

### Load Time Targets
- [ ] Initial page load < 3s (3G)
- [ ] Dashboard API response < 500ms
- [ ] Page navigation < 200ms (cached)
- [ ] Time to Interactive < 4s

### Bundle Size
```bash
# Check JS bundle size
ls -la src/frontend/app.js
```
- [ ] app.js < 100KB (gzipped ~30KB)
- [ ] style.css < 50KB (gzipped ~10KB)

### API Response Times
- [ ] `/api/auth/login` < 1s
- [ ] `/api/dashboard/overview` < 500ms
- [ ] `/api/units` < 300ms
- [ ] `/api/material-requests` < 500ms

---

## 🔒 SECURITY TESTS

### Authentication
- [ ] Passwords never logged
- [ ] Tokens expire (8h access, 30d refresh)
- [ ] Refresh token rotation works
- [ ] Logout invalidates token (client-side)

### Authorization
- [ ] All mutating endpoints require auth
- [ ] Permission checks on backend (not just frontend)
- [ ] Super Admin bypass works
- [ ] Role-based restrictions enforced

### Input Validation
- [ ] SQL injection prevented (parameterized queries)
- [ ] XSS prevented (proper encoding)
- [ ] File type validation (PDF/images only)
- [ ] File size limits enforced
- [ ] Required field validation

### Headers
```bash
curl -I https://your-worker.workers.dev/api/health
```
- [ ] `X-Content-Type-Options: nosniff`
- [ ] `X-Frame-Options: DENY` (or SAMEORIGIN)
- [ ] `Content-Security-Policy` (if configured)

### CORS
- [ ] Only allowed origins
- [ ] Credentials handled correctly

---

## 📊 MONITORING & LOGGING

### Worker Logs
```bash
wrangler tail
```
- [ ] Requests logged
- [ ] Errors captured with stack traces
- [ ] Audit logs written to D1

### Check Audit Logs
```bash
wrangler d1 execute ctu-integrated-ops-db --command "SELECT * FROM audit_logs ORDER BY timestamp DESC LIMIT 20;"
```
- [ ] CREATE/UPDATE/DELETE actions logged
- [ ] User ID, IP, user-agent captured
- [ ] Old/new values stored as JSON

### D1 Metrics (Cloudflare Dashboard)
- [ ] Read/write latency acceptable
- [ ] Storage usage tracked
- [ ] No errors in query execution

---

## ✅ SIGN-OFF CHECKLIST

### Pre-Production
| Item | Status | Tester | Date |
|------|--------|--------|------|
| All local migrations pass | ☐ | | |
| All API tests pass | ☐ | | |
| All frontend tests pass | ☐ | | |
| All mobile tests pass | ☐ | | |
| All security tests pass | ☐ | | |
| All performance tests pass | ☐ | | |
| Production secrets configured | ☐ | | |
| Production migrations applied | ☐ | | |
| Production smoke tests pass | ☐ | | |

### Post-Deployment (Day 1)
| Item | Status | Tester | Date |
|------|--------|--------|------|
| Login works in production | ☐ | | |
| All modules accessible | ☐ | | |
| File upload/download works | ☐ | | |
| PWA installs on devices | ☐ | | |
| No errors in worker logs | ☐ | | |
| Audit logs being written | ☐ | | |
| Backup completed | ☐ | | |

### Go-Live Approval
- [ ] **Technical Lead**: ________________ Date: __________
- [ ] **Product Owner**: ________________ Date: __________
- [ ] **Security Review**: ________________ Date: __________

---

## 📝 TEST ARTIFACTS

### Files to Archive
- [ ] This test plan (completed)
- [ ] Test results screenshots
- [ ] Performance benchmarks
- [ ] Security scan reports
- [ ] Deployment logs

### Test Data Cleanup
- [ ] Remove test users created during testing
- [ ] Remove test units/material requests
- [ ] Reset test data in production (if needed)

---

*Test Plan v1.0 - CTU Integrated Operations Management System*
*Created: 2026-12-02*