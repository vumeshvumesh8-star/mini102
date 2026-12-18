import { useId, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertTriangle, UploadCloud } from 'lucide-react';
import { AlertBanner, Button, Modal } from '@/components/ui';
import { useWorkspace } from '@/context/useWorkspace';
import { getFeatureTranslations } from '@/i18n/featureTranslations';
import type { DatasetInfo } from '@/types/bi';
import {
  autoDetectDatasetType,
  autoSuggestMapping,
  detectCsvCurrency,
  parseCsvFile,
  validateAndTransformDataset,
} from '@/validation/csvIngestion';
import { DATASET_TYPE_SPECS } from '@/validation/datasetSchemas';
import { sanitizePlainText, validateUploadFileSecurity } from '@/validation/inputSanitizer';

export interface QuickDataSheetUploadProps {
  variant?: 'button' | 'dropzone';
  buttonLabel?: string;
  dropzoneTitle?: string;
  dropzoneDescription?: string;
  minimal?: boolean;
}

interface PendingImport {
  dataset: DatasetInfo;
  conflictingId?: string;
  conflictingRows?: number;
  rejectedCount: number;
}

/**
 * Direct in-place data sheet uploader used on Dashboard, EmptyDatasetState, and AI Panel.
 * Validates, auto-detects schema type, and applies the uploaded sheet across every module
 * without navigating away to another page.
 */
