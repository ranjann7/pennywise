# Pennywise — AI-Powered Personal Expense Categorizer & Financial Intelligence Platform

> **Know where every rupee goes.**

Pennywise is a privacy-first personal finance management web application built for Indian students, college graduates, and young working professionals. It turns fragmented UPI alerts, debit/credit card spends, and bank CSV/PDF statements into categorized insights, proactive budget alerts, and actionable monthly savings recommendations.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, shadcn/ui (Radix UI primitives)
- **Routing & Forms:** React Router, React Hook Form, Zod
- **Data Visualization:** Recharts
- **File & Statement Parsing:** PapaParse (CSV), PDF.js (`pdfjs-dist` for text-based PDFs), deterministic Regex/Rule SMS parser
- **Backend / Auth / DB:** Supabase (PostgreSQL + Auth + Row Level Security), with automatic **Demo / Local Mode** when Supabase environment variables are not configured
- **Testing:** Vitest

---

## Project Structure

```text
├── api/
│   └── penny-ai.ts                # Optional Vercel serverless AI endpoint (anonymized aggregates only)
├── public/
│   └── favicon.svg                # Brand icon
├── supabase/
│   └── schema.sql                 # Full PostgreSQL schema, indexes, triggers & RLS policies
├── src/
│   ├── components/
│   │   ├── brand/PennywiseLogo.tsx
│   │   ├── import/ImportReviewTable.tsx
│   │   ├── layout/AppShell.tsx    # Persistent desktop sidebar + mobile drawer
│   │   └── ui/                    # Reusable shadcn/ui primitives
│   ├── context/
│   │   └── FinanceContext.tsx     # Unified Supabase + Demo Mode state & CRUD provider
│   ├── data/
│   │   └── demoData.ts            # 67 realistic Indian transactions spanning 3 months
│   ├── lib/
│   │   ├── analytics.ts           # Deterministic metrics, MoM deltas, insights & Smart Alerts
│   │   ├── categories.ts          # 16 Indian default categories & financial goals
│   │   ├── categorizer.ts         # Hybrid categorization engine + user rule learning
│   │   ├── format.ts              # INR (₹) & en-IN number formatting
│   │   ├── pennyAi.ts             # Rule-based + optional anonymized cloud AI assistant
│   │   ├── supabase.ts            # Safe Supabase browser client initialization
│   │   └── parsers/
│   │       ├── smsParser.ts       # Multi-message Indian bank/UPI/card SMS parser
│   │       ├── csvParser.ts       # Auto-header + manual-mapping CSV parser
│   │       ├── pdfParser.ts       # PDF.js statement extractor with OCR warning
│   │       ├── dateUtils.ts       # Indian date & currency string parsing
│   │       └── dedupe.ts          # Reference ID & fuzzy transaction duplicate detection
│   └── pages/                     # Landing, Auth, Onboarding, Dashboard, Transactions, Import, Budgets, Insights, Penny AI, Notifications, Settings
├── .env.example
└── vercel.json
```

---

## Setup Instructions

### 1. Install Dependencies

```bash
npm install
```

### 2. Run Locally (Instant Demo Mode)

You can run Pennywise immediately without configuring any external services:

```bash
npm run dev
```

Click **Explore Demo** on the landing page (or **Explore Live Demo** on `/auth`) to explore 67 realistic Indian sample transactions spanning 3 months, pre-configured budgets, smart alerts, and Penny AI.

### 3. Connect Supabase (Full Auth + Cloud Persistence)

