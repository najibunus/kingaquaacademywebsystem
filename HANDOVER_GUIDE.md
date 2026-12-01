# KingAqua Academy — Complete Ownership Handover Guide

This is the easiest, step-by-step tutorial to transfer **100% ownership** of the **KingAqua Academy Web System** (`kingaquaacademy.my`) — including **GitHub (code)**, **Supabase (database, user logins & uploaded files)**, **Vercel (hosting)**, **Domain (`kingaquaacademy.my`)**, and **SuperAdmin app login** — to a company account or another person in the company, with **zero downtime**.

---

## The Big Picture (5 Things You Own)

Think of this web system as **5 connected accounts**:

| # | Platform | What It Controls | Estimated Time |
|---|----------|------------------|----------------|
| 1 | **GitHub** | All website source code | 3 minutes |
| 2 | **Supabase** | Database (students, invoices, schedules), user logins, and uploaded files (receipts/PDFs/avatars) | 3 minutes |
| 3 | **Vercel** | Live website hosting, automatic deploys, and monthly auto-invoice cron job | 5 minutes |
| 4 | **Domain Registrar** | The `kingaquaacademy.my` web address | 5 minutes |
| 5 | **In-App SuperAdmin** | Admin / SuperAdmin login inside `kingaquaacademy.my` | 2 minutes |

> **Golden Tip:** Do **NOT** delete anything from the old owner's accounts until the new owner has logged into everything and tested the live website!

---

## Step 0: Preparation (Before You Touch Anything)

Have the **new owner** (or a shared company email such as `kingaquaacademy@gmail.com` or `admin@kingaquaacademy.my`) create free accounts on these 3 platforms using the **company email**:

1. **GitHub:** https://github.com/signup
2. **Supabase:** https://supabase.com/dashboard/sign-up
3. **Vercel:** https://vercel.com/signup *(tip: click **"Continue with GitHub"** using the new GitHub account from #1 — it makes Step 3 effortless!)*

> **Why use a company email?** If staff ever changes in the future, the company still owns the email, so you never have to transfer accounts again.

---

## Step 1: Transfer GitHub (Source Code)

**Who does this:** Current Owner → New Owner

1. Current Owner opens the repository on GitHub:
   `https://github.com/najibunus/kingaquaacademywebsystem`
2. Click **Settings** (top tab) → scroll all the way down to the red **Danger Zone** box.
3. Click **Transfer** (next to *"Transfer ownership"*).
4. Enter the **new owner's GitHub username** (or company GitHub Organization name).
5. Type the repository name to confirm and click **I understand, transfer this repository**.
6. **New Owner:** Open your email inbox and click the **Accept Transfer** link from GitHub.

✅ **Done!** The company now owns 100% of the code.

*(Optional — for developers editing code locally on a PC):*
```bash
git remote set-url origin https://github.com/<NEW_USERNAME>/kingaquaacademywebsystem.git
```

---

## Step 2: Transfer Supabase (Database, User Logins & Uploaded Files)

### Option A — The Easiest Way (3 Minutes, ZERO Downtime — Recommended!)

Instead of exporting and re-importing data, simply hand over ownership of the existing Supabase Organization:

1. **Current Owner:** Log in to https://supabase.com/dashboard.
2. Click the **Organization** name (top-left) → **Team** (left sidebar).
3. Click **Invite member** → enter the **new owner's email** → set Role to **Owner** → click **Send invitation**.
4. **New Owner:** Open your email and accept the Supabase invitation. Log in and verify you can see the **KingAqua Academy** project, tables (`students`, `invoices`, `users`, `coach_attendance`, etc.), and Storage buckets (`receipts`, etc.).
5. **Update Billing (if on Pro plan):** In **Organization Settings → Billing**, the New Owner adds the company debit/credit card and removes the old card.
6. **Remove Old Owner:** Once confirmed working, New Owner goes to **Organization Settings → Team** and clicks the **...** menu next to the old owner → **Remove member** (or downgrade to Developer if they still help maintain it).

