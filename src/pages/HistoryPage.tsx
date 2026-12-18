import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ExternalLink, FileSpreadsheet, History, Trash2 } from 'lucide-react';
import { PageHeader } from '@/components/layout';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  ConfirmDialog,
} from '@/components/ui';
import { QuickDataSheetUpload } from '@/components/upload/QuickDataSheetUpload';
import { useWorkspace } from '@/context/useWorkspace';
import { getFeatureTranslations } from '@/i18n/featureTranslations';
import { getTranslations } from '@/i18n/translations';
import { formatDisplayDate } from '@/lib/formatters';
import { DATASET_TYPE_SPECS } from '@/validation/datasetSchemas';

export function HistoryPage() {
  const navigate = useNavigate();
  const {
    datasetHistory,
    userDatasets,
    workspacePreferences,
    restoreDatasetFromHistory,
    deleteDatasetHistoryEntry,
    clearDatasetHistory,
  } = useWorkspace();
  const t = getTranslations(workspacePreferences.language);
  const ht = getFeatureTranslations(workspacePreferences.language).history;
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const activeDatasetIds = new Set(userDatasets.map((d) => d.id));

  return (
    <div
      data-testid="history-no-scroll-shell"
      className="flex flex-col gap-3 lg:h-full lg:min-h-0 lg:overflow-hidden"
    >
      <div className="shrink-0">
        <PageHeader
          compact
          hidePopOut
          title={t.navItems['/history'] ?? 'History'}
          description=""
          badge={
            datasetHistory.length > 0 ? (
              <Badge tone="brand">
                {datasetHistory.length} {ht.savedSuffix}
              </Badge>
            ) : undefined
          }
          actions={
            <>
              <QuickDataSheetUpload variant="button" buttonLabel={ht.uploadAnotherBtn} />
              {datasetHistory.length > 0 && (
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                  onClick={() => setConfirmClearOpen(true)}
                >
                  {ht.clearHistoryBtn}
                </Button>
              )}
            </>
          }
        />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto pr-0.5">
        {datasetHistory.length === 0 ? (
          <Card padding="md" className="flex flex-col items-center justify-center py-12 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-500/10 text-[var(--bi-brand-primary)]">
              <History className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="text-base font-semibold text-slate-900">{ht.emptyTitle}</h2>
            <p className="mt-1 max-w-md text-xs text-slate-600">{ht.emptyDesc}</p>
            <div className="mt-4">
              <QuickDataSheetUpload variant="button" buttonLabel={ht.uploadAnotherBtn} />
            </div>
          </Card>
        ) : (
          <Card padding="sm">
            <CardHeader>
              <div>
                <CardTitle>{ht.cardTitle}</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {datasetHistory.map((entry) => {
                const isActive = activeDatasetIds.has(entry.datasetId);
                const typeLabel =
                  ht.datasetTypes[entry.datasetType] ??
                  DATASET_TYPE_SPECS[entry.datasetType]?.label ??
                  entry.datasetType;
                return (
                  <div
                    key={entry.historyId}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-500/10 text-[var(--bi-brand-primary)]">
                        <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate text-sm font-semibold text-slate-900">
                            {entry.name}
                          </p>
                          <Badge tone={isActive ? 'success' : 'neutral'}>
                            {isActive ? ht.statusActive : ht.statusSaved}
                          </Badge>
                          <Badge tone="brand">{typeLabel}</Badge>
                        </div>
                        <p className="mt-1 text-xs text-slate-600">
                          {ht.fileLabel} <span className="font-mono">{entry.filename}</span> •{' '}
                          {entry.rowCount} {ht.validRowsSuffix}
                          {entry.rejectedRows > 0
                            ? ` (${entry.rejectedRows} ${ht.rejectedSuffix})`
                            : ''}
                          {entry.dateRangeStart && entry.dateRangeEnd
                            ? ` • ${entry.dateRangeStart} → ${entry.dateRangeEnd}`
                            : ''}
                          {' • '}
                          {ht.uploadedLabel}{' '}
                          {formatDisplayDate(
                            entry.uploadedAt.slice(0, 10),
                            workspacePreferences.dateFormat
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        leftIcon={<ExternalLink className="h-3.5 w-3.5" />}
                        onClick={() => {
                          restoreDatasetFromHistory(entry.historyId);
                          navigate('/dashboard');
                        }}
                      >
                        {ht.openInDashboardBtn}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-label={`${ht.removeAriaPrefix} ${entry.name}`}
                        onClick={() => deleteDatasetHistoryEntry(entry.historyId)}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        )}
      </div>

      <ConfirmDialog
        isOpen={confirmClearOpen}
        onClose={() => setConfirmClearOpen(false)}
        onConfirm={() => {
          setConfirmClearOpen(false);
          clearDatasetHistory();
        }}
        title={ht.clearConfirmTitle}
        description={ht.clearConfirmDesc}
        confirmLabel={ht.clearHistoryBtn}
        cancelLabel={ht.cancelBtn}
        tone="danger"
      />
    </div>
  );
}
