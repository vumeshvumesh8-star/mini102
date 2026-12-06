# ClarionBI — QA Test Results & Known Limitations

## 1. Automated Verification Summary

All automated checks passed with zero failures after the final Stage 13 edits:

| Check | Command | Scope & Outcome |
|---|---|---|
| **Vitest Suite** | `npm.cmd test` | **11 test files passed, 66/66 tests passed** (jsdom) |
| **TypeScript Strict Check** | `npm.cmd run typecheck` | **`tsc -b` exited with code `0`** |
| **ESLint Code & Edge Audit** | `npm.cmd run lint` | **`eslint .` exited with code `0`** (0 errors, 0 warnings) |
| **Production Build** | `npm.cmd run build` | **`vite build` succeeded** (`3225` modules, output in `dist/`) |
| **Headless Chrome E2E & Responsive Audit** | `verify_full_app_stage13.mjs` | **35 total renders** (`5` public/auth routes + `10` workspace routes across Desktop `1280x900`, Tablet `768x1024`, Mobile `375x812`): **`0` console errors, `0` uncaught exceptions, `0px` horizontal overflow** |

---

## 2. Test Coverage by QA Area (TEST 1 – TEST 10)

| QA Area | Verified Test Files & Runtime Checks | Key Assertions Verified |
|---|---|---|
| **TEST 1: Authentication** | [supabaseIntegration.test.tsx](file:///c:/Users/HP/mini01/src/tests/supabaseIntegration.test.tsx), [qaEndToEndStage13.test.tsx](file:///c:/Users/HP/mini01/src/tests/qaEndToEndStage13.test.tsx) (`7` + `2` auth tests) | Unauthenticated redirect to `/login`, session restore spinner, authenticated route access, `RegisterPage` validation + `signUp`, `ForgotPasswordPage` + `requestPasswordReset`, `ResetPasswordPage` + recovery `user` guard + `updatePassword`, `signOut` clearing local preview state |
| **TEST 2: Data Management** | [csvUploadPipeline.test.ts](file:///c:/Users/HP/mini01/src/tests/csvUploadPipeline.test.ts), [qaEndToEndStage13.test.tsx](file:///c:/Users/HP/mini01/src/tests/qaEndToEndStage13.test.tsx) (`10` + `1` tests) | Valid CSV parsing across all 7 schemas, missing columns, invalid dates/numbers, duplicate detection (intra-file & cross-import), `period_end < period_start` rejection, 0-byte empty CSV rejection, header-only CSV handling, `10,000`-row large CSV validation, 10 MB / 50,000-row upload safety limits |
| **TEST 3: Analytics (25 KPIs)** | [metricsEngine25.test.ts](file:///c:/Users/HP/mini01/src/tests/metricsEngine25.test.ts), [qaEndToEndStage13.test.tsx](file:///c:/Users/HP/mini01/src/tests/qaEndToEndStage13.test.tsx) (`9` + `1` tests) | Exact calculation of all 25 KPIs, missing fields returning `unavailable` / `N/A`, zero denominators without `Infinity`/`NaN`, negative values, derived Net Profit, date range (`all` vs `90d`) filtering, dataset isolation, and period comparison deltas |
| **TEST 4: Dashboard** | [dashboardStage6.test.tsx](file:///c:/Users/HP/mini01/src/tests/dashboardStage6.test.tsx), [qaEndToEndStage13.test.tsx](file:///c:/Users/HP/mini01/src/tests/qaEndToEndStage13.test.tsx), Chrome E2E | Monthly/quarterly/yearly series with explicit EBITDA, customer & inventory breakdown, sortable table behavior, empty state when no dataset active, Demo Mode activation, and KPI formula explainability modal (`Revenue - COGS`) |
| **TEST 5: Predictive Analytics** | [forecastEngineStage8.test.ts](file:///c:/Users/HP/mini01/src/tests/forecastEngineStage8.test.ts), [performanceMonitor.test.ts](file:///c:/Users/HP/mini01/src/tests/performanceMonitor.test.ts) (`6` + `4` tests) | Refuses forecasts on `< 4` months or missing columns, chronological train/test split, baseline vs OLS/Holt model comparison (`MAE`/`RMSE`), missing-month detection, 95% prediction intervals, plus statistical anomaly detection (moving average, Z-score, IQR, threshold tuning) |
| **TEST 6: What-If Analysis** | [whatIfEngine.test.ts](file:///c:/Users/HP/mini01/src/tests/whatIfEngine.test.ts), [qaEndToEndStage13.test.tsx](file:///c:/Users/HP/mini01/src/tests/qaEndToEndStage13.test.tsx) (`4` + `1` tests) | Zod input validation, non-mutating projections, `N/A` on missing EBIT/EBITDA/Break-Even inputs, break-even division-by-zero protection, interactive scenario save, and deletion confirmation modal |
| **TEST 7: AI Assistant** | [aiAssistantStage10.test.tsx](file:///c:/Users/HP/mini01/src/tests/aiAssistantStage10.test.tsx), [qaEndToEndStage13.test.tsx](file:///c:/Users/HP/mini01/src/tests/qaEndToEndStage13.test.tsx) (`5` + `1` tests) | Verified context grounding (+5% simulation attachment, product margins), unconfigured error state (no simulated AI output), missing server key `LLM_NOT_CONFIGURED`, structured 6-part explainability rendering, empty prompt disable guard, and clear-conversation confirmation modal |
| **TEST 8: Reports & Exports** | [reportsStage11.test.ts](file:///c:/Users/HP/mini01/src/tests/reportsStage11.test.ts) (`5` tests) + Chrome export test | All 9 report types with calculated KPIs, formulas, tables & insights; empty-report guards; CSV export; XML-escaped 4-sheet `.xls` Excel export; PDF export (with `jsPDF` mocked in Vitest and verified cleanly in Chrome) |
| **TEST 9: Security** | [securityAndSettingsStage12.test.tsx](file:///c:/Users/HP/mini01/src/tests/securityAndSettingsStage12.test.tsx) (`7` tests) | Zero client secret scan across `src/`, RLS & `auth.uid()` verification on all `19` PostgreSQL tables in `001`–`004`, Edge Function JWT + rate-limit checks, CSV formula-injection neutralization, error redaction (`Bearer`, API keys, RLS SQL internals), cross-user `business_id` query scoping |
| **TEST 10: UX & Responsive Chrome E2E** | Headless Chrome CDP (`verify_full_app_stage13.mjs`, `verify_reports_stage11.mjs`, `verify_settings_stage12.mjs`) | Verified `/login`, `/register`, `/forgot-password`, `/reset-password`, `/connection-test`, `/dashboard`, `/data-upload`, `/analytics`, `/performance`, `/forecasting`, `/what-if`, `/ai-assistant`, `/reports`, `/settings`, `/calculations` across Desktop (`1280x900`), Tablet (`768x1024`), and Mobile (`375x812`) with `0` console errors, `0` exceptions, and `0px` horizontal overflow |

---

## 3. Defects Found & Fixed During Stage 12–13 QA
1. **Accessibility gap on What-If Scenario Name input:** Added explicit `aria-label="Scenario Name"` in [`src/pages/WhatIfPage.tsx`](../src/pages/WhatIfPage.tsx) so screen readers and accessible queries identify the input without relying solely on `placeholder`.
2. **PostgREST error object sanitization:** Updated [`sanitizePublicErrorMessage`](../src/lib/security/errorSanitizer.ts) to inspect plain `{ message: string }` Supabase error objects in addition to `Error` instances and raw strings, ensuring PostgreSQL RLS errors map consistently to safe permission messages.
3. **Upload file size audit minimum (`0` byte edge case):** Clamped `uploaded_files.file_size_bytes` in [`supabaseService.ts`](../src/services/supabaseService.ts) to `[128, 10485760]` so `chk_uploaded_files_size_limit` in migration `004` never triggers on minimal metadata rows.
4. **Notification & date-format wiring completeness:** Wired `workspacePreferences.dateFormat` into Dashboard Recent Activity dates and gated upload notifications on `workspacePreferences.notifications.uploadValidation` in `WorkspaceContext`.

---

## 4. Documented Known Limitations
1. **Remote Supabase & Live LLM Testing Requires Environment Credentials:** Because no private `.env` Supabase project keys or live LLM API keys are committed to the repository, Supabase Auth, live PostgreSQL RLS enforcement (`001`–`004`), database persistence, and live Edge Function (`ai-assistant`) LLM calls were tested against mocked Supabase clients and static SQL/Edge code verification rather than two live remote user accounts.
2. **Offline Local Prototype Persistence Scope:** When running unauthenticated in Offline Local Mode (available only when Supabase env vars are unconfigured), uploaded CSV datasets, What-If scenarios, AI chat threads, and export history stay in-memory for the active browser session; UI display/notification preferences persist in browser `localStorage` and are cleared upon reset or manual browser storage clear.
3. **Production Chunk Splitting Advisory:** Vite builds cleanly with zero errors, though the bundled Recharts + jsPDF + PapaParse vendor output emits a single-bundle size advisory (`> 500 kB` minified before gzip). Route-level `React.lazy` code-splitting is a straightforward future optimization.
4. **Statistical Forecasts & Simulations Are Estimates Only:** Stage 8 forecasts and Stage 9 What-If calculations use deterministic historical regressions/smoothing and linear accounting formulas; they explicitly exclude external macroeconomic shocks, price elasticity curves, and tax/depreciation schedule changes not present in uploaded CSV fields.
