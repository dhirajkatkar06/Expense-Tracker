# Expense Tracker with Google Sheets Sync: Plan of Action

**Goal:** Build a full-featured expense tracking web app (it can be installed on a phone like an app) where each user can send their **daily or monthly data to their own Google Sheet**, all for **₹0**.

> **Short answer: yes, you can build and launch this for free.** Every service below has a free tier that's enough for a personal project or an MVP with hundreds to a few thousand users. The only optional costs are a custom domain (about ₹800/yr) and a Play Store listing ($25 one-time). You can skip both.

---

## 1. Free Tech Stack

| Layer | Choice (Free) | Why | Free Limit |
|---|---|---|---|
| Frontend | **Next.js (React) + Tailwind CSS + shadcn/ui** | Modern, fast, one codebase for web and mobile | Unlimited (open source) |
| Mobile app | **PWA** (Progressive Web App) | Installs on Android/iOS home screens, works offline, no store fees | Free |
| Backend + DB | **Supabase** (Postgres + Auth + Storage) | Gives you a database, login, and file storage in one service | 500 MB DB, 1 GB storage, 50k monthly users |
| Auth | Supabase Auth with **Google login** | Users sign in with Google, which you need for Sheets anyway | Free |
| Google Sheets sync | **Google Sheets API + Drive API** | Writes data into the user's own Google Sheet | Free (300 requests/min per project) |
| Scheduled jobs | **Supabase pg_cron + Edge Functions** (or GitHub Actions cron) | Runs the daily/monthly auto-export | Free |
| Charts | **Recharts** | Spending graphs | Free |
| Hosting | **Vercel (Hobby)** or **Cloudflare Pages** | Deploys automatically on every git push | Free (use Cloudflare/Netlify if you start charging money, since Vercel Hobby doesn't allow commercial use) |
| Emails/Reminders | **Resend** (3k emails/mo) or Web Push notifications | Budget alerts and daily reminders | Free |
| Code & CI | **GitHub** | Version control and automation | Free |

> [!TIP]
> **Alternative zero-backend option:** Store everything directly in the user's Google Sheet (the sheet acts as the database) and use Google Apps Script. It's simpler but slower and less scalable. The Supabase approach above is recommended for a real product.

---

## 2. Complete Feature List

### Core (MVP)
- [ ] Google sign-in (one click; it also grants Sheets access)
- [ ] Add, edit, and delete **expenses and income** (amount, category, date, note, payment mode)
- [ ] **Categories** (Food, Travel, Bills, Shopping…) plus custom categories with icons and colors
- [ ] **Accounts/Wallets:** Cash, Bank, UPI, Credit Card, with a balance for each
- [ ] Dashboard: today, this week, and this month totals; balance; recent transactions
- [ ] Search and filters (date range, category, account, amount)
- [ ] Currency setting (default ₹ INR)

### Google Sheets Integration (key differentiator)
- [ ] "Connect Google Sheet": auto-creates a sheet named `My Expenses – <App Name>`
- [ ] **Export now** button (any date range)
- [ ] **Auto-sync options:** Real-time / Daily (e.g., 11:59 PM) / Monthly (1st of each month)
- [ ] Sheet layout: one tab per month (`Dec-2026`) plus a `Summary` tab with category totals and formulas
- [ ] Sync status and last-synced time shown in the app

### Advanced
- [ ] **Budgets:** monthly budget per category, with progress bars and alerts at 80% and 100%
- [ ] **Recurring transactions:** rent, EMI, subscriptions (auto-added)
- [ ] **Reports and charts:** pie chart by category, bar chart by month, trend lines, income vs. expense
- [ ] **Receipt photo upload** (Supabase Storage)
- [ ] **Savings goals** (e.g., "New phone ₹30,000", with progress)
- [ ] **Split expenses / shared wallet** (family or roommates)
- [ ] **Bill reminders** and daily "Did you log today?" push notifications
- [ ] Import from CSV or bank statement
- [ ] Export to PDF / CSV / Excel (.xlsx)
- [ ] **Offline mode** (PWA): add entries offline, they sync when back online
- [ ] Dark mode, multiple languages (English/Hindi)
- [ ] Tags (e.g., #trip-goa), multi-currency

---

## 3. System Architecture

```mermaid
flowchart LR
    U["User (Phone/PC browser - PWA)"] --> FE["Next.js Frontend (Vercel/Cloudflare)"]
    FE --> AUTH["Supabase Auth (Google Login)"]
    FE --> DB[("Supabase Postgres")]
    FE --> ST["Supabase Storage (Receipts)"]
    CRON["pg_cron (daily / monthly)"] --> EF["Edge Function: sync-to-sheets"]
    FE -- "Export now" --> EF
    EF --> DB
    EF --> GS["Google Sheets API (User's own Sheet)"]
```

### Google Sheets Sync Flow
```mermaid
sequenceDiagram
    participant User
    participant App
    participant Google
    participant Sheet as User's Google Sheet
    User->>App: Click "Connect Google Sheet"
    App->>Google: OAuth consent (drive.file scope)
    Google-->>App: Access + Refresh token (stored encrypted)
    App->>Sheet: Create spreadsheet + monthly tabs
    loop Daily / Monthly (cron)
        App->>App: Fetch unsynced transactions
        App->>Sheet: Append rows + update Summary tab
        App->>App: Mark rows as synced
    end
```

> [!IMPORTANT]
> **Use the `drive.file` OAuth scope**, not the full `spreadsheets` scope. With `drive.file`, your app can only access sheets it created itself. Google treats this as a **non-sensitive** scope, so you avoid the long and sometimes paid security verification process, and users trust it more.

---

## 4. Database Design (Supabase / Postgres)

```mermaid
erDiagram
    USERS ||--o{ ACCOUNTS : has
    USERS ||--o{ CATEGORIES : has
    USERS ||--o{ TRANSACTIONS : records
    USERS ||--o{ BUDGETS : sets
    USERS ||--o{ RECURRING : schedules
    USERS ||--|| SHEET_SETTINGS : configures
    ACCOUNTS ||--o{ TRANSACTIONS : contains
    CATEGORIES ||--o{ TRANSACTIONS : classifies
    USERS {
        uuid id
        string name
        string email
        string currency
    }
    TRANSACTIONS {
        uuid id
        uuid user_id
        uuid account_id
        uuid category_id
        string type
        decimal amount
        date txn_date
        string note
        string receipt_url
        bool synced_to_sheet
    }
    CATEGORIES {
        uuid id
        string name
        string icon
        string color
        string type
    }
    ACCOUNTS {
        uuid id
        string name
        string kind
        decimal opening_balance
    }
    BUDGETS {
        uuid id
        uuid category_id
        string month
        decimal limit_amount
    }
    RECURRING {
        uuid id
        decimal amount
        string frequency
        date next_run
    }
    SHEET_SETTINGS {
        uuid user_id
        string spreadsheet_id
        string sync_mode
        string refresh_token_enc
        timestamp last_synced_at
    }
```

Enable **Row Level Security (RLS)** on every table so users can only ever see their own data.

---

## 5. Step-by-Step Roadmap (about 8 weeks, part-time)

| Phase | Week | Tasks | Deliverable |
|---|---|---|---|
| **0. Setup** | 1 | Create GitHub repo, Next.js project, Tailwind and shadcn/ui; Supabase project; Google Cloud project (enable Sheets and Drive APIs, OAuth consent screen) | Blank app deployed on Vercel |
| **1. Auth + DB** | 1–2 | Google login via Supabase, create tables, set up RLS, seed default categories | User can log in |
| **2. Core tracking** | 2–3 | Add/edit/delete transactions, accounts, categories, list with filters, dashboard totals | Working expense tracker |
| **3. Sheets sync** ⭐ | 4 | Connect-sheet flow, create spreadsheet, "Export now", Edge Function, daily and monthly cron, Summary tab | Data shows up in the user's Google Sheet |
| **4. Insights** | 5 | Charts, budgets with alerts, recurring transactions | Reports page |
| **5. Extras** | 6 | Receipts upload, savings goals, CSV/PDF export, reminders | Feature-complete |
| **6. PWA + Polish** | 7 | Installable PWA, offline support, dark mode, responsive UI, loading/empty states | App-like experience |
| **7. Launch** | 8 | Privacy Policy and Terms pages (Google requires these), test with 5–10 friends, publish the OAuth app, landing page | Public launch 🚀 |

---

## 6. Google Cloud Setup Checklist (Free)

1. Go to console.cloud.google.com and create a project.
2. Enable the **Google Sheets API** and **Google Drive API**.
3. Configure the **OAuth consent screen**: set it to External, add the app name, logo, privacy policy URL, and the scopes `openid`, `email`, `profile`, `drive.file`.
4. Create **OAuth Client ID** (Web) credentials and add your Vercel URL and the Supabase callback URL.
5. While in "Testing" mode you can have up to 100 test users. Click **Publish** when you're ready to launch.

---

## 7. Free-Tier Limits & How to Stay Within Them

| Risk | Mitigation |
|---|---|
| Supabase free projects **pause after 7 days of inactivity** | Use a free GitHub Actions cron or UptimeRobot to ping the project daily |
| Sheets API rate limit (300 requests/min) | Batch-write rows (`values.append` with many rows per call) and stagger cron jobs across users |
| 1 GB storage for receipts | Compress images in the browser before upload (to about 200 KB each) |
| Vercel Hobby doesn't allow commercial use | Switch to Cloudflare Pages (free, commercial use allowed) once you monetize |

---

## 8. Suggested Folder Structure

```
expense-tracker/
├── app/                 # Next.js pages (dashboard, transactions, reports, settings)
├── components/          # UI components (forms, charts, cards)
├── lib/                 # supabase client, google sheets helpers, utils
├── supabase/
│   ├── migrations/      # SQL tables + RLS policies
│   └── functions/
│       └── sync-to-sheets/   # Edge Function for Sheets export
├── public/              # PWA manifest, icons
└── PLAN_OF_ACTION.md
```

---

## 9. Future Monetization (optional, to turn this into a digital product)

- **Freemium:** free basic tracking; **Pro** (about ₹49/month) for auto-sync, unlimited receipts, and shared wallets
- Payments via **Razorpay** (no setup fee; you only pay a small fee per transaction)
- Sell a **Google Sheets template** version on Gumroad or Topmate as a second product

---

## 10. Immediate Next Steps

1. ✅ Approve this plan
2. Create free accounts: GitHub, Supabase, Vercel, Google Cloud
3. Start **Phase 0**: scaffold the Next.js project in this folder
4. Build the MVP (Phases 1–3) first, then add the advanced features

