# SG Finance Tracker — Mobile & Web PWA

A zero-build, offline-first Progressive Web App (PWA) for daily Singapore personal finance tracking:
- **Mobile-first `+ Quick Add`** (defaults to the expense entry pad on phone screens with PayNow/Card/Cash/CPF tags and quick amount presets)
- **CPF Tracker** (2026 OW ceiling S$8,000/mo, annual ceiling S$102,000, OA/SA/MA allocation, +1% extra interest, 2026/2027 FRS & BHS)
- **Goals & BTO/Resale Simulator** (HDB 2.6% loan vs. bank loan, progressive BSD, mortgage calculator)
- **YA 2027 Tax Planner** (SRS up to S$15,300, RSTU up to S$8,000 self + S$8,000 loved ones, S$80,000 cap)
- **Google Sheets Sync & CSV Export** (free two-way sync via Google Apps Script + one-click CSV export)
- **Supabase Cloud Sync** (optional real-time Postgres sync across mobile & desktop)

---

## 1. Deploy in 2 Minutes (Free HTTPS Link)

Because this is a pure static PWA (no `npm install` or build step required):
- **Cloudflare Pages / Netlify Drop**: Upload the `/home/antigravity/sg-finance-pwa/` folder.
- **Vercel / GitHub Pages**: Push the folder to a GitHub repo and enable Pages (root `/`).

### Install on Your Phone
- **iPhone (Safari)**: Open the HTTPS URL → tap **Share** → **Add to Home Screen** → **Add**.
- **Android (Chrome)**: Open the HTTPS URL → tap **Menu (⋮)** → **Install app** (or **Add to Home screen**).

---

## 2. Google Sheets Two-Way Sync (Free, No Server)

1. Create a new **Google Sheet**.
2. Go to **Extensions → Apps Script**.
3. Replace the contents of `Code.gs` with [google-apps-script/Code.gs](google-apps-script/Code.gs).
4. *(Optional)* Set `SHARED_SECRET` to a private passphrase.
5. Click **Deploy → New deployment → Web app**:
   - **Execute as**: *Me*
   - **Who has access**: *Anyone*
6. Copy the generated `https://script.google.com/macros/s/.../exec` URL.
7. Open the PWA → **Sync & Sheets** tab → paste the URL (and secret, if set) → tap **Push All → Sheet**.
8. Leave **Auto-append every new expense to Google Sheet** checked—every hawker meal or PayNow expense you log on mobile immediately appears in the `Transactions` tab of your Google Sheet!

> Prefer manual export? Use **Export Transactions CSV** or **Export Full Sheet CSV** inside the **Sync & Sheets** tab, then in Google Sheets click **File → Import → Upload**.

---

## 3. Optional: Supabase Real-Time Sync

1. Create a free project at Supabase.
2. Open the **SQL Editor** and run [supabase/schema.sql](supabase/schema.sql).
3. Copy your **Project URL** and **anon public key** from *Project Settings → API*.
4. In the PWA **Sync & Sheets** tab, enter both values + a shared **Profile Sync ID** on both your phone and laptop, then check **Auto-sync to Supabase on every change**.
5. For multi-user or public deployments, enable **Supabase Auth** and tighten the RLS policy in `schema.sql` to `auth.uid()::text = id`.

---

## 4. Keep Your CLI Skill in Sync
Use **Export JSON Backup** in the PWA anytime you want to drop an updated snapshot into `/home/antigravity/sg-finance/data/profile.json`.
