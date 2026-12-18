import { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, FileText, Sparkles, Table, Trash2 } from 'lucide-react';
import {
  buildReportDocument,
  REPORT_TYPE_SPECS,
  type ReportTypeId,
} from '@/analytics/reportBuilder';
import { EmptyDatasetState } from '@/components/dashboard/EmptyDatasetState';
import { PageHeader } from '@/components/layout';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  DataTable,
  FrameTabs,
  type TableColumn,
} from '@/components/ui';
import { useWorkspace } from '@/context/useWorkspace';
import { getFeatureTranslations } from '@/i18n/featureTranslations';
import {
  exportReportToCsv,
  exportReportToExcel,
  exportReportToPdf,
} from '@/lib/export/reportExport';
import type { DatasetInfo, DateRangeFilter, ExportLogItem } from '@/types/bi';

function detectAutoReportType(datasets: DatasetInfo[]): ReportTypeId {
  if (datasets.length === 0) return 'financial_analysis';

  const categories = new Set(datasets.map((d) => d.datasetType));
  if (categories.size >= 2) {
    return 'financial_analysis';
  }

  const primary = datasets[0]!;
  if (primary.datasetType === 'inventory_records') return 'inventory';
  if (primary.datasetType === 'customers') return 'customer_analysis';
  if (primary.datasetType === 'income_statements') return 'profitability';
  if (primary.datasetType === 'balance_sheets' || primary.datasetType === 'cash_flow_statements') {
    return 'financial_analysis';
  }

  const hasFinancialCostFields = primary.records.some(
    (r) => typeof r.cogs === 'number' || typeof r.operating_expenses === 'number'
  );
  return hasFinancialCostFields ? 'business_performance' : 'sales_analysis';
}

function detectAutoDateSpan(
  datasets: DatasetInfo[],
  workspaceDateRange: DateRangeFilter
): { filter: DateRangeFilter; label: string } {
  if (workspaceDateRange.preset !== 'all') {
    const customLabel =
      workspaceDateRange.preset === 'custom' && workspaceDateRange.startDate && workspaceDateRange.endDate
        ? `${workspaceDateRange.startDate} → ${workspaceDateRange.endDate}`
        : workspaceDateRange.preset.toUpperCase();
    return { filter: workspaceDateRange, label: customLabel };
  }

  const starts = datasets
    .map((d) => d.dateRangeStart)
    .filter((v): v is string => Boolean(v && v.trim()))
    .sort();
  const ends = datasets
    .map((d) => d.dateRangeEnd)
    .filter((v): v is string => Boolean(v && v.trim()))
    .sort();

  const start = starts[0];
  const end = ends[ends.length - 1];
  return {
    filter: { preset: 'all', startDate: '', endDate: '' },
    label: start && end ? `${start} → ${end}` : 'All Time',
  };
}