1. Create a free project at [supabase.com](https://supabase.com).
2. Open the **SQL Editor** in your Supabase dashboard and execute [`supabase/schema.sql`](./supabase/schema.sql). This creates:
   - `profiles`, `categories`, `transactions`, `budgets`, `alerts`, and `merchant_rules` tables
   - Indexes and check constraints
   - Row Level Security (RLS) policies on every table (`auth.uid() = user_id`)
   - Auto-provisioning trigger `handle_new_user()` for profiles and 16 default categories on signup
3. Copy `.env.example` to `.env.local` and add your keys:
   ```env
   VITE_SUPABASE_URL=https://your-project-id.supabase.co
   VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
   ```
   *(Never put your Supabase `service_role` key in frontend code.)*
4. Restart `npm run dev`.

---

## Demo Account & Sample Data Instructions

- **Instant Demo:** Click **Explore Demo** on `/` or `/auth`. No registration required.
- **Included Sample Data:** 67 transactions across 3 months (TechNova salary credits, NoBroker rent, Groww SIP, Swiggy, Zomato, Blinkit, Zepto, Uber, Metro, Amazon, Myntra, Netflix, Spotify, BESCOM, Airtel Fiber, Apollo Pharmacy, IndiGo, and an unreviewed UPI P2P transfer).
- **Try Importing:**
  - Go to **Import Data → SMS Alerts** and click **Load Sample SMS Alerts** to test multi-message extraction and duplicate detection.
  - Go to **Import Data → CSV Statement** and click **Load Sample Bank CSV** to test automatic header mapping and manual overrides.
- **Reset Anytime:** Click **Reset Demo Data** in the sidebar or **Settings**.

---

## Testing & Production Build

```bash
# Run unit tests (SMS/CSV parsing, duplicate detection, categorization, analytics, alerts, Penny AI)
npm test

# TypeScript check + production build
npm run build
```

---

## Deploying to Vercel

1. Push this repository to GitHub/GitLab/Bitbucket.
2. Import the repository into [Vercel](https://vercel.com/new).
3. Build settings (auto-detected):
   - **Framework Preset:** Vite
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
4. Add environment variables in Vercel Project Settings:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - *(Optional)* `GEMINI_API_KEY` (server-side only for `/api/penny-ai`, receives anonymized monthly aggregates only)
5. Deploy! `vercel.json` is already configured for SPA client-side routing.

---

## Completed Features

- **Module A — Auth & Onboarding:** Supabase signup/login/logout, onboarding wizard (income, budget, savings goal, currency, financial goal), persistent profile, and one-click Demo Mode.
- **Module B — Ingestion Engine:** Multi-SMS Indian bank/UPI parser, drag-and-drop CSV parser with header auto-detection and manual column mapping, PDF.js text extractor with explicit scanned-PDF OCR warning, duplicate detection, and editable review table.
- **Module C — Hybrid Categorization:** 16 Indian categories, priority-ordered engine (user rules → Indian merchant catalog → keywords → description analysis), confidence scores, "Needs review" flags, custom categories, and automatic rule learning from manual corrections.
- **Module D — Dashboard:** 5 KPI cards, date presets (`This week`, `This month`, `Last month`, `Last 3 months`, `Custom`), Recharts Income vs Expenses, Category Breakdown, Daily Activity, Budget Utilization, dynamic data-backed insights, and Recent Transactions.
- **Module E — Smart Alerts:** 80%/100% budget warnings, category spikes, large transaction verification flags, repeated merchant checks, recurring subscription detection, spending pace overrun projection, configurable thresholds, and dismiss/read controls.
- **Module F — Monthly Insights:** Month-over-month deltas, top merchants, recurring charges, actionable recommendations, CSV report export, and printable PDF statement report.
- **Module G — Transactions Ledger:** Full search, category/type/date/review filters, sorting, manual add, edit with rule learning, bulk categorization, duplicate scanner, and CSV export.
- **Module H — Budgets:** Overall monthly budget, savings target, per-category monthly caps, live progress bars, and warning states.
- **Module I — Penny AI:** Local deterministic financial Q&A grounded in real transaction aggregates, plus optional privacy-preserving serverless endpoint (`/api/penny-ai`) using anonymized totals only.

## Known Limitations & Privacy Notes

- **Scanned PDFs:** PDF.js extracts selectable text only. Scanned/image-only bank statement PDFs require OCR and are explicitly flagged to the user rather than silently failing.
- **No Direct Bank API / Credentials:** Pennywise does not connect directly to Indian banks or collect net-banking credentials/OTPs. It is a personal expense management & analytics tool, not an official banking service.
- **PDF Report Export:** Export PDF triggers a print-optimized report stylesheet (`window.print()`) so users can save a clean vector PDF via the browser's Print → Save as PDF dialog without heavy client-side PDF generation bundles.