✅ **Done!** All student records, invoices, parent logins, passwords, and stored receipt PDFs stay untouched with **0 seconds of downtime** and **no API keys need to change**.

---

### Option B — Moving to a Brand-New Supabase Account (Only If Required)

Only use this if you cannot transfer the existing Supabase organization:
1. Create a new project in the new Supabase account.
2. Open **SQL Editor** in the new project and run `supabase/migrations/all.sql` (plus any newer files in `supabase/migrations/`).
3. Export data from the old Supabase project (`pg_dump` or Supabase Dashboard → Database → Backups) and import it into the new project.
4. Recreate Storage buckets (`receipts` as **Public** bucket, and any avatar bucket used) and copy uploaded files over.
5. Go to **Project Settings → API** in the new Supabase project and copy:
   - `Project URL` → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon public` key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role` key → `SUPABASE_SERVICE_ROLE_KEY`
6. Update those 3 values in **Vercel** (Step 3) and redeploy.

---

## Step 3: Transfer Vercel (Website Hosting & Monthly Cron Job)

**Who does this:** New Owner (after Step 1 GitHub transfer is accepted)

### Easiest Zero-Downtime Method (Import Into New Owner's Vercel Account):

1. **Current Owner:** Open the existing project in https://vercel.com/dashboard → **Settings → Environment Variables**.
   Copy the list of **all environment variable names and values** and share them securely with the New Owner (e.g. via password manager or private encrypted note — **never** post them in public chat or commit them to GitHub!).
2. **New Owner:** Log in to https://vercel.com/dashboard (signed in with the new GitHub account).
3. Click **Add New… → Project**.
4. Select the transferred **`kingaquaacademywebsystem`** GitHub repository and click **Import**.
5. Expand **Environment Variables** and paste every variable from the table below:

| Variable Name | Required? | What It Is / Example |
|---------------|-----------|----------------------|
| `NEXT_PUBLIC_APP_URL` | **Yes** | `https://kingaquaacademy.my` (used for reset-password emails & branded `/receipt/...` links) |
| `NEXT_PUBLIC_SUPABASE_URL` | **Yes** | `https://YOUR_PROJECT_ID.supabase.co` (from Supabase → Settings → API) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | **Yes** | Supabase `anon public` key |
| `SUPABASE_SERVICE_ROLE_KEY` | **Yes** | Supabase `service_role` secret key (server-side admin DB access) |
| `CRON_SECRET` | **Yes** | Any long random string (protects `/api/cron/monthly-invoice`) |
| `PAYMENT_PROVIDER` | Optional | `bank_transfer` (default) |
| `NEXT_PUBLIC_BANK_NAME` | Optional | `Maybank` |
| `NEXT_PUBLIC_BANK_ACCOUNT_NAME` | Optional | `KENCANA AQUA ACADEMY` |
| `NEXT_PUBLIC_BANK_ACCOUNT_NUMBER` | Optional | `5515 8406 8475` |
| `NEXT_PUBLIC_DUITNOW_ID` | Optional | `551584068475` |
| `META_WA_ACCESS_TOKEN` | Optional | Only if using automated Meta WhatsApp Cloud API |
| `META_WA_PHONE_NUMBER_ID` | Optional | Only if using automated Meta WhatsApp Cloud API |

6. Click **Deploy** and wait ~1–2 minutes until you see **Congratulations!**.
7. Click the temporary `*.vercel.app` preview link and test logging in!
8. **Move the Domain (`kingaquaacademy.my`):**
   - **Current Owner** goes to Old Vercel Project → **Settings → Domains** → removes `kingaquaacademy.my` (and `www.kingaquaacademy.my`).
   - **New Owner** goes to New Vercel Project → **Settings → Domains** → clicks **Add** → enters `kingaquaacademy.my`.
   - Vercel automatically verifies DNS and issues the SSL certificate within 1–5 minutes!
9. **Verify Monthly Cron Job:**
   - In New Vercel Project → **Settings → Cron Jobs**, confirm `/api/cron/monthly-invoice` (`1 0 1 * *`, runs on the 1st of every month at 00:01 UTC) is listed automatically from `vercel.json`.

