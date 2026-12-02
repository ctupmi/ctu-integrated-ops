# CTU Integrated Operations Management System

Sistem Manajemen Operasi Terpadu untuk Jabatan Coiled Tubing (CTU).

## Overview

Sistem ini adalah aplikasi web mobile-first untuk mendukung operasi harian departemen CTU, mencakup:

1. **Dashboard** - Ringkasan operasional
2. **Unit & Asset Management** - Manajemen unit, aset, dan riwayat
3. **PCTGL String Management** - Pelacakan string dan komponen
4. **Smart Inventory & Multi-Warehouse** - Inventaris multi-gudang
5. **Material Request Management** - Alur kerja material
6. **Personnel & HSSE Management** - Personal, HSSE, PPE
7. **Maintenance & Function Test** - Jadwal dan work order
8. **Fuel Management** - Transaksi dan laporan konsumsi
9. **Document Management** - Dokumen, SOP, dan teknis
10. **Notification Management** - Notifikasi dan alert
11. **Reporting & Analytics** - Laporan operasional

## Technology Stack

- **Frontend**: HTML, CSS, JavaScript (Vanilla), Progressive Web App (PWA)
- **Backend**: Cloudflare Workers, Hono Framework
- **Database**: Cloudflare D1 (SQLite)
- **Storage**: Backblaze B2
- **Scheduling**: Cloudflare Cron Triggers
- **Language**: Bahasa Indonesia

## Architecture

```
src/
├── worker/          # Cloudflare Workers backend
│   ├── index.ts     # Main worker entry
│   ├── env.d.ts     # Environment types
│   ├── routes/      # API routes
│   ├── middleware/  # Auth, Audit, RBAC
│   └── utils/       # Utilities
├── frontend/        # Frontend PWA
│   ├── index.html
│   ├── style.css
│   ├── app.js
│   └── manifest.json
├── shared/          # Shared types/logic
└── database/        # SQL migrations
```

## Database Migrations

Gunakan wrangler untuk menerapkan migrasi:

```bash
npm run db:migrate:local
npm run db:migrate
```

## Development

```bash
npm install
npm run dev
```

## Deployment

```bash
npm run deploy
```

## Default Credentials

- Username: `superadmin`
- Password: `admin123`

## Documentation

Lihat folder `docs/` untuk dokumentasi lengkap.

---

**Version**: 1.0.0
**Status**: In Development Phase
**Last Updated**: 2026-12-02
