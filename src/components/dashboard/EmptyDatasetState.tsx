import { Card, CardContent } from '@/components/ui';
import { QuickDataSheetUpload } from '@/components/upload/QuickDataSheetUpload';
import { useWorkspace } from '@/context/useWorkspace';
import { getTranslations } from '@/i18n/translations';

export interface EmptyDatasetStateProps {
  title?: string;
  description?: string;
}

/**
 * Focused Upload Data Sheet card shown when no business data sheet is uploaded yet.
 * Applies the uploaded sheet across every module and opens the Dashboard automatically.
 */
export function EmptyDatasetState({
  title,
  description,
}: EmptyDatasetStateProps) {
  const { workspacePreferences } = useWorkspace();
  const t = getTranslations(workspacePreferences.language);

  return (
    <Card className="border-dashed border-slate-300 bg-white">
      <CardContent className="flex flex-col items-center justify-center py-12 text-center">
        {title && (
          <h2 className="mb-2 text-lg font-semibold text-slate-900">{title}</h2>
        )}
        {description && (
          <p className="mb-5 max-w-lg text-sm text-slate-600">{description}</p>
        )}
        <QuickDataSheetUpload
          variant="dropzone"
          minimal
          buttonLabel={t.emptyState.uploadCsv}
        />
      </CardContent>
    </Card>
  );
}
