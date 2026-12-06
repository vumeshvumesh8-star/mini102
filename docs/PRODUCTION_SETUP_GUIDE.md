# ClarionBI — Production Setup & Hosting Guide

This guide prepares ClarionBI for production deployment on static frontend hosts (Vercel, Netlify, or Cloudflare Pages) backed by Supabase (Auth, PostgreSQL with RLS, and Edge Functions).

---

## 1. Pre-Deployment Production Readiness Checklist
- **Strict TypeScript & Linting:** Confirm `npm run typecheck` and `npm run lint` exit with `0`.
- **Clean Production Build:** Run `npm run build` (`vite build` outputs optimized, lazy-split assets into `dist/` with source maps disabled).
- **Zero Hardcoded Secrets:** Verify `.env` is excluded from Git and only public `VITE_*` variables are configured in your hosting provider.
- **Disable Offline Preview Bypass in Production:** Set `VITE_APP_ENV="production"` in production environment variables so [ProtectedRoute](../src/components/layout/ProtectedRoute.tsx) and [AuthContext](../src/context/AuthContext.tsx) strictly block unauthenticated offline preview bypass.

---

## 2. Build Configuration Summary ([vite.config.ts](../vite.config.ts))
- Output directory: `dist/`
- Target ES syntax: `es2022`
- Source maps: `false` (disabled in production to avoid leaking client internals)
- Route-level lazy loading (`React.lazy` in [src/App.tsx](../src/App.tsx)) splits analytical dashboards, forecasting, AI assistant, reports, and settings into separate on-demand chunks.

---

## 3. Deploying Frontend to Vercel / Netlify / Cloudflare Pages

### Option A: Vercel (Pre-configured via [`vercel.json`](../vercel.json))
1. Connect your repository in Vercel.
2. Build Command: `npm run build`
3. Output Directory: `dist`
4. Add environment variables from [`.env.production.example`](../.env.production.example):
   - `VITE_APP_NAME="ClarionBI — Explainable AI Decision Support"`
   - `VITE_APP_ENV="production"`
   - `VITE_SUPABASE_URL="https://<project-ref>.supabase.co"`
   - `VITE_SUPABASE_ANON_KEY="<public-anon-key>"`
5. [`vercel.json`](../vercel.json) automatically applies SPA route fallback rewrites (`/(.*) -> /index.html`) for deep links (`/dashboard`, `/reset-password`) and strict security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`).

### Option B: Netlify / Cloudflare Pages (Pre-configured via [`public/_redirects`](../public/_redirects))
1. Build Command: `npm run build`
2. Publish Directory: `dist`
3. Configure the exact same 4 `VITE_*` variables.
4. `public/_redirects` copies automatically into `dist/_redirects` (`/* /index.html 200`) so SPA routing and Supabase Auth recovery redirects work on refresh.

---

## 4. Post-Deployment Verification Steps
1. Open `https://your-production-domain.com/connection-test` and run **Connection Test** to verify Supabase Auth reachability and RLS-protected table readiness.
2. Verify `/login` does **not** display an Offline Preview bypass button when `VITE_APP_ENV="production"`.
3. Register a new account (`/register`), confirm email verification, sign in (`/login`), upload a sample CSV dataset (`/data-upload`), test `/dashboard` and `/reports`, test Forgot Password (`/forgot-password` → `/reset-password`), and test a grounded question in `/ai-assistant`.
