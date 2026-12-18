import { useMemo, useState, type ChangeEvent, type DragEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Download,
  Eye,
  FileSpreadsheet,
  Pencil,
  RefreshCw,
  Search,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { PageHeader } from '@/components/layout';
import { DatasetRecordsExplorer } from '@/components/upload/DatasetRecordsExplorer';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DataTable,
  FeaturePopOutModal,
  FrameTabs,
  Input,
  Modal,
  PopOutButton,
  Select,
  type TableColumn,
} from '@/components/ui';
import { useWorkspace } from '@/context/useWorkspace';
import { getFeatureTranslations } from '@/i18n/featureTranslations';
import type { DatasetCategory, DatasetInfo, ValidationIssue } from '@/types/bi';
import {
  sanitizePlainText,
  validateUploadFileSecurity,
} from '@/validation/inputSanitizer';
import {
  autoDetectDatasetType,
  autoSuggestMapping,
  detectCsvCurrency,
  downloadErrorReportCsv,
  parseCsvFile,
  validateAndTransformDataset,
  type ColumnMapping,
  type CsvValidationOutput,
  type ParsedCsvPreview,
} from '@/validation/csvIngestion';
import {
  DATASET_CATEGORY_OPTIONS,
  DATASET_TYPE_SPECS,
} from '@/validation/datasetSchemas';

