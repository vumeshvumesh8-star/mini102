# ClarionBI — Final Project Walkthrough

ClarionBI (**An Explainable Generative AI-Powered Business Intelligence and Decision Support System for Small Businesses**) guides a small-business owner from raw CSV spreadsheets through validated financial intelligence, predictive forecasting, scenario planning, grounded AI Q&A, and executive reporting.

---

## End-to-End Application Flow

### 1. Authentication & Diagnostics (`/login`, `/register`, `/forgot-password`, `/reset-password`, `/connection-test`)
- When Supabase credentials (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`) are configured, `ProtectedRoute` enforces verified Supabase Auth sessions across all private workspace routes.
- New registrations trigger `handle_new_user()` in PostgreSQL (`002_rls_policies.sql`) to provision a user `profiles` row and default `businesses` workspace.
- When evaluating without `.env` credentials, users can run live diagnostics on `/connection-test` or click **Preview Prototype (Offline Local Mode)** on `/login` with isolated sample/in-memory behavior.

### 2. Data Ingestion & Validation (`/data-upload`)
- Supports **7 business dataset schemas** (`sales_transactions`, `income_statements`, `balance_sheets`, `cash_flow_statements`, `customers`, `products`, `inventory_records`) with downloadable sample templates.
- Enforces security checks (`validateUploadFileSecurity`: `.csv` extension, allowed MIME types, `<= 10 MB`, `<= 50,000` rows), header-to-canonical field mapping, row-level type/date/range validation, intra-file & cross-dataset duplicate detection, downloadable error CSVs, explicit confirmation modals before appending/replacing/deleting datasets, and `DatasetRecordsExplorer` inspection.

### 3. Executive Dashboard & 25-Metric Explorer (`/dashboard`, `/analytics`, `/calculations`)
- Computes **25 explainable KPIs** across 5 domains (`Financial Performance`, `Profitability`, `Liquidity & Financial Health`, `Operational & Sales`, `Advanced Business Analytics`) directly from validated dataset rows—never fabricated values.
- Supports Monthly / Quarterly / Yearly granularity, Global & Custom Date Range filtering, Category & Product filtering, Period-over-Period comparison, sortable tables, 8 Recharts visualizations, clickable KPI cards opening `MetricExplainModal` with formulas and input breakdowns, and full methodology docs on `/calculations`.

### 4. Performance Monitoring (`/performance`)
- Evaluates period-over-period KPI shifts and statistical anomalies using configurable **Trailing Moving Averages**, **Percentage Changes**, **Z-Scores**, and **Interquartile Range (IQR)** bounds.
- Surfaces categorized alerts (`revenue`, `margin`, `expense`, `product`, `inventory`, `kpi`) with observed vs. expected values and supporting series—without over-claiming causation.

### 5. Predictive Business Analytics (`/forecasting`)
- Validates historical continuity (refusing `< 4` months or missing target columns and reporting calendar gaps).
- Separates training/testing periods chronologically, evaluates baselines (Naive & 3-Month Moving Average) against **OLS Linear Trend** and **Holt's Exponential Smoothing** using **MAE** and **RMSE**, renders historical vs. predicted charts with 95% prediction intervals, and supports Revenue, Sales Units, Profit, and Product-level forecasts.

### 6. What-If Scenario Simulator (`/what-if`)
- Provides Zod-validated interactive sliders and inputs for Selling Price %, Sales Volume %, COGS %, Operating Expenses %, Marketing Spend %, and Inventory Level % without modifying original uploaded records.
- Calculates hypothetical Revenue, Gross Profit, EBIT, EBITDA, Margins, and Break-Even impacts transparently (`N/A` when required inputs are unavailable), with Save, Rename, Delete (confirmed via modal), Multi-Scenario Comparison, and CSV/PDF export.

### 7. Explainable Generative AI Business Assistant (`/ai-assistant`)
- Pre-computes verified business metrics, top/bottom product margins, period deltas, and optional auto What-If math (`+X%` price simulation) in `aiContextBuilder.ts` before invoking the server-side `ai-assistant` Supabase Edge Function (`supabase/functions/ai-assistant/index.ts`).
- Server enforces JWT verification, `128 KB` payload caps, `20/min` & `250/day` rate limits (`ai_rate_limits`), and server-only `LLM_API_KEY` secrets.
- Renders structured evidence citations, reasoning steps, clarifying questions, data limitations, and 6-part recommendations (`ExplainabilityCard.tsx`), and shows an honest configuration message (never faked responses) if backend keys are absent.

### 8. Business Reports & Exports (`/reports`)
- Builds **9 structured report types** (`Business Performance`, `Financial Analysis`, `Profitability`, `Sales Analysis`, `Inventory`, `Customer Analysis`, `Forecast`, `What-If Scenario`, `AI Business Insights`) from calculated data.
- Previews KPIs, formulas, period comparisons, Recharts visuals, detailed tables, and insights, and exports to **PDF** (embedding serialized PNG chart snapshots), **CSV** (formula-injection protected), and **multi-sheet Excel (`.xls`)**.

### 9. Settings & Security (`/settings`)
- Manages User Profile, Business Profile, Currency, Date Display Format, Financial Year Start Month, Metric Precision & Display Preferences, Notification Preferences, AI Configuration Status, Demo Mode control, Security Audit Summary, and Workspace Reset confirmation dialogs.
