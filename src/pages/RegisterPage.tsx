import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Building2, Lock, Mail } from 'lucide-react';
import { z } from 'zod';
import { AuthLayout } from '@/components/layout';
import { AlertBanner, Button, Input } from '@/components/ui';
import { envConfig } from '@/config/env';
import { useAuth } from '@/context/useAuth';
import { useOptionalWorkspace } from '@/context/useWorkspace';
import { getFeatureTranslations } from '@/i18n/featureTranslations';

const registerSchema = z
  .object({
    businessName: z.string().trim().min(2, 'Business name must be at least 2 characters.'),
    email: z.string().trim().email('Enter a valid email address.'),
    password: z.string().min(8, 'Password must be at least 8 characters.'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

type RegisterErrors = Partial<Record<'businessName' | 'email' | 'password' | 'confirmPassword', string>>;

interface RegisterPrefillState {
  email?: string;
  password?: string;
}

export function RegisterPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const prefill = (location.state as RegisterPrefillState | null) ?? {};
  const { signUp, isSupabaseConfigured, enterLocalPreview } = useAuth();
  const workspace = useOptionalWorkspace();
  const ft = getFeatureTranslations(workspace?.workspacePreferences.language ?? 'en').register;

  const [businessName, setBusinessName] = useState('');
  const [email, setEmail] = useState(prefill.email ?? '');
  const [password, setPassword] = useState(prefill.password ?? '');
  const [confirmPassword, setConfirmPassword] = useState(prefill.password ?? '');
  const [fieldErrors, setFieldErrors] = useState<RegisterErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmationNotice, setConfirmationNotice] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError(null);
    setConfirmationNotice(null);
    setFieldErrors({});

    const validation = registerSchema.safeParse({
      businessName,
      email,
      password,
      confirmPassword,
    });

    if (!validation.success) {
      const nextErrors: RegisterErrors = {};
      for (const issue of validation.error.issues) {
        const key = issue.path[0];
        if (
          key === 'businessName' ||
          key === 'email' ||
          key === 'password' ||
          key === 'confirmPassword'
        ) {
          nextErrors[key] = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      return;
    }

    setIsSubmitting(true);
    const result = await signUp(
      validation.data.email,
      validation.data.password,
      validation.data.businessName
    );
    setIsSubmitting(false);

    if (result.error) {
      setSubmitError(result.error);
      return;
    }

    if (result.requiresEmailConfirmation) {
      setConfirmationNotice(
        'Registration submitted. Please check your email inbox to confirm your account before signing in.'
      );
      return;
    }

    navigate('/dashboard', { replace: true });
  }

  return (
    <AuthLayout
      title={ft.title}
      subtitle={ft.subtitle}
    >
      {!isSupabaseConfigured && (
        <AlertBanner
          tone="warning"
          title="Supabase Auth not configured"
          description="Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env to enable user registration."
          className="mb-5"
        />
      )}

      {submitError && (
        <AlertBanner
          tone="error"
          title="Registration failed"
          description={
            /failed to fetch|network|load failed/i.test(submitError)
              ? 'Cannot reach Supabase Auth server right now (your Supabase project may be paused/INACTIVE in Supabase Dashboard). Restore it in Supabase Dashboard, or open Offline Local Mode.'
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
                  navigate('/dashboard', { replace: true });
                }}
              >
                Open Dashboard (Local Mode)
              </Button>
            ) : undefined
          }
          className="mb-5"
        />
      )}

      {confirmationNotice && (
        <AlertBanner
          tone="success"
          title="Confirm your email"
          description={confirmationNotice}
          className="mb-5"
        />
      )}

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4" noValidate>
        <Input
          label={ft.businessNameLabel}
          type="text"
          name="businessName"
          placeholder="Northstar Retail Co."
          value={businessName}
          onChange={(e) => setBusinessName(e.target.value)}
          error={fieldErrors.businessName}
          leftIcon={<Building2 className="h-4 w-4" />}
          required
        />

        <Input
          label={ft.workEmailLabel}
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

        <Input
          label={ft.passwordLabel}
          type="password"
          name="password"
          autoComplete="new-password"
          placeholder="Minimum 8 characters"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={fieldErrors.password}
          leftIcon={<Lock className="h-4 w-4" />}
          required
        />

        <Input
          label={ft.confirmPasswordLabel}
          type="password"
          name="confirmPassword"
          autoComplete="new-password"
          placeholder="Re-enter your password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          error={fieldErrors.confirmPassword}
          leftIcon={<Lock className="h-4 w-4" />}
          required
        />

        <Button
          type="submit"
          variant="primary"
          fullWidth
          isLoading={isSubmitting}
          disabled={!isSupabaseConfigured}
        >
          {ft.createAccountBtn}
        </Button>
      </form>

      <p className="mt-5 text-center text-sm text-slate-600">
        {ft.alreadyRegistered}{' '}
        <Link to="/login" className="font-semibold text-[var(--bi-brand-primary)] hover:underline">
          {ft.signInLink}
        </Link>
      </p>
    </AuthLayout>
  );
}
