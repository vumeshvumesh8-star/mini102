import { Database } from 'lucide-react';
import { Card, CardContent } from '@/components/ui';
import { QuickDataSheetUpload } from '@/components/upload/QuickDataSheetUpload';
import { useWorkspace } from '@/context/useWorkspace';
import { getTranslations } from '@/i18n/translations';

export interface EmptyDatasetStateProps {
  title?: string;
  description?: string;
}

/**
 * In-place Upload Data Sheet empty state shown across BI pages when no business
 * data sheet is uploaded yet. Applies the uploaded sheet to every module without redirecting.
 */
export function EmptyDatasetState({
  title,
  description,
}: EmptyDatasetStateProps) {
  const { workspacePreferences } = useWorkspace();
  const t = getTranslations(workspacePreferences.language);

  return (
    <Card className="border-dashed border-slate-300 bg-white">
      <CardContent className="flex flex-col items-center justify-center py-10 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-[var(--bi-brand-primary)]">
          <Database className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 className="mt-4 text-lg font-semibold text-slate-900">
          {title ?? t.emptyState.title}
        </h2>
        <p className="mt-2 mb-5 max-w-lg text-sm text-slate-600">
          {description ?? t.emptyState.description}
        </p>
        <QuickDataSheetUpload
          variant="dropzone"
          buttonLabel={t.emptyState.uploadCsv}
          dropzoneTitle={t.emptyState.uploadCsv}
          dropzoneDescription={description ?? t.emptyState.description}
        />
      </CardContent>
    </Card>
  );
}
