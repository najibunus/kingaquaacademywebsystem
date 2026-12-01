# KingAqua Academy Web System

Official web portal and management system for **KingAqua Academy** (`kingaquaacademy.my` — Kencana Aqua Academy, SSM Reg. No. `NS0250087-D`).

> **Transferring Ownership to Someone in the Company?**
> Read the step-by-step **[Complete Ownership Handover Guide](./HANDOVER_GUIDE.md)** covering GitHub, Supabase (database & storage), Vercel (hosting), domain (`kingaquaacademy.my`), and SuperAdmin login transfer with zero downtime.

---

## Features & Portals

- **Public Landing Page (`/`)**: Academy overview, programs, pricing, FAQ, and WhatsApp registration inquiry form.
- **SuperAdmin (`/superadmin`)**: User & role management, admin controls, payment overview, and audit logs.
- **Admin (`/admin/*`)**: Dashboard analytics, student roster & CSV import, finances, classes, pricing, staff/coach roster, coach schedule & WhatsApp attendance reports, and spreadsheet-style **Trainer Payroll Generator** with PDF export (`/admin/payroll`).
- **Staff (`/staff/*`)**: Daily student attendance, coach scheduling, invoices & receipt verification, sales invoices, parent management, games/tournaments, and Level 1–6 Report Card evaluations.
- **Coach (`/coach/*`)**: Priority upcoming teaching schedule, student attendance, evaluations, and profile management.
- **Parent (`/parent/*`)**: Multi-child dashboard, invoice viewing & simultaneous multi-child payment receipt upload, evaluations/report cards, and settings.
- **Branded Public Receipts (`/receipt/[code]`)**: Clean masked PDF receipt links (`https://kingaquaacademy.my/receipt/RCP-...`).

---

## Tech Stack

- **Framework:** Next.js 16 (App Router, Turbopack), React 19, TypeScript
- **Database, Auth & Storage:** Supabase (PostgreSQL + Auth + Storage bucket `receipts`)
- **PDF Generation:** `@react-pdf/renderer`
- **Hosting & Scheduled Jobs:** Vercel (`vercel.json` monthly auto-invoice cron)

---

## Local Development

1. **Install dependencies** (Node.js `>= 20.0.0`):
   ```bash
   npm install
   ```
2. **Configure environment variables:**
   Copy `.env.local.example` to `.env.local` and fill in your Supabase & app values (never commit `.env.local`).
3. **Run development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).
4. **Production build:**
   ```bash
   npm run build
   ```
