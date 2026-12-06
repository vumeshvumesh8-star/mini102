import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Lock, Mail } from 'lucide-react';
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

interface LocationState {
  from?: { pathname?: string };
}

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { signIn, isSupabaseConfigured, enterLocalPreview } = useAuth();
  const workspace = useOptionalWorkspace();
  const t = getTranslations(workspace?.workspacePreferences.language ?? 'en');

  const rawFrom = (location.state as LocationState | null)?.from?.pathname;
  const redirectTo =
    typeof rawFrom === 'string' && rawFrom.startsWith('/') && !rawFrom.startsWith('//')
      ? rawFrom
      : '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError(null);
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
    setIsSubmitting(false);

    if (result.error) {
      setSubmitError(result.error);
      return;
    }

    navigate(redirectTo, { replace: true });
  }

  return (
    <AuthLayout title={t.login.title} subtitle={t.login.subtitle}>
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

      {submitError && (
        <AlertBanner
          tone="error"
          title="Sign in failed"
          description={submitError}
          className="mb-5"
        />
      )}

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4" noValidate>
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
          <Input
            label={t.login.password}
            type="password"
            name="password"
            autoComplete="current-password"
            placeholder="Enter your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={fieldErrors.password}
            leftIcon={<Lock className="h-4 w-4" />}
            required
          />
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

      <div className="mt-5 space-y-2 text-center text-sm text-slate-600">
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