export function DataUploadPage() {
  const {
    businessProfile,
    activeBusinessId,
    userDatasets,
    activeDataset,
    selectDataset,
    addUserDataset,
    renameUserDataset,
    deleteUserDataset,
    updateCurrencyConversion,
    workspacePreferences,
  } = useWorkspace();
  const navigate = useNavigate();
  const ft = getFeatureTranslations(workspacePreferences.language).dataUpload;

  // Upload workflow state
  const [datasetType, setDatasetType] = useState<DatasetCategory>('sales_transactions');
  const [datasetName, setDatasetName] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [csvPreview, setCsvPreview] = useState<ParsedCsvPreview | null>(null);
  const [mapping, setMapping] = useState<ColumnMapping>({});
  const [validationResult, setValidationResult] = useState<CsvValidationOutput | null>(null);
  const [issueSeverityFilter, setIssueSeverityFilter] = useState<'all' | 'error' | 'warning'>('all');
  const [parseError, setParseError] = useState<string | null>(null);
  const [autoImportOnSelect, setAutoImportOnSelect] = useState(true);

  // Progress & import confirmation state
  const [confirmImportOpen, setConfirmImportOpen] = useState(false);
  const [reimportTargetId, setReimportTargetId] = useState<string | undefined>(undefined);
  const [isImporting, setIsImporting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ pct: number; label: string } | null>(null);
  const [importOutcome, setImportOutcome] = useState<{
    datasetName: string;
    importedCount: number;
    rejectedCount: number;
    duplicateCount: number;
    error?: string;
  } | null>(null);

  // Dataset management state
  const [datasetSearch, setDatasetSearch] = useState('');
  const [datasetTypeFilter, setDatasetTypeFilter] = useState<'all' | DatasetCategory>('all');
  const [inspectedDatasetId, setInspectedDatasetId] = useState<string | null>(null);
  const [renameTarget, setRenameTarget] = useState<DatasetInfo | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [renameError, setRenameError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DatasetInfo | null>(null);
  const [popOutDirectory, setPopOutDirectory] = useState(false);
  const [activeTab, setActiveTab] = useState<'upload' | 'directory'>(() =>
    userDatasets.length > 0 ? 'directory' : 'upload'
  );

  const activeTypeSpec = DATASET_TYPE_SPECS[datasetType];

  const existingSameTypeRows = useMemo(() => {
    return userDatasets
      .filter((d) => d.datasetType === datasetType && d.id !== reimportTargetId)
      .flatMap((d) => d.importedRows);
  }, [userDatasets, datasetType, reimportTargetId]);

  const conflictingExistingDataset = useMemo(() => {
    const trimmed = datasetName.trim().toLowerCase();
    if (!trimmed) return null;
    return (
      userDatasets.find(
        (d) => d.name.trim().toLowerCase() === trimmed && d.id !== reimportTargetId
      ) ?? null
    );
  }, [userDatasets, datasetName, reimportTargetId]);

  const filteredIssues = useMemo<ValidationIssue[]>(() => {
    if (!validationResult) return [];
    return validationResult.validationSummary.issues.filter((i) =>
      issueSeverityFilter === 'all' ? true : i.severity === issueSeverityFilter
    );
  }, [validationResult, issueSeverityFilter]);

  const filteredDatasets = useMemo(() => {
    const q = datasetSearch.trim().toLowerCase();
    return userDatasets.filter((d) => {
      if (datasetTypeFilter !== 'all' && d.datasetType !== datasetTypeFilter) return false;
      if (
        q &&
        !d.name.toLowerCase().includes(q) &&
        !d.filename.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [userDatasets, datasetSearch, datasetTypeFilter]);

  const inspectedDataset = useMemo(
    () => userDatasets.find((d) => d.id === inspectedDatasetId) ?? null,
    [userDatasets, inspectedDatasetId]
  );

  async function processFile(file: File) {
    const fileSec = validateUploadFileSecurity(file);
    if (!fileSec.valid) {
      setParseError(fileSec.error ?? 'Please upload a valid business data sheet.');
      return;
    }

    setParseError(null);
    setValidationResult(null);
    setImportOutcome(null);
    setSelectedFile(file);

    try {
      const preview = await parseCsvFile(file, datasetType);
      const detectedCurrency = detectCsvCurrency(preview.rawRows);
      if (detectedCurrency) {
        updateCurrencyConversion({ sourceCurrency: detectedCurrency });
      }
      const effectiveType = reimportTargetId
        ? datasetType
        : autoDetectDatasetType(preview.headers, datasetType);
      const effectiveMapping =
        effectiveType === datasetType
          ? preview.suggestedMapping
          : autoSuggestMapping(preview.headers, effectiveType);

      if (effectiveType !== datasetType) {
        setDatasetType(effectiveType);
      }

      const baseName = sanitizePlainText(
        fileSec.sanitizedFilename.replace(/\.csv$/i, '').replace(/[_-]+/g, ' '),
        80
      );
      if (!datasetName && !reimportTargetId) {
        setDatasetName(baseName || DATASET_TYPE_SPECS[effectiveType].label);
      }

      setCsvPreview({ ...preview, suggestedMapping: effectiveMapping });
      setMapping(effectiveMapping);

      const sameTypeRows = userDatasets
        .filter((d) => d.datasetType === effectiveType && d.id !== reimportTargetId)
        .flatMap((d) => d.importedRows);
      const validation = validateAndTransformDataset(
        preview.rawRows,
        effectiveMapping,
        effectiveType,
        sameTypeRows
      );
      setValidationResult(validation);

      const resolvedName =
        sanitizePlainText(datasetName, 100) ||
        baseName ||
        DATASET_TYPE_SPECS[effectiveType].label;
      const hasNameConflict = userDatasets.some(
        (d) =>
          d.name.trim().toLowerCase() === resolvedName.trim().toLowerCase() &&
          d.id !== reimportTargetId
      );

      if (
        autoImportOnSelect &&
        !reimportTargetId &&
        !hasNameConflict &&
        validation.importedRows.length > 0
      ) {
        await persistValidatedDataset(file, resolvedName, effectiveType, validation);
      }
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'Unable to parse uploaded data file.');
      setCsvPreview(null);
    }
  }

  function handleFileInputChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) void processFile(file);
    event.target.value = '';
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) void processFile(file);
  }

  function handleDatasetTypeChange(nextType: DatasetCategory) {
    setDatasetType(nextType);
    if (csvPreview) {
      const nextMap = autoSuggestMapping(csvPreview.headers, nextType);
      setMapping(nextMap);
      const sameTypeRows = userDatasets
        .filter((d) => d.datasetType === nextType && d.id !== reimportTargetId)
        .flatMap((d) => d.importedRows);
      setValidationResult(
        validateAndTransformDataset(csvPreview.rawRows, nextMap, nextType, sameTypeRows)
      );
    } else {
      setValidationResult(null);
    }
  }

  function handleValidate() {
    if (!csvPreview) return;
    const result = validateAndTransformDataset(
      csvPreview.rawRows,
      mapping,
      datasetType,
      existingSameTypeRows
    );
    setValidationResult(result);
  }

  async function persistValidatedDataset(
    file: File,
    resolvedName: string,
    resolvedType: DatasetCategory,
    validation: CsvValidationOutput,
    replaceId?: string
  ) {
    if (validation.importedRows.length === 0) return;

    const targetId = replaceId ?? reimportTargetId;
    setConfirmImportOpen(false);
    setIsImporting(true);
    setUploadProgress({ pct: 5, label: 'Applying data sheet across all features...' });

    const newDataset: DatasetInfo = {
      id: targetId ?? `user-ds-${Date.now()}`,
      name: sanitizePlainText(resolvedName, 100) || sanitizePlainText(file.name, 100),
      datasetType: resolvedType,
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

    const res = await addUserDataset(newDataset, targetId, (pct, label) => {
      setUploadProgress({ pct, label });
    });

    setIsImporting(false);
    setImportOutcome({
      datasetName: newDataset.name,
      importedCount: res.ok ? newDataset.importedRows.length : 0,
      rejectedCount: res.ok
        ? validation.validationSummary.rejectedRows
        : validation.validationSummary.totalRows,
      duplicateCount: validation.validationSummary.duplicateRows,
      error: res.error,
    });

    if (res.ok) {
      setCsvPreview(null);
      setValidationResult(null);
      setSelectedFile(null);
      setDatasetName('');
      setReimportTargetId(undefined);
      navigate('/dashboard');
    }
  }

  async function executeImport(replaceId?: string) {
    if (!validationResult || validationResult.importedRows.length === 0 || !selectedFile) return;
    await persistValidatedDataset(
      selectedFile,
      datasetName || selectedFile.name,
      datasetType,
      validationResult,
      replaceId
    );
  }

  function handleStartReimport(dataset: DatasetInfo) {
    setDatasetType(dataset.datasetType);
    setDatasetName(dataset.name);
    setReimportTargetId(dataset.id);
    setCsvPreview(null);
    setValidationResult(null);
    setSelectedFile(null);
    setImportOutcome(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleConfirmRename() {
    if (!renameTarget) return;
    const res = await renameUserDataset(renameTarget.id, renameValue);
    if (!res.ok) {
      setRenameError(res.error ?? 'Failed to rename dataset.');
      return;
    }
    setRenameTarget(null);
    setRenameError(null);
  }

  const datasetColumns: TableColumn<DatasetInfo>[] = [
    {
      key: 'name',
      header: 'Dataset',
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.name}</p>
          <p className="text-xs text-slate-500">{row.filename}</p>
        </div>
      ),
    },
    {
      key: 'type',
      header: 'Type',
      render: (row) => (
        <Badge tone="brand">{DATASET_TYPE_SPECS[row.datasetType].label}</Badge>
      ),
    },
    {
      key: 'counts',
      header: 'Imported / Rejected',
      align: 'right',
      render: (row) => (
        <div className="text-xs">
          <span className="font-semibold text-emerald-700">{row.importedRows.length} imported</span>
          {row.validationSummary.rejectedRows > 0 && (
            <span className="ml-1.5 text-red-600">
              / {row.validationSummary.rejectedRows} rejected
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) =>
        activeDataset?.id === row.id ? (
          <Badge tone="success">Active</Badge>
        ) : (
          <Badge tone="neutral">Stored</Badge>
        ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (row) => (
        <div className="flex flex-wrap justify-end gap-1.5">
          <Button
            variant="ghost"
            size="sm"
            title="Inspect dataset details & records"
            onClick={() => setInspectedDatasetId(row.id)}
            leftIcon={<Eye className="h-3.5 w-3.5" />}
          >
            Inspect
          </Button>
          {activeDataset?.id !== row.id && (
            <Button variant="outline" size="sm" onClick={() => selectDataset(row.id)}>
              Activate
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            title="Rename dataset"
            onClick={() => {
              setRenameTarget(row);
              setRenameValue(row.name);
              setRenameError(null);
            }}
          >
            <Pencil className="h-3.5 w-3.5 text-slate-600" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            title="Re-import corrected data sheet"
            onClick={() => handleStartReimport(row)}
          >
            <RefreshCw className="h-3.5 w-3.5 text-[var(--bi-brand-primary)]" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            aria-label={`Delete ${row.name}`}
            onClick={() => setDeleteTarget(row)}
          >
            <Trash2 className="h-3.5 w-3.5 text-red-600" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div
      data-testid="data-upload-no-scroll-shell"
      className="flex flex-col gap-2.5 lg:h-full lg:min-h-0 lg:overflow-hidden"
    >
      <div className="shrink-0">
        <PageHeader
          compact
          title={ft.title}
          description={`${ft.subtitle} (${businessProfile.businessName}).`}
          badge={
            <Badge tone="neutral">
              {ft.businessBadgePrefix}: {activeBusinessId ? activeBusinessId.slice(0, 8) : 'Local Session'}
            </Badge>
          }
        />
      </div>

      <FrameTabs
        ariaLabel="Data sheet categories"
        activeTab={activeTab}
        onChange={setActiveTab}
        tabs={[
          { id: 'upload', label: ft.uploadCardTitle },
          { id: 'directory', label: `${ft.directoryTitle} (${userDatasets.length})` },
        ]}
        rightSlot={
          <PopOutButton
            onClick={() => setPopOutDirectory(true)}
            ariaLabel="Pop out Uploaded Business Datasets"
          />
        }
      />

      {reimportTargetId && (
        <AlertBanner
          tone="info"
          title={`Re-importing corrected data for "${datasetName}"`}
          description="Upload your corrected data sheet below."
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setReimportTargetId(undefined);
                setDatasetName('');
              }}
            >
              Cancel Re-import
            </Button>
          }
        />
      )}

      {importOutcome && (
        <AlertBanner
          tone={importOutcome.error ? 'error' : importOutcome.rejectedCount > 0 ? 'warning' : 'success'}
          title={
            importOutcome.error
              ? `Import failed for "${importOutcome.datasetName}"`
              : `Data imported across all modules: "${importOutcome.datasetName}"`
          }
          description={
            importOutcome.error
              ? importOutcome.error
              : `Imported ${importOutcome.importedCount} valid record(s) (${importOutcome.rejectedCount} rejected, ${importOutcome.duplicateCount} duplicates).`
          }
          action={
            !importOutcome.error ? (
              <div className="flex flex-wrap gap-1.5">
                <Link to="/dashboard">
                  <Button variant="primary" size="sm" rightIcon={<ArrowRight className="h-3.5 w-3.5" />}>
                    Open Dashboard
                  </Button>
                </Link>
              </div>
            ) : undefined
          }
        />
      )}

      {/* Upload Data File, Auto-Mapping & Validation */}
      <div className={activeTab === 'upload' ? 'min-h-0 flex-1 overflow-y-auto' : 'hidden'}>
        <Card>
          <CardHeader>
          <div>
            <CardTitle>{ft.uploadCardTitle}</CardTitle>
            <CardDescription>{ft.uploadCardDesc}</CardDescription>
          </div>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid gap-4 md:grid-cols-2">
            <Select
              label={ft.datasetTypeLabel}
              value={datasetType}
              onChange={(e) => handleDatasetTypeChange(e.target.value as DatasetCategory)}
              options={DATASET_CATEGORY_OPTIONS}
              disabled={Boolean(reimportTargetId)}
            />
            <Input
              label={ft.datasetNameLabel}
              placeholder={`e.g. ${activeTypeSpec.label} Q4`}
              value={datasetName}
              onChange={(e) => setDatasetName(e.target.value)}
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={autoImportOnSelect}
              onChange={(e) => setAutoImportOnSelect(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-[var(--bi-brand-primary)]"
            />
            <span>
              Auto-apply uploaded data sheet immediately across all features (Dashboard, Analytics, Performance, Forecasting, What-If, Reports &amp; AI)
            </span>
          </label>

          {/* Drag and Drop / Browse Files */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={[
              'flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-8 text-center transition-colors',
              isDragging
                ? 'border-[var(--bi-brand-primary)] bg-blue-50/70'
                : 'border-slate-300 bg-slate-50/70 hover:border-slate-400',
            ].join(' ')}
          >
            <UploadCloud className="h-8 w-8 text-[var(--bi-brand-primary)]" />
            <p className="mt-2 text-sm font-semibold text-slate-900">
              {selectedFile
                ? `${selectedFile.name} (${Math.max(1, Math.round(selectedFile.size / 1024))} KB)`
                : 'Drag and drop your data sheet here'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Upload any business data sheet • Auto-detected, validated &amp; applied across all modules
            </p>
            <label htmlFor="csv-file-input" className="mt-4">
              <span className="inline-flex h-9 cursor-pointer items-center justify-center rounded-lg border border-slate-300 bg-white px-4 text-xs font-medium text-slate-700 shadow-xs hover:bg-slate-50">
                {ft.browseBtn}
              </span>
            </label>
            <input
              id="csv-file-input"
              type="file"
              accept=".csv,text/csv"
              onChange={handleFileInputChange}
              className="sr-only"
            />
          </div>

          {parseError && (
            <AlertBanner tone="error" title="File Parsing Error" description={parseError} />
          )}

          {/* Raw Data Preview + Column Mapping */}
          {csvPreview && (
            <div className="space-y-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Data Sheet Preview (Showing first {Math.min(5, csvPreview.rawRows.length)} of{' '}
                  {csvPreview.rawRows.length} rows)
                </h3>
                <div className="mt-2 overflow-x-auto rounded-lg border border-slate-200 bg-white">
                  <table className="w-full border-collapse text-xs">
                    <thead className="border-b border-slate-200 bg-slate-50">
                      <tr>
                        {csvPreview.headers.map((h) => (
                          <th key={h} className="whitespace-nowrap px-3 py-2 text-left font-semibold text-slate-600">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {csvPreview.rawRows.slice(0, 5).map((row, idx) => (
                        <tr key={`raw-${idx}`}>
                          {csvPreview.headers.map((h) => (
                            <td key={h} className="whitespace-nowrap px-3 py-1.5 text-slate-700">
                              {row[h] || '—'}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      Column Mapping ({csvPreview.headers.length} detected columns)
                    </h3>
                    <p className="text-xs text-slate-500">
                      Fields marked with * are required for {activeTypeSpec.label}.
                    </p>
                  </div>
                  <Button variant="primary" size="sm" onClick={handleValidate}>
                    Validate Rows
                  </Button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {csvPreview.headers.map((header) => (
                    <Select
                      key={header}
                      label={`Column: "${header}"`}
                      value={mapping[header] ?? ''}
                      onChange={(e) => {
                        const updated = { ...mapping, [header]: e.target.value };
                        setMapping(updated);
                        setValidationResult(
                          validateAndTransformDataset(
                            csvPreview.rawRows,
                            updated,
                            datasetType,
                            existingSameTypeRows
                          )
                        );
                      }}
                      options={[
                        { label: '— Ignore column —', value: '' },
                        ...activeTypeSpec.fields.map((f) => ({
                          label: `${f.label}${f.required ? ' *' : ''}`,
                          value: f.key,
                        })),
                      ]}
                    />
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Validation Report & Error Download */}
          {validationResult && (
            <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="neutral">
                    Total: {validationResult.validationSummary.totalRows}
                  </Badge>
                  <Badge tone="success">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Valid: {validationResult.validationSummary.validRows}
                  </Badge>
                  <Badge tone={validationResult.validationSummary.warningRows > 0 ? 'warning' : 'neutral'}>
                    Warnings: {validationResult.validationSummary.warningRows}
                  </Badge>
                  <Badge tone={validationResult.validationSummary.rejectedRows > 0 ? 'danger' : 'neutral'}>
                    Rejected: {validationResult.validationSummary.rejectedRows}
                  </Badge>
                  <Badge tone={validationResult.validationSummary.duplicateRows > 0 ? 'danger' : 'neutral'}>
                    Duplicates: {validationResult.validationSummary.duplicateRows}
                  </Badge>
                </div>

                <div className="flex flex-wrap gap-2">
                  {validationResult.validationSummary.issues.length > 0 && (
                    <Button
                      variant="outline"
                      size="sm"
                      leftIcon={<Download className="h-3.5 w-3.5" />}
                      onClick={() =>
                        downloadErrorReportCsv(
                          validationResult.validationSummary,
                          selectedFile?.name ?? 'upload'
                        )
                      }
                    >
                      Download Error Report
                    </Button>
                  )}
                  <Button
                    variant="primary"
                    size="sm"
                    disabled={validationResult.importedRows.length === 0 || isImporting}
                    onClick={() => {
                      if (conflictingExistingDataset || reimportTargetId) {
                        setConfirmImportOpen(true);
                      } else {
                        void executeImport();
                      }
                    }}
                  >
                    {conflictingExistingDataset || reimportTargetId
                      ? 'Review & Confirm Import'
                      : `Import ${validationResult.importedRows.length} Valid Records`}
                  </Button>
                </div>
              </div>

              {validationResult.validationSummary.rejectedRows > 0 && (
                <AlertBanner
                  tone="warning"
                  title={`${validationResult.validationSummary.rejectedRows} row(s) will NOT be imported`}
                  description="Invalid or duplicate rows are never silently dropped. Review the row-level errors below or download the error report to fix and re-import."
                />
              )}

              {validationResult.validationSummary.issues.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-slate-700">
                      Row-Level Validation Issues ({filteredIssues.length})
                    </p>
                    <div className="flex gap-1.5">
                      {(['all', 'error', 'warning'] as const).map((sev) => (
                        <button
                          key={sev}
                          type="button"
                          onClick={() => setIssueSeverityFilter(sev)}
                          className={[
                            'cursor-pointer rounded-md px-2 py-1 text-xs font-medium capitalize',
                            issueSeverityFilter === sev
                              ? 'bg-slate-900 text-white'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200',
                          ].join(' ')}
                        >
                          {sev}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="max-h-56 overflow-y-auto rounded-lg border border-slate-200">
                    <table className="w-full border-collapse text-xs">
                      <thead className="sticky top-0 border-b border-slate-200 bg-slate-50">
                        <tr>
                          <th className="px-3 py-2 text-left font-semibold text-slate-600">Row</th>
                          <th className="px-3 py-2 text-left font-semibold text-slate-600">Type</th>
                          <th className="px-3 py-2 text-left font-semibold text-slate-600">Field</th>
                          <th className="px-3 py-2 text-left font-semibold text-slate-600">Value</th>
                          <th className="px-3 py-2 text-left font-semibold text-slate-600">Reason</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredIssues.slice(0, 100).map((issue, idx) => (
                          <tr key={`iss-${idx}`}>
                            <td className="px-3 py-1.5 font-mono">{issue.rowNumber || 'Header'}</td>
                            <td className="px-3 py-1.5">
                              <Badge tone={issue.severity === 'error' ? 'danger' : 'warning'}>
                                {issue.category}
                              </Badge>
                            </td>
                            <td className="px-3 py-1.5 font-medium">{issue.field}</td>
                            <td className="px-3 py-1.5 font-mono text-slate-500">
                              {issue.rawValue ?? '—'}
                            </td>
                            <td className="px-3 py-1.5 text-slate-700">{issue.message}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Upload Progress Bar */}
          {isImporting && uploadProgress && (
            <div className="space-y-2 rounded-xl border border-blue-200 bg-blue-50 p-4">
              <div className="flex items-center justify-between text-xs font-semibold text-blue-900">
                <span>{uploadProgress.label}</span>
                <span>{uploadProgress.pct}%</span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-blue-200">
                <div
                  className="h-full rounded-full bg-[var(--bi-brand-primary)] transition-all duration-200"
                  style={{ width: `${uploadProgress.pct}%` }}
                />
              </div>
            </div>
          )}
        </CardContent>
        </Card>
      </div>

      {/* Uploaded Datasets Directory */}
      <Card className={activeTab === 'directory' ? 'flex min-h-0 flex-1 flex-col overflow-hidden' : 'hidden'}>
        <CardHeader>
          <div>
            <CardTitle className="flex items-center gap-2">
              <FileSpreadsheet className="h-4 w-4 text-slate-500" />
              {ft.directoryTitle} ({userDatasets.length})
            </CardTitle>
            <CardDescription>
              {ft.directoryDesc}
            </CardDescription>
          </div>
          <PopOutButton
            iconOnly
            onClick={() => setPopOutDirectory(true)}
            ariaLabel="Pop out Uploaded Business Datasets"
          />
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              placeholder={ft.searchPlaceholder}
              value={datasetSearch}
              onChange={(e) => setDatasetSearch(e.target.value)}
              leftIcon={<Search className="h-4 w-4" />}
            />
            <Select
              value={datasetTypeFilter}
              onChange={(e) => setDatasetTypeFilter(e.target.value as 'all' | DatasetCategory)}
              options={[
                { label: ft.allTypesOption, value: 'all' },
                ...DATASET_CATEGORY_OPTIONS,
              ]}
            />
          </div>

          <DataTable
            columns={datasetColumns}
            data={filteredDatasets}
            rowKey={(row) => row.id}
            emptyTitle="No uploaded datasets match your filter"
            emptyDescription="Upload a business data file above to start analyzing your metrics across every module."
          />
        </CardContent>
      </Card>

      {/* Dataset Details & Imported Records Explorer */}
      {inspectedDataset && (
        <DatasetRecordsExplorer
          dataset={inspectedDataset}
          businessName={businessProfile.businessName}
          onClose={() => setInspectedDatasetId(null)}
          onReimport={handleStartReimport}
        />
      )}

      {/* Confirm Import Modal (with duplicate-name protection) */}
      <Modal
        isOpen={confirmImportOpen}
        onClose={() => setConfirmImportOpen(false)}
        title={
          conflictingExistingDataset
            ? 'Dataset Name Exists — Confirm Import Action'
            : 'Confirm Dataset Import'
        }
        description={`Target Business: ${businessProfile.businessName} • Type: ${activeTypeSpec.label}`}
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setConfirmImportOpen(false)}>
              Cancel
            </Button>
            {conflictingExistingDataset ? (
              <>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setDatasetName(`${datasetName.trim()} (Copy)`);
                    setConfirmImportOpen(false);
                  }}
                >
                  Rename as New
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => void executeImport(conflictingExistingDataset.id)}
                >
                  Replace Existing ({conflictingExistingDataset.importedRows.length} rows)
                </Button>
              </>
            ) : (
              <Button variant="primary" size="sm" onClick={() => void executeImport()}>
                Confirm &amp; Import {validationResult?.importedRows.length ?? 0} Records
              </Button>
            )}
          </>
        }
      >
        <div className="space-y-3 text-sm text-slate-700">
          <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
            <div>
              <p className="text-slate-500">Records to Import</p>
              <p className="mt-0.5 text-base font-bold text-emerald-700">
                {validationResult?.importedRows.length ?? 0}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Rejected / Excluded</p>
              <p className="mt-0.5 text-base font-bold text-red-600">
                {validationResult?.validationSummary.rejectedRows ?? 0}
              </p>
            </div>
          </div>

          {(validationResult?.validationSummary.rejectedRows ?? 0) > 0 && (
            <p className="flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-xs text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Only validated non-duplicate records will be imported. Rejected rows will remain excluded.
              </span>
            </p>
          )}
        </div>
      </Modal>

      {/* Rename Modal */}
      <Modal
        isOpen={Boolean(renameTarget)}
        onClose={() => setRenameTarget(null)}
        title="Rename Dataset"
        description={`Update the display name for "${renameTarget?.name ?? ''}".`}
        size="sm"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setRenameTarget(null)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" onClick={() => void handleConfirmRename()}>
              Save Name
            </Button>
          </>
        }
      >
        <Input
          label="New Dataset Name"
          value={renameValue}
          onChange={(e) => setRenameValue(e.target.value)}
          error={renameError ?? undefined}
        />
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Dataset?"
        description={`Permanently delete "${deleteTarget?.name ?? ''}"?`}
        size="sm"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={() => {
                if (deleteTarget) {
                  deleteUserDataset(deleteTarget.id);
                  if (inspectedDatasetId === deleteTarget.id) setInspectedDatasetId(null);
                }
                setDeleteTarget(null);
              }}
            >
              Delete Dataset
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          This removes {deleteTarget?.importedRows.length ?? 0} imported rows from your workspace and PostgreSQL database.
        </p>
      </Modal>

      <FeaturePopOutModal
        isOpen={popOutDirectory}
        onClose={() => setPopOutDirectory(false)}
        title={`Uploaded Business Datasets (${userDatasets.length})`}
        description={`Datasets belonging to ${businessProfile.businessName}`}
        popoutPath="/data-upload"
      >
        <DataTable
          columns={datasetColumns}
          data={filteredDatasets}
          rowKey={(row) => `pop-${row.id}`}
          emptyTitle="No uploaded datasets match your filter"
          emptyDescription="Upload a business data file to start analyzing your metrics."
        />
      </FeaturePopOutModal>
    </div>
  );
}
