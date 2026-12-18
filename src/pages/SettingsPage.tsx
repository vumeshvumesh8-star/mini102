import { useState, type FormEvent } from 'react';
import {
  Building2,
  CheckCircle2,
  UserCheck,
} from 'lucide-react';
import { PageHeader } from '@/components/layout';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Select,
} from '@/components/ui';
import { useAuth } from '@/context/useAuth';
import { useWorkspace } from '@/context/useWorkspace';
import { formatDisplayDate, formatFiscalYearWindow } from '@/lib/formatters';
import type { CurrencyCode, DateFormatOption } from '@/types/bi';
import { getFeatureTranslations } from '@/i18n/featureTranslations';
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
  const { user, isLocalPreview } = useAuth();
  const {
    userProfile,
    updateUserProfile,
    businessProfile,
    updateBusinessProfile,
    activeDataset,
    activeAnalysisDatasets,
    workspacePreferences,
    updateWorkspacePreferences,
  } = useWorkspace();
  const ft = getFeatureTranslations(workspacePreferences.language).settings;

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

  const [feedbackBanner, setFeedbackBanner] = useState<{
    tone: 'success' | 'error';
    title: string;
    description: string;
  } | null>(null);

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

  const activeDatasetSummary =
    activeDataset?.name ??
    (activeAnalysisDatasets.length > 0
      ? `${activeAnalysisDatasets.length} Data Sheet${activeAnalysisDatasets.length === 1 ? '' : 's'} Synced`
      : null);

  return (
    <div
      data-testid="settings-no-scroll-shell"
      className="flex flex-col gap-2.5 lg:h-full lg:min-h-0 lg:overflow-hidden"
    >
      <div className="shrink-0">
        <PageHeader
          compact
          title={ft.title}
          description=""
          hidePopOut
        />
      </div>

      {feedbackBanner && (
        <AlertBanner
          tone={feedbackBanner.tone}
          title={feedbackBanner.title}
          description={feedbackBanner.description}
        />
      )}

      <div className="grid min-h-0 flex-1 gap-4 overflow-y-auto lg:grid-cols-2">
          {/* 1. User Profile */}
          <Card padding="sm" className="overflow-y-auto">
            <CardHeader>
              <div className="flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-[var(--bi-brand-primary)]" aria-hidden="true" />
                <div>
                  <CardTitle>{ft.userProfileTitle}</CardTitle>
                  <CardDescription>{ft.userProfileDesc}</CardDescription>
                </div>
              </div>
              <Badge tone={user ? 'success' : 'warning'}>
                {user ? 'Authenticated' : isLocalPreview ? 'Offline Preview' : 'Guest'}
              </Badge>
            </CardHeader>
            <CardContent>
              <form onSubmit={(e) => void handleSaveUserProfile(e)} className="space-y-4" noValidate>
                <Input
                  label={ft.fullNameLabel}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  error={userProfileError ?? undefined}
                  helperText="Sanitized and stored in your private `profiles` row when connected to Supabase."
                  required
                />
                <Input
                  label={ft.accountEmailLabel}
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
                  {ft.saveUserProfileBtn}
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* 2. Business Profile, Currency, Date Format & Financial Year */}
          <Card padding="sm" className="overflow-y-auto">
            <CardHeader>
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-[var(--bi-brand-primary)]" aria-hidden="true" />
                <div>
                  <CardTitle>{ft.businessProfileTitle}</CardTitle>
                  <CardDescription>{ft.businessProfileDesc}</CardDescription>
                </div>
              </div>
              {activeDatasetSummary && (
                <Badge tone="success">{activeDatasetSummary}</Badge>
              )}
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
                    label={ft.businessNameLabel}
                    value={businessName}
                    onChange={(e) => setDraftBusinessName(e.target.value)}
                    required
                  />
                  <Input
                    label={ft.industryLabel}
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
                  {ft.saveBusinessBtn}
                </Button>
              </form>
            </CardContent>
          </Card>
      </div>
    </div>
  );
}
