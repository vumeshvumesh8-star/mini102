import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Eye, EyeOff, Lock, Mail, Sparkles } from 'lucide-react';
import { z } from 'zod';
import { AuthLayout } from '@/components/layout';
import { AlertBanner, Button, Input } from '@/components/ui';
import { envConfig } from '@/config/env';
import { useAuth } from '@/context/useAuth';
import { useOptionalWorkspace } from '@/context/useWorkspace';
import { getTranslations } from '@/i18n/translations';

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
  password: z.string().min(8, 'Password must be at least 8 characters.'),
});

function deriveBusinessNameFromEmail(email: string): string {
  const localPart = email.split('@')[0] ?? '';
  const cleaned = localPart.replace(/[^a-zA-Z0-9]+/g, ' ').trim();
  if (cleaned.length < 2) return 'My Business';
  const titled = cleaned
    .split(/\s+/)
    .slice(0, 3)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
  return `${titled} Workspace`;
}

interface LocationState {
  from?: { pathname?: string };
}

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, signIn, signUp, isSupabaseConfigured, enterLocalPreview } = useAuth();
  const workspace = useOptionalWorkspace();
  const t = getTranslations(workspace?.workspacePreferences.language ?? 'en');

  const rawFrom = (location.state as LocationState | null)?.from?.pathname;
  const redirectTo =
    typeof rawFrom === 'string' && rawFrom.startsWith('/') && !rawFrom.startsWith('//')
      ? rawFrom
      : '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [signupNotice, setSignupNotice] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError(null);
    setSignupNotice(null);
    setFieldErrors({});

    const validation = loginSchema.safeParse({ email, password });
    if (!validation.success) {
      const nextErrors: { email?: string; password?: string } = {};
      for (const issue of validation.error.issues) {
        if (issue.path[0] === 'email') nextErrors.email = issue.message;
        if (issue.path[0] === 'password') nextErrors.password = issue.message;
      }
      setFieldErrors(nextErrors);
      return;
    }

    setIsSubmitting(true);
    const result = await signIn(validation.data.email, validation.data.password);

    if (result.error && /invalid login credentials/i.test(result.error)) {
      const autoSignUp = await signUp(
        validation.data.email,
        validation.data.password,
        deriveBusinessNameFromEmail(validation.data.email)
      );
      setIsSubmitting(false);

      if (!autoSignUp.error) {
        if (autoSignUp.requiresEmailConfirmation) {
          setSignupNotice(
            'Account created! Please check your email inbox to confirm this email before signing in (or disable Confirm Email in Supabase Dashboard -> Authentication -> Providers -> Email).'
          );
          return;
        }
        navigate(redirectTo, { replace: true });
        return;
      }

      if (/already registered|already exists/i.test(autoSignUp.error)) {
        setSubmitError(
          'An account already exists for this email, but the password is incorrect. Re-enter your password or click Forgot password.'
        );
        return;
      }

      setSubmitError(autoSignUp.error);
      return;
    }

    setIsSubmitting(false);

    if (result.error) {
      setSubmitError(result.error);
      return;
    }

    navigate(redirectTo, { replace: true });
  }

  return (
    <AuthLayout title={t.login.title} subtitle={t.login.subtitle}>
      {/* Mode Switcher: Sign In vs Create Account */}
      <div className="mb-4 grid grid-cols-2 rounded-xl border border-slate-200 bg-slate-50 p-1 text-xs font-semibold">
        <span className="rounded-lg bg-gradient-to-r from-[#5e4dff] to-[#8b5cf6] px-3 py-1.5 text-center text-white shadow-xs">
          {t.login.signIn}
        </span>
        <Link
          to="/register"
          state={{ email: email.trim(), password }}
          className="rounded-lg px-3 py-1.5 text-center text-slate-600 transition-colors hover:text-slate-900"
        >
          {t.login.registerBusiness}
        </Link>
      </div>

      {user && (
        <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-emerald-400/40 bg-emerald-500/10 p-2.5 text-xs">
          <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span className="truncate font-medium">Signed in as {user.email}</span>
          </div>
          <Button
            type="button"
            size="sm"
            variant="primary"
            rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
            onClick={() => navigate(redirectTo, { replace: true })}
          >
            Dashboard
          </Button>
        </div>
      )}

      {isSupabaseConfigured && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-indigo-400/25 bg-indigo-500/10 px-3 py-1.5 text-[11px] font-medium text-indigo-700 dark:text-indigo-300">
          <Sparkles className="h-3.5 w-3.5 shrink-0" />
          <span>
            Enter any email &amp; password — new emails register automatically for cloud sync &amp; live Google Gemini AI.
          </span>
        </div>
      )}

      {!isSupabaseConfigured && (
        <div className="mb-5 space-y-3">
          <AlertBanner
            tone="warning"
            title="Supabase credentials not configured"
            description="Copy .env.example to .env and add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to enable live login."
            action={
              <Link to="/connection-test">
                <Button variant="outline" size="sm">
                  Connection Test
                </Button>
              </Link>
            }
          />
          {envConfig.allowLocalPreview && (
            <Button
              type="button"
              variant="secondary"
              fullWidth
              onClick={() => {
                enterLocalPreview();
                navigate(redirectTo, { replace: true });
              }}
            >
              {t.login.previewPrototype}
            </Button>
          )}
        </div>
      )}

      {signupNotice && (
        <AlertBanner
          tone="success"
          title="Account Registered"
          description={signupNotice}
          className="mb-4"
        />
      )}

      {submitError && (
        <AlertBanner
          tone="error"
          title="Sign in failed"
          description={
            /failed to fetch|network|load failed/i.test(submitError)
              ? 'Cannot reach Supabase Auth server right now (your Supabase project may be paused/INACTIVE in Supabase Dashboard). Restore it in Supabase Dashboard, or open Offline Local Mode below.'
              : submitError
          }
          action={
            /failed to fetch|network|load failed/i.test(submitError) && envConfig.allowLocalPreview ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  enterLocalPreview();
                  navigate(redirectTo, { replace: true });
                }}
              >
                Open Dashboard (Local Mode)
              </Button>
            ) : /already exists|invalid login credentials/i.test(submitError) ? (
              <Link to="/register" state={{ email: email.trim(), password }}>
                <Button variant="outline" size="sm">
                  Register New Email
                </Button>
              </Link>
            ) : undefined
          }
          className="mb-4"
        />
      )}

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5" noValidate>
        <Input
          label={t.login.workEmail}
          type="email"
          name="email"
          autoComplete="email"
          placeholder="owner@smallbiz.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={fieldErrors.email}
          leftIcon={<Mail className="h-4 w-4" />}
          required
        />

        <div>
          <div className="relative">
            <Input
              label={t.login.password}
              type={showPassword ? 'text' : 'password'}
              name="password"
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={fieldErrors.password}
              leftIcon={<Lock className="h-4 w-4" />}
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-2.5 top-8 cursor-pointer rounded p-1 text-slate-400 hover:text-slate-700"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          <div className="mt-1.5 text-right">
            <Link
              to="/forgot-password"
              className="text-xs font-medium text-[var(--bi-brand-primary)] hover:underline"
            >
              {t.login.forgotPassword}
            </Link>
          </div>
        </div>

        <Button
          type="submit"
          variant="primary"
          fullWidth
          isLoading={isSubmitting}
          disabled={!isSupabaseConfigured}
        >
          {t.login.signIn}
        </Button>
      </form>

      <div className="mt-4 space-y-2 text-center text-sm text-slate-600">
        {isSupabaseConfigured && envConfig.allowLocalPreview && (
          <div className="pb-1">
            <Button
              type="button"
              variant="outline"
              fullWidth
              onClick={() => {
                enterLocalPreview();
                navigate(redirectTo, { replace: true });
              }}
            >
              {t.login.previewPrototype}
            </Button>
          </div>
        )}
        <p>
          {t.login.needAccount}{' '}
          <Link to="/register" className="font-semibold text-[var(--bi-brand-primary)] hover:underline">
            {t.login.registerBusiness}
          </Link>
        </p>
        <p className="text-xs text-slate-500">
          <Link to="/connection-test" className="hover:underline">
            {t.login.connectionDiagnostics}
          </Link>
        </p>
      </div>
    </AuthLayout>
  );
}
