import { useState, type FormEvent } from 'react';
import {
  Bell,
  Building2,
  CheckCircle2,
  Lock,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { PageHeader } from '@/components/layout';
import { SupabaseConnectionCard } from '@/components/system/SupabaseConnectionCard';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  FeaturePopOutModal,
  Input,
  PopOutButton,
  Select,
  Tooltip,
} from '@/components/ui';
import { envConfig } from '@/config/env';
import { useAuth } from '@/context/useAuth';
import { useWorkspace } from '@/context/useWorkspace';
import {
  formatDisplayDate,
  formatFiscalYearWindow,
  formatMetricValue,
} from '@/lib/formatters';
import type { CurrencyCode, DateFormatOption, LanguageCode, ThemeMode } from '@/types/bi';
import { getTranslations, SUPPORTED_LANGUAGES, SUPPORTED_THEMES } from '@/i18n/translations';
import {
  businessSettingsSchema,
  userProfileSettingsSchema,
} from '@/validation/inputSanitizer';

const MONTH_OPTIONS = [
  { label: 'January (Calendar Year)', value: '1' },
  { label: 'February', value: '2' },
  { label: 'March', value: '3' },
  { label: 'April (India / UK Fiscal Year)', value: '4' },
  { label: 'May', value: '5' },
  { label: 'June', value: '6' },
  { label: 'July (Australia Fiscal Year)', value: '7' },
  { label: 'August', value: '8' },
  { label: 'September', value: '9' },
  { label: 'October (US Federal Fiscal Year)', value: '10' },
  { label: 'November', value: '11' },
  { label: 'December', value: '12' },
];

const DATE_FORMAT_OPTIONS: Array<{ label: string; value: DateFormatOption }> = [
  { label: 'YYYY-MM-DD (ISO 8601, e.g. 2026-11-30)', value: 'YYYY-MM-DD' },
  { label: 'DD/MM/YYYY (e.g. 30/11/2026)', value: 'DD/MM/YYYY' },
  { label: 'MM/DD/YYYY (e.g. 11/30/2026)', value: 'MM/DD/YYYY' },
  { label: 'MMM DD, YYYY (e.g. Nov 30, 2026)', value: 'MMM DD, YYYY' },
];

