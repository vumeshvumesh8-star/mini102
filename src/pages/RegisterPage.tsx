import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Building2, Lock, Mail } from 'lucide-react';
import { z } from 'zod';
import { AuthLayout } from '@/components/layout';
import { AlertBanner, Button, Input } from '@/components/ui';
import { useAuth } from '@/context/useAuth';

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

export function RegisterPage() {
  const navigate = useNavigate();
  const { signUp, isSupabaseConfigured } = useAuth();

  const [businessName, setBusinessName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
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
      title="Create your business account"
      subtitle="Set up a private workspace protected by Supabase Auth and Row Level Security."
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
          description={submitError}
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
          label="Business Name"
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
          label="Work Email"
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
          label="Password"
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
          label="Confirm Password"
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
          Create Account
        </Button>
      </form>

      <p className="mt-5 text-center text-sm text-slate-600">
        Already registered?{' '}
        <Link to="/login" className="font-semibold text-[var(--bi-brand-primary)] hover:underline">
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
}
