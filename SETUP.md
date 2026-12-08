# Expense Tracker — Setup Guide (100% free)

Follow these steps once. Total time: ~30 minutes.

## 1. Run locally

```powershell
npm install
copy .env.example .env.local   # then fill the values (steps 2–3)
npm run dev                     # open http://localhost:3000
```

## 2. Supabase (database + login) — free

1. Create a project at https://supabase.com (free plan).
2. **SQL Editor → New query** → paste and run `supabase/migrations/001_schema.sql`, then `002_recurring.sql`.
3. **Project Settings → API**: copy `Project URL`, `anon` key and `service_role` key into `.env.local`.
4. **Authentication → URL Configuration**:
   - Site URL: `http://localhost:3000` (later your production URL)
   - Redirect URLs: `http://localhost:3000/auth/callback`, `https://YOUR-APP.vercel.app/auth/callback`

## 3. Google Cloud (login + Sheets) — free

1. https://console.cloud.google.com → create a project.
2. **APIs & Services → Library**: enable **Google Sheets API** and **Google Drive API**.
3. **OAuth consent screen** → External → fill app name, support email, and:
   - App home page / Privacy / Terms: `https://YOUR-APP/`, `/privacy`, `/terms`
   - Scopes: `openid`, `email`, `profile`, `.../auth/drive.file`
   - Test users: add your Gmail (while in Testing mode, max 100 users)
4. **Credentials → Create credentials → OAuth client ID → Web application**
   - Authorized redirect URI: `https://<your-supabase-ref>.supabase.co/auth/v1/callback`
5. Copy the Client ID / Secret into:
   - Supabase → **Authentication → Providers → Google** (enable it), and
   - `.env.local` → `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`
6. Set `CRON_SECRET` in `.env.local` to any long random string.

> ⚠️ In Testing mode Google refresh tokens expire after 7 days. Click **Publish app** on the consent screen once you launch — `drive.file` is a non-sensitive scope, so no paid security review is needed.

## 4. Deploy — free

1. Push this folder to a GitHub repository.
2. https://vercel.com → **Import project** → add all variables from `.env.local` in **Environment Variables**.
3. Add the production URL to Supabase redirect URLs (step 2.4).
4. `vercel.json` already schedules `/api/cron/sync` daily at 00:00 IST (recurring transactions + daily/monthly Google Sheets sync).

**Not on Vercel / commercial use?** Deploy on Cloudflare Pages or Netlify and use the included GitHub Action
`.github/workflows/daily-sync.yml` (add repo secrets `APP_URL` and `CRON_SECRET`). It also keeps the free Supabase project from pausing.

## 5. Install on phone

Open the site in Chrome (Android) → menu → **Add to Home screen**. On iPhone: Safari → Share → **Add to Home Screen**.

## Test the cron locally

```powershell
curl.exe -H "Authorization: Bearer YOUR_CRON_SECRET" http://localhost:3000/api/cron/sync
```

