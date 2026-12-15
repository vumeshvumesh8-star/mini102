import { useMemo, useRef, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, Eye, FileSpreadsheet, FileText, Table } from 'lucide-react';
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
  CardDescription,
  CardHeader,
  CardTitle,
  DataTable,
  FeaturePopOutModal,
  Input,
  PopOutButton,
  Select,
  type TableColumn,
} from '@/components/ui';
import { ALL_USER_DATASETS_ID } from '@/context/WorkspaceContext';
import { useWorkspace } from '@/context/useWorkspace';
import {
  captureChartSvgAsPng,
  exportReportToCsv,
  exportReportToExcel,
  exportReportToPdf,
} from '@/lib/export/reportExport';
import { formatCurrency } from '@/lib/formatters';
import type { DateRangeFilter, DateRangePreset, ExportLogItem } from '@/types/bi';

const DATE_PRESETS: Array<{ label: string; value: DateRangePreset }> = [
  { label: 'All Time', value: 'all' },
  { label: 'Last 30 Days', value: '30d' },
  { label: 'Last 90 Days', value: '90d' },
  { label: 'Last 6 Months', value: '6m' },
  { label: 'Year to Date', value: 'ytd' },
  { label: 'Custom Range', value: 'custom' },
];

export function ReportsPage() {
  const {
    activeAnalysisDatasets,
    userDatasets,
    dateRange: workspaceDateRange,
    businessProfile,
    clvAssumptions,
    savedScenarios,
    exportLogs,
    recordExportLog,
  } = useWorkspace();

  const [reportType, setReportType] = useState<ReportTypeId>('financial_analysis');
  const [datasetSelection, setDatasetSelection] = useState<string>('workspace_active');
  const [reportDateRange, setReportDateRange] = useState<DateRangeFilter>(workspaceDateRange);
  const [showPreview, setShowPreview] = useState<boolean>(true);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportSuccess, setExportSuccess] = useState<string | null>(null);
  const [popOutSection, setPopOutSection] = useState<'preview' | 'history' | null>(null);

  const chartContainerRef = useRef<HTMLDivElement>(null);

  const { selectedDatasets, datasetLabel } = useMemo(() => {
    if (datasetSelection === ALL_USER_DATASETS_ID && userDatasets.length > 0) {
      return {
        selectedDatasets: userDatasets,
        datasetLabel: `All Uploaded Datasets (${userDatasets.length})`,
      };
    }
    if (datasetSelection !== 'workspace_active') {
      const match = userDatasets.find((d) => d.id === datasetSelection);
      if (match) {
        return {
          selectedDatasets: [match],
          datasetLabel: match.name,
        };
      }
    }
    const activeName =
      activeAnalysisDatasets.length === 0
        ? 'None'
        : activeAnalysisDatasets.length === 1
          ? activeAnalysisDatasets[0].name
          : `All Active Datasets (${activeAnalysisDatasets.length})`;
    return {
      selectedDatasets: activeAnalysisDatasets,
      datasetLabel: activeName,
    };
  }, [datasetSelection, userDatasets, activeAnalysisDatasets]);

  const reportDoc = useMemo(
    () =>
      buildReportDocument({
        reportType,
        datasets: selectedDatasets,
        datasetLabel,
        isDemoData: false,
        dateRange: reportDateRange,
        businessProfile,
        clvAssumptions,
        savedScenarios,
      }),
    [
      reportType,
      selectedDatasets,
      datasetLabel,
      reportDateRange,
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
        const chartImg = await captureChartSvgAsPng(chartContainerRef.current);
        filename = exportReportToPdf(reportDoc, chartImg);
      }

      recordExportLog({
        filename,
        format: format === 'EXCEL' ? 'CSV' : format,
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
      render: (r) => <Badge tone={r.format === 'PDF' ? 'brand' : 'success'}>{r.format}</Badge>,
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
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Business Reports & Exports"
        description="Preview and export 9 structured report types to PDF, CSV, and multi-sheet Excel using actual calculated data."
        actions={
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Eye className="h-4 w-4" />}
            onClick={() => setShowPreview((prev) => !prev)}
          >
            {showPreview ? 'Hide Preview' : 'Preview Report'}
          </Button>
        }
      />

      {exportError && (
        <AlertBanner tone="error" title="Report Export Error" description={exportError} />
      )}
      {exportSuccess && (
        <AlertBanner tone="success" title="Export Complete" description={exportSuccess} />
      )}

      {/* Report Configuration Card */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Configure Report</CardTitle>
            <CardDescription>
              Select report type, business dataset, and date range before previewing or exporting
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            <Select
              label="Report Type (9 Types)"
              value={reportType}
              onChange={(e) => setReportType(e.target.value as ReportTypeId)}
              options={REPORT_TYPE_SPECS.map((s) => ({ label: s.label, value: s.id }))}
            />

            <Select
              label="Business Dataset"
              value={datasetSelection}
              onChange={(e) => setDatasetSelection(e.target.value)}
              options={[
                { label: 'Active Workspace Selection', value: 'workspace_active' },
                ...(userDatasets.length > 1
                  ? [{ label: `All Uploaded Datasets (${userDatasets.length})`, value: ALL_USER_DATASETS_ID }]
                  : []),
                ...userDatasets.map((d) => ({ label: `User: ${d.name}`, value: d.id })),
              ]}
            />

            <Select
              label="Date Range"
              value={reportDateRange.preset}
              onChange={(e) =>
                setReportDateRange((prev) => ({
                  ...prev,
                  preset: e.target.value as DateRangePreset,
                }))
              }
              options={DATE_PRESETS}
            />
          </div>

          {reportDateRange.preset === 'custom' && (
            <div className="grid gap-4 sm:grid-cols-2 md:w-1/2">
              <Input
                label="Start Date"
                type="date"
                value={reportDateRange.startDate}
                onChange={(e) =>
                  setReportDateRange((prev) => ({ ...prev, startDate: e.target.value }))
                }
              />
              <Input
                label="End Date"
                type="date"
                value={reportDateRange.endDate}
                onChange={(e) =>
                  setReportDateRange((prev) => ({ ...prev, endDate: e.target.value }))
                }
              />
            </div>
          )}

          {/* Export Action Buttons */}
          <div className="flex flex-wrap items-center gap-2.5 border-t border-slate-100 pt-4">
            <Button
              variant="primary"
              isLoading={isExporting}
              disabled={reportDoc.isEmpty}
              leftIcon={<FileText className="h-4 w-4" />}
              onClick={() => void handleExport('PDF')}
            >
              Export PDF
            </Button>
            <Button
              variant="secondary"
              isLoading={isExporting}
              disabled={reportDoc.isEmpty}
              leftIcon={<FileSpreadsheet className="h-4 w-4" />}
              onClick={() => void handleExport('CSV')}
            >
              Export CSV
            </Button>
            <Button
              variant="outline"
              isLoading={isExporting}
              disabled={reportDoc.isEmpty}
              leftIcon={<Table className="h-4 w-4" />}
              onClick={() => void handleExport('EXCEL')}
            >
              Export Excel (.xls)
            </Button>
          </div>
        </CardContent>
      </Card>

      {selectedDatasets.length === 0 ? (
        <EmptyDatasetState />
      ) : reportDoc.isEmpty ? (
        <AlertBanner
          tone="warning"
          title="Report Empty — Cannot Export Placeholder Data"
          description={reportDoc.emptyReason}
        />
      ) : (
        showPreview && (
          <Card>
            <CardHeader>
              <div>
                <div className="mb-1.5 flex flex-wrap items-center gap-2">
                  <Badge tone="brand">Report Preview</Badge>
                </div>
                <CardTitle>
                  {reportDoc.businessName} — {reportDoc.title}
                </CardTitle>
                <CardDescription>
                  Dataset: {reportDoc.datasetName} • Period: {reportDoc.dateRangeLabel} • Generated:{' '}
                  {new Date(reportDoc.generatedAt).toLocaleString()}
                </CardDescription>
              </div>
              <PopOutButton
                iconOnly
                onClick={() => setPopOutSection('preview')}
                ariaLabel="Pop out Report Preview"
              />
            </CardHeader>

            <CardContent className="space-y-6">
              {/* KPIs & Formulas Table */}
              {reportDoc.kpis.length > 0 && (
                <div>
                  <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    KPI Values &amp; Formulas
                  </h3>
                  <div className="overflow-x-auto rounded-xl border border-slate-200">
                    <table className="w-full border-collapse text-xs">
                      <thead className="border-b border-slate-200 bg-slate-50">
                        <tr>
                          <th className="px-3 py-2 text-left font-semibold text-slate-600">Metric</th>
                          <th className="px-3 py-2 text-right font-semibold text-slate-600">Value</th>
                          <th className="px-3 py-2 text-left font-semibold text-slate-600">Type</th>
                          <th className="px-3 py-2 text-left font-semibold text-slate-600">Delta</th>
                          <th className="px-3 py-2 text-left font-semibold text-slate-600">Formula</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {reportDoc.kpis.map((k) => (
                          <tr key={k.name}>
                            <td className="px-3 py-2 font-medium text-slate-900">{k.name}</td>
                            <td className="px-3 py-2 text-right font-mono font-semibold text-slate-900">
                              {k.value}
                            </td>
                            <td className="px-3 py-2">{k.kind}</td>
                            <td className="px-3 py-2">{k.delta}</td>
                            <td className="px-3 py-2 font-mono text-[11px] text-slate-600">
                              {k.formula}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Embedded Chart Preview (also serialized into PDF) */}
              {reportDoc.chartSeries.length > 0 && (
                <div ref={chartContainerRef}>
                  <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    {reportDoc.chartTitle}
                  </h3>
                  <div className="h-64 rounded-xl border border-slate-200 bg-white p-3">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={reportDoc.chartSeries}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
                        <YAxis
                          tick={{ fontSize: 11, fill: '#64748b' }}
                          tickFormatter={(v: number) =>
                            formatCurrency(v, businessProfile.currency, true)
                          }
                        />
                        <Tooltip
                          formatter={(val) =>
                            typeof val === 'number'
                              ? formatCurrency(val, businessProfile.currency)
                              : String(val)
                          }
                        />
                        <Legend wrapperStyle={{ fontSize: '12px' }} />
                        <Bar
                          dataKey="primary"
                          name={reportDoc.primarySeriesLabel}
                          fill="#254de4"
                          radius={[4, 4, 0, 0]}
                        />
                        {reportDoc.secondarySeriesLabel && (
                          <Bar
                            dataKey="secondary"
                            name={reportDoc.secondarySeriesLabel}
                            fill="#10b981"
                            radius={[4, 4, 0, 0]}
                          />
                        )}
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}

              {/* Comparison Results */}
              {reportDoc.comparisonRows.length > 0 && (
                <div>
                  <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Comparison Results
                  </h3>
                  <div className="overflow-x-auto rounded-xl border border-slate-200">
                    <table className="w-full border-collapse text-xs">
                      <thead className="border-b border-slate-200 bg-slate-50">
                        <tr>
                          <th className="px-3 py-2 text-left font-semibold text-slate-600">Item</th>
                          <th className="px-3 py-2 text-right font-semibold text-slate-600">Current / Actual</th>
                          <th className="px-3 py-2 text-right font-semibold text-slate-600">Previous / Predicted</th>
                          <th className="px-3 py-2 text-right font-semibold text-slate-600">Difference</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {reportDoc.comparisonRows.map((c) => (
                          <tr key={c.label}>
                            <td className="px-3 py-2 font-medium text-slate-900">{c.label}</td>
                            <td className="px-3 py-2 text-right font-mono">{c.current}</td>
                            <td className="px-3 py-2 text-right font-mono">{c.previous}</td>
                            <td className="px-3 py-2 text-right font-mono">{c.change}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Detailed Table Rows */}
              {reportDoc.tableHeaders.length > 0 && reportDoc.tableRows.length > 0 && (
                <div>
                  <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Detailed Report Data
                  </h3>
                  <div className="max-h-72 overflow-auto rounded-xl border border-slate-200">
                    <table className="w-full border-collapse text-xs">
                      <thead className="sticky top-0 border-b border-slate-200 bg-slate-50">
                        <tr>
                          {reportDoc.tableHeaders.map((h) => (
                            <th key={h} className="whitespace-nowrap px-3 py-2 text-left font-semibold text-slate-600">
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {reportDoc.tableRows.map((row, rIdx) => (
                          <tr key={`row-${rIdx}`}>
                            {row.map((cell, cIdx) => (
                              <td key={`cell-${rIdx}-${cIdx}`} className="whitespace-nowrap px-3 py-2 text-slate-700">
                                {String(cell)}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Insights & Limitations */}
              {(reportDoc.insights.length > 0 || reportDoc.limitations.length > 0) && (
                <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
                  <p className="font-semibold text-slate-900">Insights &amp; Report Notes</p>
                  {reportDoc.insights.map((ins, i) => (
                    <p key={`ins-${i}`} className="text-slate-700">
                      <strong>{ins.title}:</strong> {ins.detail}{' '}
                      <span className="text-slate-400">({ins.source})</span>
                    </p>
                  ))}
                  {reportDoc.limitations.map((lim, i) => (
                    <p key={`lim-${i}`} className="text-amber-800">
                      <strong>Note:</strong> {lim}
                    </p>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )
      )}

      <Card>
        <CardHeader>
          <div>
            <CardTitle className="flex items-center gap-2">
              <Download className="h-4 w-4 text-slate-500" />
              Export History ({exportLogs.length})
            </CardTitle>
            <CardDescription>Session log of exported PDF, CSV, and Excel reports</CardDescription>
          </div>
          <PopOutButton
            iconOnly
            onClick={() => setPopOutSection('history')}
            ariaLabel="Pop out Export History"
          />
        </CardHeader>
        <CardContent>
          <DataTable
            columns={logColumns}
            data={exportLogs}
            rowKey={(r) => r.id}
            emptyTitle="No reports exported yet"
            emptyDescription="Choose a report type above and click Export PDF, Export CSV, or Export Excel."
          />
        </CardContent>
      </Card>

      <FeaturePopOutModal
        isOpen={popOutSection !== null}
        onClose={() => setPopOutSection(null)}
        title={
          popOutSection === 'preview'
            ? `${reportDoc.businessName} — ${reportDoc.title}`
            : `Export History (${exportLogs.length})`
        }
        description={
          popOutSection === 'preview'
            ? `Dataset: ${reportDoc.datasetName} • Period: ${reportDoc.dateRangeLabel}`
            : 'Session log of exported PDF, CSV, and Excel reports'
        }
        popoutPath="/reports"
      >
        {popOutSection === 'preview' && (
          <div className="space-y-4">
            {reportDoc.kpis.length > 0 && (
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full border-collapse text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50">
                    <tr>
                      <th className="px-3 py-2 text-left font-semibold text-slate-600">Metric</th>
                      <th className="px-3 py-2 text-right font-semibold text-slate-600">Value</th>
                      <th className="px-3 py-2 text-left font-semibold text-slate-600">Type</th>
                      <th className="px-3 py-2 text-left font-semibold text-slate-600">Delta</th>
                      <th className="px-3 py-2 text-left font-semibold text-slate-600">Formula</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {reportDoc.kpis.map((k) => (
                      <tr key={`pop-${k.name}`}>
                        <td className="px-3 py-2 font-medium text-slate-900">{k.name}</td>
                        <td className="px-3 py-2 text-right font-mono font-semibold text-slate-900">{k.value}</td>
                        <td className="px-3 py-2 text-slate-600">{k.kind}</td>
                        <td className="px-3 py-2 text-slate-600">{k.delta}</td>
                        <td className="px-3 py-2 font-mono text-[11px] text-slate-500">{k.formula}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
        {popOutSection === 'history' && (
          <DataTable
            columns={logColumns}
            data={exportLogs}
            rowKey={(r) => `pop-${r.id}`}
            emptyTitle="No reports exported yet"
            emptyDescription="Choose a report type above and click Export PDF, Export CSV, or Export Excel."
          />
        )}
      </FeaturePopOutModal>
    </div>
  );
}
