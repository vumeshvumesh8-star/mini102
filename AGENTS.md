# AGENTS.md — Project Rules & Architecture Guidelines

## Project Identity
**Title:** An Explainable Generative AI-Powered Business Intelligence and Decision Support System for Small Businesses  
**Workspace:** `c:\Users\HP\mini01`

---

## Core Development Rules (Mandatory)
1. **Clean, Modular, Reusable Code:** Keep components, hooks, analytics calculators, and services small, single-purpose, and composable. Avoid duplicated business logic.
2. **Clear Folder Structure:** Strictly follow the approved directory layout separating UI components, pages, analytics engine, validation, Supabase client/services, types, and Edge Functions.
3. **TypeScript Strictness:** Use explicit TypeScript types and interfaces across all data models, CSV mappings, metric results, scenarios, API payloads, and UI props. Avoid `any`.
4. **No Hardcoded Metrics on Real Data:** Never hardcode, mock, or fabricate dashboard metrics when real uploaded data exists. Every displayed number must trace back to validated database records.
5. **No Fake AI Responses:** Never simulate, hardcode, or pretend an LLM was called. If the AI service or API key is unavailable or unconfigured, surface a clear, honest error/configuration state.
6. **Strict Missing-Data Handling:** Do not display calculated metrics if required input columns or records are missing. Return an explicit `unavailable` status with the exact missing fields and formula explanation.
7. **Validate All Uploaded Data:** Every CSV upload must pass structural, type, date, and range validation (via PapaParse + Zod/custom validators) with row-level error/warning reporting before persistence.
8. **Complete UI State Handling:** Every async view, widget, and action must gracefully handle `loading`, `empty`, `success`, and `error` states.
9. **100% Functional Controls:** Never render dead or placeholder buttons, tabs, filters, or toggles. Every visible interactive control must be wired to real working logic.
10. **Responsive Design:** All layouts, navigation, data tables, charts, and modals must work cleanly across desktop, tablet, and mobile viewports.
11. **Protect Secrets & Credentials:** Never expose LLM API keys, Supabase service-role keys, or database credentials in client-side code, `VITE_*` env vars, or committed `.env` files. Keep LLM calls inside server-side Supabase Edge Functions.
12. **Supabase Row Level Security (RLS):** Enable RLS on all PostgreSQL tables and enforce `auth.uid() = user_id` policies for all read/write operations.
13. **Never Overwrite Without Confirmation:** Importing or updating a dataset with existing user data must always prompt for explicit confirmation (New Dataset vs. Append vs. Confirmed Overwrite).
14. **Documentation & Comments:** Document metric formulas, validation rules, Edge Function contracts, RLS policies, and non-obvious logic clearly.

---

## Technology Stack
- **Frontend:** React.js + Vite + TypeScript
- **Styling:** Tailwind CSS
- **Backend / Database / Auth:** Supabase (PostgreSQL, Supabase Auth, Supabase Edge Functions)
- **Charts:** Recharts
- **CSV Processing:** PapaParse
- **Analytics Engine:** Modular TypeScript calculation engine (25 explainable business metrics + statistical forecasting & what-if simulation)
- **Predictive Analytics (Optional Extension):** Python/FastAPI + scikit-learn service only if multi-variate ML beyond statistical forecasting is enabled
- **AI Assistant:** Configurable LLM provider accessed exclusively via Supabase Edge Function with grounded metric context & explainability metadata
- **Exports:** CSV (PapaParse) and PDF (jsPDF / jspdf-autotable)

---

## Architectural Guardrails
- **Explainability First:** Every metric card, forecast, what-if projection, and AI answer must expose *how* it was derived (formula, input fields used, period scope, and data-quality caveats).
- **Workflow Discipline:** Update the project checklist as phases complete, verify TypeScript compilation and tests after changes, and do not skip validation or RLS checks.