export function QuickDataSheetUpload({
  variant = 'button',
  buttonLabel = 'Upload Data Sheet',
  dropzoneTitle = 'Drag and drop your data sheet here',
  dropzoneDescription = 'Upload one business data sheet to update Dashboard, Analytics, Performance, Forecasting, What-If, Reports & AI Assistant.',
  minimal = false,
}: QuickDataSheetUploadProps) {
  const inputId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const location = useLocation();
  const {
    userDatasets,
    businessProfile,
    workspacePreferences,
    addUserDataset,
    updateCurrencyConversion,
  } = useWorkspace();
  const qu = getFeatureTranslations(workspacePreferences.language).quickUpload;

  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState<{ pct: number; label: string } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingImport | null>(null);

  async function finalizeImport(dataset: DatasetInfo, replaceId?: string) {
    setIsProcessing(true);
    setProgress({ pct: 10, label: qu.applyingProgress });
    setPending(null);

    const res = await addUserDataset(dataset, replaceId, (pct, label) => {
      setProgress({ pct, label });
    });

    setIsProcessing(false);
    setProgress(null);

    if (!res.ok) {
      setErrorMsg(res.error ?? 'Failed to import data sheet.');
      return;
    }

    if (location.pathname !== '/dashboard') {
      navigate('/dashboard');
    }
  }

  async function handleFile(file: File) {
    setErrorMsg(null);
    const secCheck = validateUploadFileSecurity(file);
    if (!secCheck.valid) {
      setErrorMsg(
        secCheck.error ?? 'Please select a valid spreadsheet data sheet (.csv, max 10 MB).'
      );
      return;
    }

    setIsProcessing(true);
    setProgress({ pct: 15, label: qu.readingProgress });

    try {
      const preview = await parseCsvFile(file, 'sales_transactions');
      const detectedCurrency = detectCsvCurrency(preview.rawRows);
      if (detectedCurrency) {
        updateCurrencyConversion({ sourceCurrency: detectedCurrency });
      }
      const detectedType = autoDetectDatasetType(preview.headers, 'sales_transactions');
      const mapping = autoSuggestMapping(preview.headers, detectedType);

      const sameTypeRows = userDatasets
        .filter((d) => d.datasetType === detectedType)
        .flatMap((d) => d.importedRows);

      const validation = validateAndTransformDataset(
        preview.rawRows,
        mapping,
        detectedType,
        sameTypeRows
      );

      if (validation.importedRows.length === 0) {
        setIsProcessing(false);
        setProgress(null);
        setErrorMsg(
          `No valid rows could be auto-mapped for "${DATASET_TYPE_SPECS[detectedType].label}" (${validation.validationSummary.rejectedRows} rejected). Use Upload Data Sheet page to review column mapping.`
        );
        return;
      }

      const baseName =
        sanitizePlainText(
          secCheck.sanitizedFilename.replace(/\.csv$/i, '').replace(/[_-]+/g, ' '),
          80
        ) || DATASET_TYPE_SPECS[detectedType].label;

      const candidate: DatasetInfo = {
        id: `user-ds-${Date.now()}`,
        name: baseName,
        datasetType: detectedType,
        source: 'user',
        filename: sanitizePlainText(file.name, 120),
        uploadedAt: new Date().toISOString(),
        dateRangeStart: validation.dateRangeStart,
        dateRangeEnd: validation.dateRangeEnd,
        availableFields: validation.availableFields,
        mappedFieldKeys: validation.mappedFieldKeys,
        records: validation.records,
        importedRows: validation.importedRows,
        validationSummary: validation.validationSummary,
      };

      const conflict = userDatasets.find(
        (d) => d.name.trim().toLowerCase() === candidate.name.trim().toLowerCase()
      );

      if (conflict) {
        setIsProcessing(false);
        setProgress(null);
        setPending({
          dataset: candidate,
          conflictingId: conflict.id,
          conflictingRows: conflict.importedRows.length,
          rejectedCount: validation.validationSummary.rejectedRows,
        });
        return;
      }

      await finalizeImport(candidate);
    } catch (err) {
      setIsProcessing(false);
      setProgress(null);
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to parse the uploaded data sheet.'
      );
    }
  }

  function onInputChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) void handleFile(file);
    e.target.value = '';
  }

  function onDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void handleFile(file);
  }

  const confirmModal = (
    <Modal
      isOpen={Boolean(pending)}
      onClose={() => setPending(null)}
      title={qu.existsModalTitle}
      description={`${businessProfile.businessName} • ${pending?.dataset.name ?? ''}`}
      footer={
        <>
          <Button variant="outline" size="sm" onClick={() => setPending(null)}>
            {qu.cancelBtn}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              if (!pending) return;
              const renamed: DatasetInfo = {
                ...pending.dataset,
                name: `${pending.dataset.name} (${new Date().toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })})`,
              };
              void finalizeImport(renamed);
            }}
          >
            {qu.saveAsNewBtn}
          </Button>
          {pending?.conflictingId && (
            <Button
              variant="danger"
              size="sm"
              onClick={() => void finalizeImport(pending.dataset, pending.conflictingId)}
            >
              {qu.replaceExistingBtn} ({pending.conflictingRows ?? 0})
            </Button>
          )}
        </>
      }
    >
      <div className="space-y-2 text-xs text-slate-700">
        <p className="flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Ready to apply <strong>{pending?.dataset.importedRows.length ?? 0}</strong> valid rows (
            {pending?.rejectedCount ?? 0} rejected) across all workspace modules. Choose whether to
            save as a new sheet or replace the existing one.
          </span>
        </p>
      </div>
    </Modal>
  );

  if (variant === 'button') {
    return (
      <>
        <input
          ref={fileInputRef}
          id={inputId}
          type="file"
          accept=".csv,text/csv"
          onChange={onInputChange}
          className="sr-only"
          aria-label={buttonLabel}
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isProcessing}
          onClick={() => fileInputRef.current?.click()}
          leftIcon={<UploadCloud className="h-4 w-4" />}
        >
          {isProcessing ? qu.importingBtn : buttonLabel}
        </Button>
        {errorMsg && (
          <div className="basis-full pt-1">
            <AlertBanner
              tone="error"
              title={qu.uploadIssueTitle}
              description={errorMsg}
              action={
                <Link to="/data-upload">
                  <Button variant="outline" size="sm">
                    {qu.openMappingBtn}
                  </Button>
                </Link>
              }
            />
          </div>
        )}
        {confirmModal}
      </>
    );
  }

  return (
    <div className="w-full space-y-3">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={onDrop}
        className={[
          'mx-auto flex max-w-xl flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-6 text-center transition-colors',
          isDragging
            ? 'border-[var(--bi-brand-primary)] bg-blue-50/70'
            : 'border-slate-300 bg-slate-50/60 hover:border-slate-400',
        ].join(' ')}
      >
        {!minimal && (
          <>
            <p className="text-sm font-semibold text-slate-900">{dropzoneTitle}</p>
            <p className="mt-1 text-xs text-slate-600">{dropzoneDescription}</p>
          </>
        )}
        <div className={minimal ? 'flex flex-wrap items-center justify-center' : 'mt-4 flex flex-wrap items-center justify-center gap-2.5'}>
          <input
            ref={fileInputRef}
            id={inputId}
            type="file"
            accept=".csv,text/csv"
            onChange={onInputChange}
            className="sr-only"
            aria-label={buttonLabel}
          />
          <Button
            type="button"
            variant="primary"
            disabled={isProcessing}
            onClick={() => fileInputRef.current?.click()}
            leftIcon={<UploadCloud className="h-4 w-4" />}
          >
            {isProcessing ? qu.applyingBtn : buttonLabel}
          </Button>
          {!minimal && (
            <Link to="/data-upload">
              <Button type="button" variant="outline" size="sm">
                {qu.manageSheetsBtn}
              </Button>
            </Link>
          )}
        </div>
      </div>

      {isProcessing && progress && (
        <div className="mx-auto max-w-xl space-y-1.5 rounded-xl border border-blue-200 bg-blue-50 p-3 text-left">
          <div className="flex items-center justify-between text-xs font-semibold text-blue-900">
            <span>{progress.label}</span>
            <span>{progress.pct}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-blue-200">
            <div
              className="h-full rounded-full bg-[var(--bi-brand-primary)] transition-all duration-200"
              style={{ width: `${progress.pct}%` }}
            />
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="mx-auto max-w-xl text-left">
          <AlertBanner
            tone="error"
            title={qu.uploadIssueTitle}
            description={errorMsg}
            action={
              <Link to="/data-upload">
                <Button variant="outline" size="sm">
                  {qu.openMappingBtn}
                </Button>
              </Link>
            }
          />
        </div>
      )}

      {confirmModal}
    </div>
  );
}
