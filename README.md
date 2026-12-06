# ClarionBI — Explainable Generative AI Business Intelligence & Decision Support System

A responsive React + Vite + TypeScript + Supabase SaaS application built to help small businesses understand their financial and operational performance with 25 explainable metrics, CSV validation, predictive analytics, what-if simulations, and generative AI decision support.

---

## Implemented Capabilities (Stages 1–12)

- **Stage 1–3 (Foundation, UI System & Supabase Backend):** React 19, Vite 8, Tailwind CSS v4, strict TypeScript, Supabase Auth (`/login`, `/register`, `/forgot-password`, `/reset-password`), `ProtectedRoute`, and 19 PostgreSQL tables (`001`–`004` migrations) protected by Row Level Security (`auth.uid()`).
- **Stage 4–5 (CSV Ingestion Pipeline & 25-Metric Engine):** Schema-driven CSV importer (PapaParse + Zod/domain validators, column auto-mapping, duplicate/rejected row reporting, overwrite confirmation) and modular TypeScript calculation engine computing 25 explainable business metrics across 5 domains with strict `N/A` handling when inputs are missing.
- **Stage 6–7 (Executive Dashboard & Business Performance Monitoring):** Interactive `/dashboard` (5 category tabs, 25 clickable KPI cards with formula explainability, 8 Recharts charts, Period Comparison, search & segment filters) and `/performance` (moving average, % change, Z-score, IQR anomaly detection with configurable thresholds and product watchlists).
- **Stage 8–9 (Predictive Analytics & What-If Simulator):** `/forecasting` (chronological train/test split, naive & moving average baselines, OLS regression, Holt's exponential smoothing, MAE/RMSE evaluation, 95% intervals) and `/what-if` (non-mutating 6-lever scenario simulator, scenario comparison, CSV/PDF export).
- **Stage 10–11 (Explainable Generative AI Assistant & Reporting):** `/ai-assistant` backed by the `supabase/functions/ai-assistant` Edge Function with grounded KPI evidence, 6-part recommendations, and honest unconfigured error state (no simulated AI responses); `/reports` supporting 9 structured report types, live previews, SVG-to-PNG charts in PDF, CSV, and 4-sheet Excel `.xls` exports.
- **Stage 12 (Settings, Security & Usability):** Complete `/settings` page (User Profile, Business & Financial Year Settings, Currency, Date Formats, Metric Display & Notification Preferences, AI Configuration Status, Security Verification & Documented Limitations), upload security limits (10 MB / 50,000 rows), CSV formula-injection neutralization, public error sanitization, AI endpoint rate limiting (`20/min`, `250/day`), keyboard skip-links, tooltips, and confirmation dialogs.

---

## Documentation & Guides

- **Installation Guide:** [docs/INSTALLATION.md](./docs/INSTALLATION.md)
- **Production Setup Guide:** [docs/PRODUCTION_SETUP_GUIDE.md](./docs/PRODUCTION_SETUP_GUIDE.md)
- **Supabase Setup & Production Guide:** [supabase/README.md](./supabase/README.md) • [docs/SUPABASE_DEPLOYMENT_GUIDE.md](./docs/SUPABASE_DEPLOYMENT_GUIDE.md)
- **Environment Variable Guides (Secret-Free):** [docs/ENVIRONMENT_VARIABLES.md](./docs/ENVIRONMENT_VARIABLES.md) • [`.env.example`](./.env.example) • [`.env.production.example`](./.env.production.example)
- **Database Schema & RLS Documentation (19 Tables):** [docs/DATABASE_SCHEMA.md](./docs/DATABASE_SCHEMA.md)
- **25 Metric Formulas & Methodology:** [docs/METRIC_FORMULAS.md](./docs/METRIC_FORMULAS.md)
- **Application User Manual:** [docs/USER_MANUAL.md](./docs/USER_MANUAL.md)
- **Architecture Diagram:** [docs/ARCHITECTURE_DIAGRAM.md](./docs/ARCHITECTURE_DIAGRAM.md)
- **QA Test Results & Known Limitations:** [docs/TEST_RESULTS_AND_LIMITATIONS.md](./docs/TEST_RESULTS_AND_LIMITATIONS.md)
- **Final Feature Checklist & Walkthrough:** [docs/FINAL_FEATURE_CHECKLIST.md](./docs/FINAL_FEATURE_CHECKLIST.md) • [docs/FINAL_WALKTHROUGH.md](./docs/FINAL_WALKTHROUGH.md)

---

## Installation & Quick Start

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   ```bash
   cp .env.example .env
   ```
   Fill in your public Supabase values:
   ```env
   VITE_APP_NAME="ClarionBI — Explainable AI Decision Support"
   VITE_APP_ENV="development"
   VITE_SUPABASE_URL="https://your-project-id.supabase.co"
   VITE_SUPABASE_ANON_KEY="your-public-anon-key"
   ```
   > **Security Rule:** Never expose Supabase `service_role` keys or LLM API keys in `.env` or `VITE_*` variables.

3. **Apply SQL Migrations:**
   Follow [`supabase/README.md`](./supabase/README.md) to run:
   - `supabase/migrations/001_initial_schema.sql`
   - `supabase/migrations/002_rls_policies.sql`
   - `supabase/migrations/003_dataset_types_and_inventory.sql`
   - `supabase/migrations/004_security_hardening_and_preferences.sql`

4. **Deploy Server-Side AI Edge Function (Optional for Live AI):**
   ```bash
   supabase functions deploy ai-assistant
   supabase secrets set LLM_PROVIDER="gemini" LLM_MODEL="gemini-2.5-flash" LLM_API_KEY="your-secret-api-key"
   ```

5. **Start the development server:**
   ```bash
   npm run dev
   ```
   Visit [http://localhost:5173/connection-test](http://localhost:5173/connection-test) to verify Supabase Auth and PostgreSQL schema readiness.

---

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Starts Vite development server on port `5173` |
| `npm run test` | Runs Vitest unit & integration test suite (`11` files, `66` tests) |
| `npm run typecheck` | Runs strict TypeScript checks (`tsc -b`) |
| `npm run lint` | Runs ESLint across all files |
| `npm run build` | Typechecks and builds production bundle into `dist/` |
