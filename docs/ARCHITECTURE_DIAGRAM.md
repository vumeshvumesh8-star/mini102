# ClarionBI — System Architecture Diagram

## High-Level Architecture & Security Boundaries

```mermaid
flowchart TB
  subgraph Client["Browser Client (React 19 + TypeScript + Vite SPA)"]
    UI["Pages & UI Kit<br/>(Dashboard, Upload, Analytics, Performance,<br/>Forecasting, What-If, AI Assistant, Reports, Settings)"]
    Val["CSV Ingestion & Input Sanitizer<br/>(PapaParse + Zod + File/Cell Security)"]
    Engine["Deterministic Analytics Engine<br/>(25 KPIs, Anomaly Detection, OLS/Holt Forecasting, What-If, 9 Reports)"]
    Exporter["Client Export Engine<br/>(jsPDF + SVG->PNG + CSV/Excel XML)"]
    Ctx["AuthContext & WorkspaceContext<br/>(No LLM Keys / No Service-Role Keys)"]

    UI --> Val
    Val --> Engine
    Engine --> UI
    Engine --> Exporter
    Ctx --> UI
    Ctx --> Engine
  end

  subgraph Edge["Supabase Edge Runtime (Deno)"]
    Fn["Edge Function: ai-assistant<br/>JWT Auth + 128KB Cap + Rate Limiter (20/min, 250/day)"]
    Secrets["Server-Only Secrets<br/>(LLM_API_KEY, LLM_PROVIDER, LLM_MODEL, ALLOWED_ORIGIN)"]
    Secrets --> Fn
  end

  subgraph DB["Supabase Managed Backend"]
    Auth["Supabase Auth<br/>(Email/Password, Recovery Redirects /reset-password)"]
    PG["PostgreSQL Database (19 Tables)<br/>RLS Enabled (auth.uid() & is_authorized_business)<br/>Upload CHECKs & Row Cap Trigger (<= 50k rows)"]
    RPC["RPC: check_ai_rate_limit()"]
    PG --- RPC
  end

  LLM["Configured External LLM API<br/>(Gemini / OpenAI-Compatible)"]

  Ctx <-->|"Public URL + Anon Key (JWT Session)"| Auth
  Ctx <-->|"RLS-Enforced HTTPS Queries"| PG
  Ctx -->|"POST Verified Context + User JWT"| Fn
  Fn -->|"Verify User JWT"| Auth
  Fn -->|"Check Quota via User Client"| RPC
  Fn <-->|"HTTPS Server-Side Call with LLM_API_KEY"| LLM
```

---

## Core Architectural Principles
1. **Verified Math Before AI:** Every dashboard KPI, chart, anomaly alert, forecast, scenario projection, and report figure is calculated deterministically in client TypeScript (`src/analytics/`) from validated CSV/PostgreSQL records before reaching the UI or AI prompt.
2. **Strict Secret Isolation:** Only public `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` exist in client bundles; `LLM_API_KEY` lives strictly inside Supabase Edge Function secrets.
3. **Database Defense-in-Depth:** Every one of the `19` PostgreSQL tables enforces Row Level Security (`auth.uid()` ownership), server upload constraints (`<= 10 MB`, CSV MIME types, `<= 50,000` rows), and `ai_rate_limits` quotas.
4. **Honest Missing-Data & Error States:** Missing inputs produce `unavailable` / `N/A` with exact field explanations; missing AI credentials show explicit setup diagnostics without ever simulating LLM output.
