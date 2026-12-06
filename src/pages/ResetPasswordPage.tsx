import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { z } from 'zod';
import { AuthLayout } from '@/components/layout';
import { AlertBanner, Button, Input } from '@/components/ui';
import { useAuth } from '@/context/useAuth';

const resetSchema = z
  .object({
    password: z.string().min(8, 'New password must be at least 8 characters.'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

export function ResetPasswordPage() {
  const navigate = useNavigate();
  const { updatePassword, user, isSupabaseConfigured } = useAuth();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ password?: string; confirmPassword?: string }>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [updatedSuccess, setUpdatedSuccess] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFieldErrors({});
    setSubmitError(null);

    const parsed = resetSchema.safeParse({ password, confirmPassword });
    if (!parsed.success) {
      const next: { password?: string; confirmPassword?: string } = {};
      for (const issue of parsed.error.issues) {
        if (issue.path[0] === 'password') next.password = issue.message;
        if (issue.path[0] === 'confirmPassword') next.confirmPassword = issue.message;
      }
      setFieldErrors(next);
      return;
    }

    setIsSubmitting(true);
    const result = await updatePassword(parsed.data.password);
    setIsSubmitting(false);

    if (result.error) {
      setSubmitError(result.error);
      return;
    }

    setUpdatedSuccess(true);
    setTimeout(() => {
      navigate('/dashboard', { replace: true });
    }, 1200);
  }

  return (
    <AuthLayout
      title="Set a new password"
      subtitle="Complete your password recovery by choosing a strong new password."
    >
      {!isSupabaseConfigured ? (
        <AlertBanner
          tone="warning"
          title="Supabase Auth not configured"
          description="Configure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env to enable password resets."
          className="mb-5"
        />
      ) : !user ? (
        <AlertBanner
          tone="info"
          title="Recovery link required"
          description="Open this page using the recovery link sent to your email so Supabase can verify your recovery session."
          className="mb-5"
        />
      ) : null}

      {submitError && (
        <AlertBanner
          tone="error"
          title="Password update failed"
          description={submitError}
          className="mb-5"
        />
      )}

      {updatedSuccess && (
        <AlertBanner
          tone="success"
          title="Password updated"
          description="Your password has been changed. Redirecting to your dashboard..."
          className="mb-5"
        />
      )}

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4" noValidate>
        <Input
          label="New Password"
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
          label="Confirm New Password"
          type="password"
          name="confirmPassword"
          autoComplete="new-password"
          placeholder="Re-enter new password"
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
          disabled={!isSupabaseConfigured || !user}
        >
          Update Password
        </Button>
      </form>

      <p className="mt-5 text-center text-sm text-slate-600">
        <Link to="/login" className="font-semibold text-[var(--bi-brand-primary)] hover:underline">
          Return to Sign In
        </Link>
      </p>
    </AuthLayout>
  );
}
