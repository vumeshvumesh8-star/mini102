import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { z } from 'zod';
import { AuthLayout } from '@/components/layout';
import { AlertBanner, Button } from '@/components/ui';
import { envConfig } from '@/config/env';
import { useAuth } from '@/context/useAuth';
import { useOptionalWorkspace } from '@/context/useWorkspace';
import { getTranslations } from '@/i18n/translations';

const REMEMBER_EMAIL_KEY = 'clarionbi_remembered_email';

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

function readRememberedEmail(): { email: string; remember: boolean } {
  try {
    const saved = window.localStorage.getItem(REMEMBER_EMAIL_KEY);
    if (saved && saved.trim().length > 0) {
      return { email: saved, remember: true };
    }
  } catch {
    // Ignore storage access errors in restricted environments
  }
  return { email: '', remember: false };
}

function persistRememberedEmail(email: string, remember: boolean): void {
  try {
    if (remember && email.trim().length > 0) {
      window.localStorage.setItem(REMEMBER_EMAIL_KEY, email.trim());
    } else {
      window.localStorage.removeItem(REMEMBER_EMAIL_KEY);
    }
  } catch {
    // Ignore storage access errors in restricted environments
  }
}

interface LocationState {
  from?: { pathname?: string };
}

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, signIn, signUp, isSupabaseConfigured, enterLocalPreview } = useAuth();
  const workspace = useOptionalWorkspace();
  const isDark = (workspace?.workspacePreferences.theme ?? 'dark') === 'dark';
  const t = getTranslations(workspace?.workspacePreferences.language ?? 'en');

  const rawFrom = (location.state as LocationState | null)?.from?.pathname;
  const redirectTo =
    typeof rawFrom === 'string' && rawFrom.startsWith('/') && !rawFrom.startsWith('//')
      ? rawFrom
      : '/dashboard';

  const initialRemembered = readRememberedEmail();
  const [email, setEmail] = useState(initialRemembered.email);
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(initialRemembered.remember);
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

    persistRememberedEmail(validation.data.email, rememberMe);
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

  const inputBaseClass = [
    'w-full rounded-xl border py-3 pr-10 pl-10 text-sm transition-colors focus:outline-none focus:ring-2',
    isDark
      ? 'border-slate-700 bg-slate-900/70 text-slate-100 placeholder:text-slate-400 focus:border-[#7c5cff] focus:ring-[#7c5cff]/25'
      : 'border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 focus:border-[#5335d4] focus:ring-[#5335d4]/15',
  ].join(' ');

  return (
    <AuthLayout
      variant="split"
      title={t.login.welcomeBack}
      subtitle={t.login.signInAccount}
      screenReaderContext={t.login.title}
    >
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

      {!isSupabaseConfigured && (
        <div className="mb-4 space-y-2.5">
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

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4" noValidate>
        {/* Email Input */}
        <div>
          <label htmlFor="login-email" className="sr-only">
            {t.login.workEmail}
          </label>
          <div className="relative flex items-center">
            <Mail
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 h-4 w-4 text-slate-400"
            />
            <input
              id="login-email"
              type="email"
              name="email"
              autoComplete="email"
              placeholder={t.login.emailPlaceholder}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={Boolean(fieldErrors.email)}
              className={[
                inputBaseClass,
                fieldErrors.email ? 'border-red-400 focus:border-red-500 focus:ring-red-200' : '',
              ].join(' ')}
              required
            />
          </div>
          {fieldErrors.email && (
            <p className="mt-1 text-xs font-medium text-red-500">{fieldErrors.email}</p>
          )}
        </div>

        {/* Password Input */}
        <div>
          <label htmlFor="login-password" className="sr-only">
            {t.login.password}
          </label>
          <div className="relative flex items-center">
            <Lock
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 h-4 w-4 text-slate-400"
            />
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              name="password"
              autoComplete="current-password"
              placeholder={t.login.passwordPlaceholder}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={Boolean(fieldErrors.password)}
              className={[
                inputBaseClass,
                fieldErrors.password ? 'border-red-400 focus:border-red-500 focus:ring-red-200' : '',
              ].join(' ')}
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-3 cursor-pointer rounded p-1 text-slate-400 transition-colors hover:text-slate-700"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {fieldErrors.password && (
            <p className="mt-1 text-xs font-medium text-red-500">{fieldErrors.password}</p>
          )}
        </div>

        {/* Remember Me & Forgot Password Row */}
        <div className="flex items-center justify-between gap-2 text-xs">
          <label className="inline-flex cursor-pointer items-center gap-2 text-slate-600 select-none">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => {
                const checked = e.target.checked;
                setRememberMe(checked);
                persistRememberedEmail(email, checked);
              }}
              className="h-4 w-4 cursor-pointer rounded border-slate-300 text-[#5335d4] accent-[#5335d4]"
            />
            <span>{t.login.rememberMe}</span>
          </label>
          <Link
            to="/forgot-password"
            className="font-medium text-[#5335d4] hover:underline dark:text-[#9c86ff]"
          >
            {t.login.forgotPassword}
          </Link>
        </div>

        {/* Primary Sign In CTA Button */}
        <button
          type="submit"
          disabled={!isSupabaseConfigured || isSubmitting}
          className="flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#4b2ed4] to-[#5a3de8] px-4 text-sm font-semibold text-white shadow-[0_8px_20px_rgba(75,46,212,0.28)] transition-all hover:from-[#4125c7] hover:to-[#5033dc] disabled:cursor-not-allowed disabled:opacity-55"
        >
          <span>{isSubmitting ? 'Signing In...' : t.login.signIn}</span>
          <ArrowRight aria-hidden="true" className="h-4 w-4" />
        </button>
      </form>

      {/* Sign Up & Optional Local Preview Footer */}
      <div className="mt-5 space-y-2 text-center text-sm text-slate-600">
        <p>
          {t.login.dontHaveAccount}{' '}
          <Link
            to="/register"
            state={{ email: email.trim(), password }}
            className="font-semibold text-[#5335d4] hover:underline dark:text-[#9c86ff]"
          >
            {t.login.signUpCta}
          </Link>
        </p>

        {isSupabaseConfigured && envConfig.allowLocalPreview && (
          <p className="text-xs">
            <button
              type="button"
              onClick={() => {
                enterLocalPreview();
                navigate(redirectTo, { replace: true });
              }}
              className="cursor-pointer font-medium text-slate-500 underline-offset-2 hover:text-slate-800 hover:underline"
            >
              {t.login.previewPrototype}
            </button>
          </p>
        )}
      </div>
    </AuthLayout>
  );
}