export function ReportsPage() {
  const {
    activeDataset,
    activeAnalysisDatasets,
    dateRange: workspaceDateRange,
    businessProfile,
    clvAssumptions,
    savedScenarios,
    exportLogs,
    recordExportLog,
    clearExportLogs,
    workspacePreferences,
  } = useWorkspace();
  const ft = getFeatureTranslations(workspacePreferences.language).reports;

  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportSuccess, setExportSuccess] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'config_preview' | 'history'>('config_preview');

  const selectedDatasets = activeAnalysisDatasets;
  const datasetLabel =
    activeDataset?.name ??
    (activeAnalysisDatasets.length === 0
      ? 'None'
      : activeAnalysisDatasets.length === 1
        ? activeAnalysisDatasets[0].name
        : `All Active Datasets (${activeAnalysisDatasets.length})`);

  const autoReportType = useMemo(
    () => detectAutoReportType(selectedDatasets),
    [selectedDatasets]
  );
  const autoReportSpec = useMemo(
    () => REPORT_TYPE_SPECS.find((s) => s.id === autoReportType) ?? REPORT_TYPE_SPECS[0]!,
    [autoReportType]
  );
  const autoDateInfo = useMemo(
    () => detectAutoDateSpan(selectedDatasets, workspaceDateRange),
    [selectedDatasets, workspaceDateRange]
  );

  const reportDoc = useMemo(
    () =>
      buildReportDocument({
        reportType: autoReportType,
        datasets: selectedDatasets,
        datasetLabel,
        isDemoData: false,
        dateRange: autoDateInfo.filter,
        businessProfile,
        clvAssumptions,
        savedScenarios,
      }),
    [
      autoReportType,
      selectedDatasets,
      datasetLabel,
      autoDateInfo.filter,
      businessProfile,
      clvAssumptions,
      savedScenarios,
    ]
  );

  async function handleExport(format: 'PDF' | 'CSV' | 'EXCEL') {
    setExportError(null);
    setExportSuccess(null);

    if (reportDoc.isEmpty) {
      setExportError(reportDoc.emptyReason || 'Cannot export an empty report.');
      return;
    }

    setIsExporting(true);
    try {
      let filename = '';
      if (format === 'CSV') {
        filename = exportReportToCsv(reportDoc);
      } else if (format === 'EXCEL') {
        filename = exportReportToExcel(reportDoc);
      } else {
        filename = exportReportToPdf(reportDoc, null);
      }

      recordExportLog({
        filename,
        format,
        datasetName: `${reportDoc.title} — ${reportDoc.datasetName}`,
        rowCount: Math.max(reportDoc.kpis.length, reportDoc.tableRows.length),
      });
      setExportSuccess(`Exported ${filename} successfully.`);
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : `Failed to export ${format} report.`
      );
    } finally {
      setIsExporting(false);
    }
  }

  const logColumns: TableColumn<ExportLogItem>[] = [
    {
      key: 'filename',
      header: 'Exported File',
      sortValue: (r) => r.filename,
      render: (r) => <span className="font-mono text-xs text-slate-900">{r.filename}</span>,
    },
    {
      key: 'format',
      header: 'Format',
      sortValue: (r) => r.format,
      render: (r) => (
        <Badge
          tone={
            r.format === 'PDF' ? 'brand' : r.format === 'EXCEL' ? 'warning' : 'success'
          }
        >
          {r.format}
        </Badge>
      ),
    },
    {
      key: 'dataset',
      header: 'Report & Dataset',
      sortValue: (r) => r.datasetName,
      render: (r) => <span className="text-slate-700">{r.datasetName}</span>,
    },
    {
      key: 'rows',
      header: 'Items',
      align: 'right',
      sortValue: (r) => r.rowCount,
      render: (r) => r.rowCount,
    },
    {
      key: 'createdAt',
      header: 'Exported At',
      sortValue: (r) => r.createdAt,
      render: (r) => (
        <span className="whitespace-nowrap text-xs text-slate-500">
          {new Date(r.createdAt).toLocaleString()}
        </span>
      ),
    },
  ];

  return (
    <div
      data-testid="reports-no-scroll-shell"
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

      {exportError && (
        <AlertBanner tone="error" title="Report Export Error" description={exportError} />
      )}
      {exportSuccess && (
        <AlertBanner tone="success" title="Export Complete" description={exportSuccess} />
      )}

      <FrameTabs
        ariaLabel="Reports categories"
        activeTab={activeTab}
        onChange={setActiveTab}
        tabs={[
          { id: 'config_preview', label: ft.configTitle },
          { id: 'history', label: `${ft.historyTitle} (${exportLogs.length})` },
        ]}
      />

      {activeTab === 'history' ? (
        <Card padding="sm" className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <CardHeader className="mb-2 shrink-0">
            <CardTitle className="flex items-center gap-2 text-sm">
              <Download className="h-4 w-4 text-slate-500" />
              {ft.historyTitle} ({exportLogs.length})
            </CardTitle>
            {exportLogs.length > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                onClick={clearExportLogs}
              >
                Clear History
              </Button>
            )}
          </CardHeader>
          <CardContent className="min-h-0 flex-1 overflow-y-auto">
            <DataTable
              columns={logColumns}
              data={exportLogs}
              rowKey={(r) => r.id}
              emptyTitle={ft.emptyHistoryTitle}
              emptyDescription={ft.configDesc}
            />
          </CardContent>
        </Card>
      ) : selectedDatasets.length === 0 ? (
        <EmptyDatasetState />
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-2.5 lg:overflow-hidden">
          <Card padding="sm" className="shrink-0">
            <CardContent className="space-y-3">
              <div className="grid gap-3 md:grid-cols-3">
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                  <p className="text-[11px] font-medium text-slate-500">{ft.reportTypeLabel}</p>
                  <div className="mt-0.5 flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-bold text-slate-900">
                      {autoReportSpec.label}
                    </span>
                    <Badge tone="brand">
                      <Sparkles className="mr-1 inline h-3 w-3" aria-hidden="true" />
                      Auto-Detected
                    </Badge>
                  </div>
                </div>

                <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                  <p className="text-[11px] font-medium text-slate-500">{ft.datasetLabel}</p>
                  <div className="mt-0.5 flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-bold text-slate-900">
                      {datasetLabel}
                    </span>
                    <Badge tone="success">Auto-Detected</Badge>
                  </div>
                </div>

                <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                  <p className="text-[11px] font-medium text-slate-500">{ft.dateRangeLabel}</p>
                  <div className="mt-0.5 flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-bold text-slate-900">
                      {autoDateInfo.label}
                    </span>
                    <Badge tone="brand">Auto-Detected</Badge>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2">
                <Button
                  variant="primary"
                  size="sm"
                  isLoading={isExporting}
                  disabled={reportDoc.isEmpty}
                  leftIcon={<FileText className="h-3.5 w-3.5" />}
                  onClick={() => void handleExport('PDF')}
                >
                  {ft.exportPdfBtn}
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  isLoading={isExporting}
                  disabled={reportDoc.isEmpty}
                  leftIcon={<FileSpreadsheet className="h-3.5 w-3.5" />}
                  onClick={() => void handleExport('CSV')}
                >
                  {ft.exportCsvBtn}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  isLoading={isExporting}
                  disabled={reportDoc.isEmpty}
                  leftIcon={<Table className="h-3.5 w-3.5" />}
                  onClick={() => void handleExport('EXCEL')}
                >
                  {ft.exportExcelBtn} (.xls)
                </Button>
              </div>
            </CardContent>
          </Card>

          {reportDoc.isEmpty && (
            <AlertBanner
              tone="warning"
              title="Report Empty — Cannot Export Placeholder Data"
              description={reportDoc.emptyReason}
            />
          )}
        </div>
      )}
    </div>
  );
}