> **Alternative (Vercel Pro Team):** If already on a Vercel Team, simply go to **Team Settings → Members**, invite the New Owner as **Owner**, transfer billing, and remove the old owner — no re-import needed!

---

## Step 4: Transfer the Domain Name (`kingaquaacademy.my`)

Your `.my` domain is registered with a Malaysian domain registrar (such as **Exabytes**, **Shinjiru**, **MYNIC**, **Namecheap**, or **Cloudflare**).

1. **Find out which registrar holds `kingaquaacademy.my`** (ask the current owner for the registrar website & login).
2. **Option 1 (Fastest — Account Handover):**
   - Log in to the registrar account → update **Account Email**, **Contact Phone**, **Billing Card**, and **Password** to the company's details + enable 2FA on the company phone.
3. **Option 2 (Registrar-to-Registrar Transfer):**
   - Unlock the domain in the current registrar and request the **EPP / Auth Code**.
   - Create a company account at your preferred registrar, initiate a **Domain Transfer**, enter the EPP Code, and approve the confirmation email.
4. **Check DNS Records** (must point to Vercel):
   - `A` record for `@` → `76.76.21.21` (or the exact IP Vercel shows under **Settings → Domains**)
   - `CNAME` record for `www` → `cname.vercel-dns.com`

---

## Step 5: Transfer SuperAdmin Access Inside KingAqua Web System

1. Have the **new company owner** make sure they have a login account on `https://kingaquaacademy.my`.
2. **Current SuperAdmin** logs in → goes to **`/superadmin/users`** (or **`/superadmin/admins`**).
3. Create a new **SuperAdmin** / **Admin** user for the company owner (or promote their existing account).
4. **New Owner** logs in to `https://kingaquaacademy.my/auth/login` and verifies they can access:
   - `/superadmin` (SuperAdmin Dashboard)
   - `/admin/dashboard`, `/admin/payroll`, `/admin/coach-schedule`, `/admin/finances`
   - `/staff/invoices`, `/staff/evaluations`
5. Once verified, the New Owner can **deactivate or remove** the old developer's login account under `/superadmin/users`.

---

## Step 6: Supabase Auth Redirect URLs & Final Security Check

1. **Check Supabase Auth URLs:**
   - In Supabase Dashboard → **Authentication → URL Configuration**:
     - **Site URL:** `https://kingaquaacademy.my`
     - **Redirect URLs:** ensure `https://kingaquaacademy.my/**` is included (so password reset links work properly).
2. **Security Cleanup (After Everything Works):**
   - Confirm old owner is removed from **GitHub**, **Supabase Team**, **Vercel Team/Old Project**, **Domain Registrar**, and **In-App SuperAdmin**.
   - Optionally rotate `CRON_SECRET` in Vercel → **Settings → Environment Variables** and redeploy.
   - Save a backup copy of all account emails & recovery codes in the company password manager (e.g. Bitwarden / 1Password / Google Password Manager).

---

## Final Verification Checklist

Before signing off on the handover, the **New Owner** should test these 6 items on `https://kingaquaacademy.my`:

- [ ] **Landing page** loads with HTTPS padlock (`https://kingaquaacademy.my`)
- [ ] **Admin / SuperAdmin login** works at `/auth/login`
- [ ] **Students & Invoices** load properly (confirms Supabase database connection)
- [ ] **Receipt PDF link** opens cleanly at `https://kingaquaacademy.my/receipt/<RECEIPT_ID>` (confirms Supabase Storage + PDF engine)
- [ ] **Admin Payroll PDF** generates cleanly at `/admin/payroll`
- [ ] **Code push test:** Making a tiny edit in GitHub automatically triggers a green deployment on the new Vercel dashboard

---

*Need to run the system locally on a developer's laptop?*
```bash
git clone https://github.com/<NEW_USERNAME>/kingaquaacademywebsystem.git
cd kingaquaacademywebsystem
npm install
# Copy .env.local.example to .env.local and fill in the values from Vercel
npm run dev
```
