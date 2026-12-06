import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Mail } from 'lucide-react';
import { z } from 'zod';
import { AuthLayout } from '@/components/layout';
import { AlertBanner, Button, Input } from '@/components/ui';
import { useAuth } from '@/context/useAuth';

const forgotSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
});

export function ForgotPasswordPage() {
  const { requestPasswordReset, isSupabaseConfigured } = useAuth();
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | undefined>();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [sentSuccess, setSentSuccess] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setEmailError(undefined);
    setSubmitError(null);
    setSentSuccess(false);

    const parsed = forgotSchema.safeParse({ email });
    if (!parsed.success) {
      setEmailError(parsed.error.issues[0]?.message);
      return;
    }

    setIsSubmitting(true);
    const result = await requestPasswordReset(parsed.data.email);
    setIsSubmitting(false);

    if (result.error) {
      setSubmitError(result.error);
      return;
    }
    setSentSuccess(true);
  }

  return (
    <AuthLayout
      title="Reset your password"
      subtitle="Enter your account email and Supabase Auth will send a password recovery link."
    >
      {!isSupabaseConfigured && (
        <AlertBanner
          tone="warning"
          title="Supabase Auth not configured"
          description="Configure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env to send password recovery emails."
          className="mb-5"
        />
      )}

      {submitError && (
        <AlertBanner
          tone="error"
          title="Request failed"
          description={submitError}
          className="mb-5"
        />
      )}

      {sentSuccess && (
        <AlertBanner
          tone="success"
          title="Recovery email sent"
          description="Check your inbox and follow the reset link to set a new password."
          className="mb-5"
        />
      )}

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4" noValidate>
        <Input
          label="Account Email"
          type="email"
          name="email"
          autoComplete="email"
          placeholder="owner@smallbiz.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={emailError}
          leftIcon={<Mail className="h-4 w-4" />}
          required
        />

        <Button
          type="submit"
          variant="primary"
          fullWidth
          isLoading={isSubmitting}
          disabled={!isSupabaseConfigured}
        >
          Send Password Reset Link
        </Button>
      </form>

      <p className="mt-5 text-center text-sm text-slate-600">
        Remembered your password?{' '}
        <Link to="/login" className="font-semibold text-[var(--bi-brand-primary)] hover:underline">
          Back to Sign In
        </Link>
      </p>
    </AuthLayout>
  );
}
