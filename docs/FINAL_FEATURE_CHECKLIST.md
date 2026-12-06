# ClarionBI — Final Feature Checklist

All modules below have been implemented and verified in TypeScript, ESLint, Vitest (`11` suites / `67` tests), production `vite build`, and headless Chrome browser inspection.

## Authentication, Security & Backend
- [x] Supabase Auth flows: Register (`/register`), Login (`/login`), Logout, Forgot Password (`/forgot-password`), Password Recovery (`/reset-password`), persistent session restoration, and `ProtectedRoute` guards
- [x] Production environment enforcement (`VITE_APP_ENV="production"` disables Offline Local Preview bypass; open-redirect hardened on login)
- [x] `19` PostgreSQL tables across migrations `001`–`004` with `ENABLE ROW LEVEL SECURITY` and `auth.uid()` ownership policies
- [x] Server-side file upload metadata constraints (`<= 10 MB`, CSV MIME allowlist, `<= 50,000` rows trigger)
- [x] Server-side Edge Function `ai-assistant` with JWT verification, `128 KB` payload cap, `20 req/min` & `250 req/day` rate limiting (`check_ai_rate_limit`), configurable `ALLOWED_ORIGIN` CORS, and server-only `LLM_API_KEY`
- [x] Public error sanitizer (`sanitizePublicErrorMessage`) and CSV formula-injection neutralization (`sanitizeCsvCell`)

## Data Management & Analytics Engine
- [x] 7 CSV dataset schemas (`sales_transactions`, `income_statements`, `balance_sheets`, `cash_flow_statements`, `customers`, `products`, `inventory_records`) with sample templates
- [x] Column mapper, row-level type/date/range validation, intra-file & cross-import duplicate detection, confirmation dialogs before append/replace/delete, downloadable error CSVs, and records inspector
- [x] 25 explainable business KPIs across 5 categories (`metricEngine.ts`), missing-data `N/A` handling, zero-denominator guards, formula modal, and `/calculations` methodology page

## Executive BI, Monitoring, Forecasting & Decision Support
- [x] Executive `/dashboard`: 5 KPI tabs, 25 clickable KPI cards, 8 Recharts charts, date/granularity/category/product/search filters, period comparison, sortable tables, empty states
- [x] Performance Monitoring (`/performance`): period comparison, moving averages, % change, Z-score, IQR anomaly detection, configurable thresholds, product watchlist alerts
- [x] Predictive Analytics (`/forecasting`): chronological train/test split, naive & moving average baselines, OLS regression & Holt's smoothing, MAE/RMSE comparison, 95% intervals, `< 4` months & gap refusal guards
- [x] What-If Analysis (`/what-if`): Zod-validated 6-lever simulator, non-mutating math, break-even safety, Save/Rename/Delete/Compare scenarios, CSV/PDF export
- [x] Explainable AI Assistant (`/ai-assistant`): grounded metrics context builder, auto `+5%` What-If context attachment, conversation threads, copy response, 6-part recommendations, honest unconfigured/error state

## Reporting, Settings & Usability
- [x] Reports Module (`/reports`): 9 structured report types, live previews with Recharts SVG->PNG PDF embedding, CSV, and 4-sheet Excel `.xls` export, empty-report & error guards
- [x] Settings & Security (`/settings`): User Profile, Business Profile, Currency, Date Display Format, Financial Year Start, Metric Precision & Display Toggles, Notification Preferences, AI Status, Security Audit Summary, Confirmation Dialogs, and Live Supabase Diagnostics
- [x] Accessibility & Responsive Polish: `"Skip to main content"` link, `:focus-visible` keyboard rings, `Tooltip`, `ConfirmDialog`, verified Desktop (`1280x900`), Tablet (`768x1024`), and Mobile (`375x812`) with `0px` horizontal overflow

## Remaining Deployment Step Requiring User Cloud Credentials
- [ ] Push to a remote host (Vercel/Netlify/Cloudflare Pages) and remote Supabase project with live `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and `LLM_API_KEY` secrets *(not executed automatically because no remote hosting/Supabase credentials exist in this local workspace)*