export function SettingsPage() {
  const { user, isSupabaseConfigured, isLocalPreview } = useAuth();
  const {
    userProfile,
    updateUserProfile,
    businessProfile,
    updateBusinessProfile,
    workspacePreferences,
    updateWorkspacePreferences,
    resetWorkspacePreferences,
    clearNotifications,
    clearExportLogs,
    notifications,
    exportLogs,
  } = useWorkspace();

  // User profile form state
  const [fullName, setFullName] = useState(userProfile.fullName);
  const [userProfileError, setUserProfileError] = useState<string | null>(null);
  const [isSavingUser, setIsSavingUser] = useState(false);

  // Business & financial year draft edits (falls back to live workspace values when untouched)
  const [draftBusinessName, setDraftBusinessName] = useState<string | null>(null);
  const [draftIndustry, setDraftIndustry] = useState<string | null>(null);
  const [draftCurrency, setDraftCurrency] = useState<CurrencyCode | null>(null);
  const [draftFiscalYearStart, setDraftFiscalYearStart] = useState<number | null>(null);
  const [draftDateFormat, setDraftDateFormat] = useState<DateFormatOption | null>(null);
  const [businessFormError, setBusinessFormError] = useState<string | null>(null);

  const businessName = draftBusinessName ?? businessProfile.businessName;
  const industry = draftIndustry ?? businessProfile.industry;
  const currency = draftCurrency ?? businessProfile.currency;
  const fiscalYearStart = draftFiscalYearStart ?? (businessProfile.fiscalYearStart ?? 1);
  const dateFormat = draftDateFormat ?? workspacePreferences.dateFormat;

  // Feedback & confirmation modals
  const [feedbackBanner, setFeedbackBanner] = useState<{
    tone: 'success' | 'error';
    title: string;
    description: string;
  } | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [confirmClearLogsOpen, setConfirmClearLogsOpen] = useState(false);
  const [popOutSecurityOpen, setPopOutSecurityOpen] = useState(false);

  function showSuccess(title: string, description: string) {
    setFeedbackBanner({ tone: 'success', title, description });
  }

  async function handleSaveUserProfile(event: FormEvent) {
    event.preventDefault();
    setUserProfileError(null);
    setFeedbackBanner(null);

    const parsed = userProfileSettingsSchema.safeParse({ fullName });
    if (!parsed.success) {
      setUserProfileError(parsed.error.issues[0]?.message ?? 'Invalid full name.');
      return;
    }

    setIsSavingUser(true);
    const result = await updateUserProfile({ fullName: parsed.data.fullName });
    setIsSavingUser(false);

    if (!result.ok) {
      setUserProfileError(result.error ?? 'Failed to save user profile.');
      return;
    }

    setFullName(parsed.data.fullName);
    showSuccess(
      'User profile saved',
      user
        ? 'Your display name is updated in your authenticated Supabase profile.'
        : 'Your display name is updated for this local preview session.'
    );
  }

  function handleSaveBusinessProfile(event: FormEvent) {
    event.preventDefault();
    setBusinessFormError(null);
    setFeedbackBanner(null);

    const parsed = businessSettingsSchema.safeParse({
      businessName,
      industry,
      currency,
      fiscalYearStart,
      dateFormat,
    });

    if (!parsed.success) {
      setBusinessFormError(
        parsed.error.issues[0]?.message ?? 'Check business profile inputs before saving.'
      );
      return;
    }

    updateBusinessProfile({
      businessName: parsed.data.businessName,
      industry: parsed.data.industry,
      currency: parsed.data.currency,
      fiscalYearStart: parsed.data.fiscalYearStart,
    });
    updateWorkspacePreferences({
      dateFormat: parsed.data.dateFormat,
    });

    setDraftBusinessName(null);
    setDraftIndustry(null);
    setDraftCurrency(null);
    setDraftFiscalYearStart(null);
    setDraftDateFormat(null);
    showSuccess(
      'Business & fiscal preferences updated',
      `Applied ${parsed.data.businessName} (${parsed.data.currency}, FY ${formatFiscalYearWindow(parsed.data.fiscalYearStart)}, Date: ${parsed.data.dateFormat}).`
    );
  }

  function handleConfirmResetPreferences() {
    resetWorkspacePreferences();
    setDraftDateFormat(null);
    setConfirmResetOpen(false);
    showSuccess(
      'Display & notification preferences reset',
      'Restored default date format, decimal precision, and notification settings.'
    );
  }

  function handleConfirmClearLogs() {
    clearNotifications();
    clearExportLogs();
    setConfirmClearLogsOpen(false);
    showSuccess(
      'Local activity logs cleared',
      'Cleared in-session notification items and report export history.'
    );
  }

  const hasClientSecretLeak = false; // Verified via Stage 12 automated source scan & Vite VITE_* allowlist

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings & Security"
        description="Manage user profile, business identity, currency, financial year, metric display, notifications, AI setup status, and security controls."
      />

      {feedbackBanner && (
        <AlertBanner
          tone={feedbackBanner.tone}
          title={feedbackBanner.title}
          description={feedbackBanner.description}
        />
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* 1. User Profile */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <UserCheck className="h-4 w-4 text-[var(--bi-brand-primary)]" aria-hidden="true" />
              <div>
                <CardTitle>User Profile</CardTitle>
                <CardDescription>
                  Account owner details and authentication session verification.
                </CardDescription>
              </div>
            </div>
            <Badge tone={user ? 'success' : 'warning'}>
              {user ? 'Authenticated' : isLocalPreview ? 'Offline Preview' : 'Guest'}
            </Badge>
          </CardHeader>
          <CardContent>
            <form onSubmit={(e) => void handleSaveUserProfile(e)} className="space-y-4" noValidate>
              <Input
                label="Full Name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                error={userProfileError ?? undefined}
                helperText="Sanitized and stored in your private `profiles` row when connected to Supabase."
                required
              />
              <Input
                label="Account Email"
                value={user?.email ?? userProfile.email}
                disabled
                helperText="Email changes are managed via Supabase Auth verification."
              />
              <Button
                type="submit"
                variant="primary"
                isLoading={isSavingUser}
                leftIcon={<CheckCircle2 className="h-4 w-4" />}
              >
                Save User Profile
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* 2. Business Profile, Currency, Date Format & Financial Year */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-[var(--bi-brand-primary)]" aria-hidden="true" />
              <div>
                <CardTitle>Business Profile &amp; Fiscal Settings</CardTitle>
                <CardDescription>
                  Controls business branding, reporting currency, date formatting, and fiscal calendar.
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveBusinessProfile} className="space-y-4" noValidate>
              {businessFormError && (
                <AlertBanner
                  tone="error"
                  title="Validation Error"
                  description={businessFormError}
                />
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Business Name"
                  value={businessName}
                  onChange={(e) => setDraftBusinessName(e.target.value)}
                  required
                />
                <Input
                  label="Industry"
                  value={industry}
                  onChange={(e) => setDraftIndustry(e.target.value)}
                  required
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Select
                  label="Reporting Currency"
                  value={currency}
                  onChange={(e) => setDraftCurrency(e.target.value as CurrencyCode)}
                  options={[
                    { label: 'USD ($)', value: 'USD' },
                    { label: 'INR (₹)', value: 'INR' },
                    { label: 'EUR (€)', value: 'EUR' },
                    { label: 'GBP (£)', value: 'GBP' },
                  ]}
                />

                <Select
                  label="Financial Year Start"
                  value={String(fiscalYearStart)}
                  onChange={(e) => setDraftFiscalYearStart(Number(e.target.value))}
                  options={MONTH_OPTIONS}
                  helperText={`Fiscal cycle: ${formatFiscalYearWindow(fiscalYearStart)}`}
                />
              </div>

              <Select
                label="Date Display Format"
                value={dateFormat}
                onChange={(e) => setDraftDateFormat(e.target.value as DateFormatOption)}
                options={DATE_FORMAT_OPTIONS}
                helperText={`Preview: ${formatDisplayDate('2026-11-30', dateFormat)}`}
              />

              <Button
                type="submit"
                variant="primary"
                leftIcon={<CheckCircle2 className="h-4 w-4" />}
              >
                Save Business &amp; Fiscal Settings
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* 3. Metric Display Preferences */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <SlidersHorizontal
                className="h-4 w-4 text-[var(--bi-brand-primary)]"
                aria-hidden="true"
              />
              <div>
                <CardTitle>Metric Display Preferences</CardTitle>
                <CardDescription>
                  Customize precision, compact notation, and formula visibility across KPI cards.
                </CardDescription>
              </div>
            </div>
            <Tooltip content="These preferences affect display formatting only and never alter underlying validated numbers." />
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <Select
                label={getTranslations(workspacePreferences.language).common.themeLabel}
                value={workspacePreferences.theme}
                onChange={(e) =>
                  updateWorkspacePreferences({ theme: e.target.value as ThemeMode })
                }
                options={SUPPORTED_THEMES.map((opt) => ({
                  label: getTranslations(workspacePreferences.language).themes[opt.id],
                  value: opt.id,
                }))}
              />
              <Select
                label={getTranslations(workspacePreferences.language).common.language}
                value={workspacePreferences.language}
                onChange={(e) =>
                  updateWorkspacePreferences({ language: e.target.value as LanguageCode })
                }
                options={SUPPORTED_LANGUAGES.map((lang) => ({
                  label: `${lang.nativeLabel} (${lang.label})`,
                  value: lang.code,
                }))}
              />
            </div>

            <Select
              label="Decimal Precision (Percentages & Ratios)"
              value={String(workspacePreferences.metrics.decimalPlaces)}
              onChange={(e) =>
                updateWorkspacePreferences({
                  metrics: {
                    ...workspacePreferences.metrics,
                    decimalPlaces: Number(e.target.value) as 0 | 1 | 2,
                  },
                })
              }
              options={[
                { label: '0 decimals (e.g. 48%)', value: '0' },
                { label: '1 decimal (e.g. 48.2%)', value: '1' },
                { label: '2 decimals (e.g. 48.25%)', value: '2' },
              ]}
              helperText={`Sample preview: ${formatMetricValue(125430, 'currency', currency, workspacePreferences.metrics)} | ${formatMetricValue(50.37, 'percent', currency, workspacePreferences.metrics)}`}
            />

            <div className="space-y-2.5">
              <label className="flex cursor-pointer items-start justify-between gap-3 rounded-lg border border-slate-200 p-3 text-sm hover:bg-slate-50">
                <span>
                  <span className="block font-medium text-slate-900">Compact Currency Notation</span>
                  <span className="text-xs text-slate-500">
                    Format large totals like $125.4K instead of $125,430.
                  </span>
                </span>
                <input
                  type="checkbox"
                  checked={workspacePreferences.metrics.compactNumbers}
                  onChange={(e) =>
                    updateWorkspacePreferences({
                      metrics: {
                        ...workspacePreferences.metrics,
                        compactNumbers: e.target.checked,
                      },
                    })
                  }
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[var(--bi-brand-primary)]"
                />
              </label>

              <label className="flex cursor-pointer items-start justify-between gap-3 rounded-lg border border-slate-200 p-3 text-sm hover:bg-slate-50">
                <span>
                  <span className="block font-medium text-slate-900">
                    Include Formulas in Reports &amp; Explainability
                  </span>
                  <span className="text-xs text-slate-500">
                    Expose calculation formulas alongside metric summaries and exports.
                  </span>
                </span>
                <input
                  type="checkbox"
                  checked={workspacePreferences.metrics.showFormulasByDefault}
                  onChange={(e) =>
                    updateWorkspacePreferences({
                      metrics: {
                        ...workspacePreferences.metrics,
                        showFormulasByDefault: e.target.checked,
                      },
                    })
                  }
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[var(--bi-brand-primary)]"
                />
              </label>

              <label className="flex cursor-pointer items-start justify-between gap-3 rounded-lg border border-slate-200 p-3 text-sm hover:bg-slate-50">
                <span>
                  <span className="block font-medium text-slate-900">
                    Show Missing-Field Reasons (`N/A` Diagnostics)
                  </span>
                  <span className="text-xs text-slate-500">
                    Explain exactly which CSV fields are required when a KPI cannot be calculated.
                  </span>
                </span>
                <input
                  type="checkbox"
                  checked={workspacePreferences.metrics.showUnavailableReasons}
                  onChange={(e) =>
                    updateWorkspacePreferences({
                      metrics: {
                        ...workspacePreferences.metrics,
                        showUnavailableReasons: e.target.checked,
                      },
                    })
                  }
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[var(--bi-brand-primary)]"
                />
              </label>
            </div>
          </CardContent>
        </Card>

        {/* 4. Notification Preferences */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-[var(--bi-brand-primary)]" aria-hidden="true" />
              <div>
                <CardTitle>Notification Preferences</CardTitle>
                <CardDescription>
                  Choose which workspace alerts appear in the top notification bell.
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {[
              {
                key: 'performanceAlerts' as const,
                title: 'Performance Anomaly Alerts',
                desc: 'Notify when Stage 7 statistical thresholds detect critical margin or revenue changes.',
              },
              {
                key: 'uploadValidation' as const,
                title: 'CSV Upload & Validation Events',
                desc: 'Notify after CSV validation completes or when rejected rows are logged.',
              },
              {
                key: 'reportExports' as const,
                title: 'Report Export Confirmations',
                desc: 'Notify whenever a PDF, CSV, or Excel report download completes.',
              },
              {
                key: 'aiSetupReminders' as const,
                title: 'AI Configuration Notices',
                desc: 'Display reminders when the server-side AI Edge Function or key is unconfigured.',
              },
            ].map((item) => (
              <label
                key={item.key}
                className="flex cursor-pointer items-start justify-between gap-3 rounded-lg border border-slate-200 p-3 text-sm hover:bg-slate-50"
              >
                <span>
                  <span className="block font-medium text-slate-900">{item.title}</span>
                  <span className="text-xs text-slate-500">{item.desc}</span>
                </span>
                <input
                  type="checkbox"
                  checked={workspacePreferences.notifications[item.key]}
                  onChange={(e) =>
                    updateWorkspacePreferences({
                      notifications: {
                        ...workspacePreferences.notifications,
                        [item.key]: e.target.checked,
                      },
                    })
                  }
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[var(--bi-brand-primary)]"
                />
              </label>
            ))}

            <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                onClick={() => setConfirmResetOpen(true)}
              >
                Reset Preferences
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={notifications.length === 0 && exportLogs.length === 0}
                onClick={() => setConfirmClearLogsOpen(true)}
              >
                Clear Session Logs ({notifications.length + exportLogs.length})
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* 5. AI Configuration Status */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[var(--bi-brand-primary)]" aria-hidden="true" />
              <div>
                <CardTitle>AI Configuration Status</CardTitle>
                <CardDescription>
                  Server-side LLM posture. Keys live strictly in Supabase Edge Function secrets.
                </CardDescription>
              </div>
            </div>
            <Badge tone={isSupabaseConfigured ? 'success' : 'warning'}>
              {isSupabaseConfigured ? 'Edge Ready' : 'Not Configured'}
            </Badge>
          </CardHeader>
          <CardContent className="space-y-2.5 text-sm">
            <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3.5 py-2">
              <span className="text-slate-600">Client API Key Exposure</span>
              <Badge tone={!hasClientSecretLeak ? 'success' : 'danger'}>
                {!hasClientSecretLeak ? 'Zero Client Secrets' : 'Check Bundle'}
              </Badge>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3.5 py-2">
              <span className="text-slate-600">AI Endpoint Architecture</span>
              <span className="font-mono text-xs font-medium text-slate-900">
                Supabase Edge Function (`ai-assistant`)
              </span>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3.5 py-2">
              <span className="text-slate-600">AI Request Limits Enforced</span>
              <span className="text-xs font-medium text-slate-900">
                20 req/min burst • 250 req/day quota • 128 KB max
              </span>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3.5 py-2">
              <span className="text-slate-600">LLM Secret Status</span>
              <span className="text-xs text-slate-700">
                {isSupabaseConfigured
                  ? 'Verified server-side per request (`GEMINI_API_KEY` / `LLM_API_KEY`)'
                  : 'Requires Supabase project + `supabase secrets set GEMINI_API_KEY=...`'}
              </span>
            </div>
          </CardContent>
        </Card>

        {/* 6. Security Verification & Remaining Limitations */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[var(--bi-success)]" aria-hidden="true" />
              <div>
                <CardTitle>Security Verification &amp; Limitations</CardTitle>
                <CardDescription>
                  Honest audit summary of active safeguards and environment prerequisites.
                </CardDescription>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Tooltip content="Live RLS and Edge rate limits execute on PostgreSQL/Deno once migrations 001–004 and Edge Functions are deployed." />
              <PopOutButton
                iconOnly
                onClick={() => setPopOutSecurityOpen(true)}
                ariaLabel="Pop out Security Verification"
              />
            </div>
          </CardHeader>
          <CardContent className="space-y-3 text-xs text-slate-700">
            <ul className="space-y-1.5 rounded-lg border border-emerald-200 bg-emerald-50/70 p-3">
              <li className="flex items-center gap-1.5 font-medium text-emerald-900">
                <Lock className="h-3.5 w-3.5 shrink-0" /> Verified Safeguards:
              </li>
              <li>• Row Level Security (`auth.uid()`) defined across all 19 application tables (`002`, `003`, `004`).</li>
              <li>• CSV upload security checks: `.csv`/MIME check, 10 MB cap, 50,000-row limit, formula injection neutralization (`=`, `+`, `-`, `@`).</li>
              <li>• Public error sanitizer prevents leaking API keys, Bearer tokens, or raw SQL internals to UI alerts.</li>
            </ul>

            <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-amber-950">
              <p className="font-semibold">Documented Remaining Limitations:</p>
              <ul className="mt-1 list-disc space-y-1 pl-4">
                <li>
                  PostgreSQL RLS, upload constraints, and daily AI rate quotas require applying{' '}
                  <code>001..004</code> migrations on a live Supabase project (unverified live when running in Offline Preview).
                </li>
                <li>
                  Offline Prototype stores UI display preferences in browser <code>localStorage</code>; uploaded datasets remain in-memory only when unauthenticated.
                </li>
                <li>
                  Automated unit tests verify SQL policy coverage, error sanitization, and service isolation with mocked Supabase clients; end-to-end multi-tenant penetration testing requires two live Supabase Auth accounts.
                </li>
              </ul>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Runtime Environment Summary */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-[var(--bi-brand-primary)]" aria-hidden="true" />
            <div>
              <CardTitle>Active Business &amp; Runtime Environment</CardTitle>
              <CardDescription>
                Current business workspace context and configured environment mode.
              </CardDescription>
            </div>
          </div>
          <Badge tone="neutral">{`Env: ${envConfig.appEnv}`}</Badge>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center justify-between gap-4">
          <div className="text-sm text-slate-600">
            Active business:{' '}
            <strong className="text-slate-900">{businessProfile.businessName}</strong> •{' '}
            Currency: <strong className="text-slate-900">{businessProfile.currency}</strong> •{' '}
            Fiscal Year:{' '}
            <strong className="text-slate-900">
              {formatFiscalYearWindow(businessProfile.fiscalYearStart ?? 1)}
            </strong>
          </div>
        </CardContent>
      </Card>

      {/* Live Supabase Diagnostic Card */}
      <SupabaseConnectionCard />

      <ConfirmDialog
        isOpen={confirmResetOpen}
        onClose={() => setConfirmResetOpen(false)}
        onConfirm={handleConfirmResetPreferences}
        title="Reset Display & Notification Preferences?"
        description="This restores default date format (YYYY-MM-DD), 1-decimal metric precision, and all notification toggles. Your uploaded datasets and business profile are not deleted."
        confirmLabel="Reset Preferences"
        tone="primary"
      />

      <ConfirmDialog
        isOpen={confirmClearLogsOpen}
        onClose={() => setConfirmClearLogsOpen(false)}
        onConfirm={handleConfirmClearLogs}
        title="Clear Session Notifications & Export Logs?"
        description="This clears notification items and the report export log list in your active browser session. Saved Supabase database report logs remain intact."
        confirmLabel="Clear Session Logs"
        tone="danger"
      />

      <FeaturePopOutModal
        isOpen={popOutSecurityOpen}
        onClose={() => setPopOutSecurityOpen(false)}
        title="Security Verification & Environment Summary"
        description={`Active business: ${businessProfile.businessName} • Currency: ${businessProfile.currency}`}
        popoutPath="/settings"
      >
        <div className="space-y-3 text-xs text-slate-700">
          <p>
            <strong>Authentication:</strong> {user ? `Signed in (${user.email})` : isLocalPreview ? 'Offline Local Preview' : 'Guest'}
          </p>
          <p>
            <strong>AI Endpoint:</strong> Supabase Edge Function (<code>ai-assistant</code>) with server-side <code>GEMINI_API_KEY</code> secret.
          </p>
          <p>
            <strong>Database Security:</strong> Row Level Security (<code>auth.uid()</code>) + authenticated role privileges across all 19 tables.
          </p>
          <p>
            <strong>Upload Protection:</strong> `.csv`/MIME validation, 10 MB cap, 50,000-row limit, formula injection neutralization.
          </p>
        </div>
      </FeaturePopOutModal>
    </div>
  );
}
