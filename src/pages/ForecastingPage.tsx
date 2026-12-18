import { useMemo, useState } from 'react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Sparkles, TrendingUp } from 'lucide-react';
import {
  generateStage8Forecast,
  type BacktestComparisonRow,
  type ForecastTarget,
  type FutureForecastRow,
  type Stage8ForecastReport,
} from '@/analytics/forecastEngine';
import { EmptyDatasetState } from '@/components/dashboard/EmptyDatasetState';
import { PageHeader } from '@/components/layout';
import {
  AlertBanner,
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DataTable,
  FeaturePopOutModal,
  FrameTabs,
  type TableColumn,
} from '@/components/ui';
import { useWorkspace } from '@/context/useWorkspace';
import { getFeatureTranslations } from '@/i18n/featureTranslations';
import { getChartSeriesLabels } from '@/i18n/metricTranslations';
import { formatCurrency, formatNumber } from '@/lib/formatters';
import type { BusinessRecord, DatasetInfo } from '@/types/bi';

const AUTO_FORECAST_TARGETS: ForecastTarget[] = [
  'revenue',
  'gross_profit',
  'net_profit',
  'sales_units',
];

function detectAutoHorizonMonths(
  datasets: DatasetInfo[],
  records: BusinessRecord[]
): 3 | 4 | 6 | 9 | 12 {
  const distinctMonths = new Set<string>();
  for (const r of records) {
    if (r.record_date && r.record_date.length >= 7) {
      distinctMonths.add(r.record_date.slice(0, 7));
    }
  }
  for (const ds of datasets) {
    for (const row of ds.importedRows) {
      const rawDate = row.record_date;
      if (typeof rawDate === 'string' && rawDate.length >= 7) {
        distinctMonths.add(rawDate.slice(0, 7));
      }
    }
  }

  const monthCount = distinctMonths.size;
  if (monthCount < 6) return 3;
  if (monthCount < 9) return 4;
  if (monthCount < 14) return 6;
  if (monthCount < 24) return 9;
  return 12;
}

export function ForecastingPage() {
  const {
    activeAnalysisDatasets,
    dateRange,
    filteredRecords,
    businessProfile,
    workspacePreferences,
  } = useWorkspace();
  const ft = getFeatureTranslations(workspacePreferences.language).forecasting;
  const charts = getChartSeriesLabels(workspacePreferences.language);

  const [historyTableMode, setHistoryTableMode] = useState<'backtest' | 'all_history'>('backtest');
  const [activeTab, setActiveTab] = useState<'chart' | 'future'>('chart');
  const [popOutSection, setPopOutSection] = useState<'chart' | 'future' | null>(null);

  const currency = businessProfile.currency;

  const autoHorizon = useMemo(
    () => detectAutoHorizonMonths(activeAnalysisDatasets, filteredRecords),
    [activeAnalysisDatasets, filteredRecords]
  );

  const report: Stage8ForecastReport = useMemo(() => {
    let fallbackReport: Stage8ForecastReport | null = null;
    for (const candidateTarget of AUTO_FORECAST_TARGETS) {
      const candidate = generateStage8Forecast(
        activeAnalysisDatasets,
        dateRange,
        candidateTarget,
        autoHorizon,
        'auto',
        undefined,
        false
      );
      if (!fallbackReport) fallbackReport = candidate;
      if (candidate.isReady) {
        return candidate;
      }
    }
    return fallbackReport!;
  }, [activeAnalysisDatasets, dateRange, autoHorizon]);

  const formatTargetValue = (val: number | null) => {
    if (val === null || !Number.isFinite(val)) return 'N/A';
    return report.unit === 'currency'
      ? formatCurrency(val, currency)
      : formatNumber(val, 1);
  };

  const backtestColumns: TableColumn<BacktestComparisonRow>[] = [
    {
      key: 'period',
      header: 'Test Month',
      sortValue: (r) => r.period,
      render: (r) => <span className="font-semibold text-slate-900">{r.label}</span>,
    },
    {
      key: 'actual',
      header: 'Actual',
      align: 'right',
      sortValue: (r) => r.actual,
      render: (r) => formatTargetValue(r.actual),
    },
    {
      key: 'predicted',
      header: 'Model Predicted',
      align: 'right',
      sortValue: (r) => r.predicted,
      render: (r) => formatTargetValue(r.predicted),
    },
    {
      key: 'baseline',
      header: 'Baseline',
      align: 'right',
      sortValue: (r) => r.baselinePredicted,
      render: (r) => formatTargetValue(r.baselinePredicted),
    },
    {
      key: 'error',
      header: 'Residual Error',
      align: 'right',
      sortValue: (r) => Math.abs(r.error),
      render: (r) => (
        <span className="font-mono text-xs">{formatTargetValue(r.error)}</span>
      ),
    },
  ];

  const futureColumns: TableColumn<FutureForecastRow>[] = [
    {
      key: 'period',
      header: 'Forecast Month',
      sortValue: (r) => r.period,
      render: (r) => <span className="font-semibold text-slate-900">{r.label}</span>,
    },
    {
      key: 'predicted',
      header: 'Estimated Value',
      align: 'right',
      sortValue: (r) => r.predicted,
      render: (r) => (
        <span className="font-bold text-[var(--bi-brand-primary)]">
          {formatTargetValue(r.predicted)}
        </span>
      ),
    },
    {
      key: 'interval',
      header: '95% Prediction Interval',
      align: 'right',
      render: (r) =>
        r.lowerBound !== null && r.upperBound !== null ? (
          <span className="font-mono text-xs text-slate-600">
            {formatTargetValue(r.lowerBound)} – {formatTargetValue(r.upperBound)}
          </span>
        ) : (
          <Badge tone="neutral">Not supported for baseline</Badge>
        ),
    },
  ];

  return (
    <div
      data-testid="forecasting-no-scroll-shell"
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

      {activeAnalysisDatasets.length === 0 ? (
        <div className="min-h-0 flex-1 overflow-y-auto">
          <EmptyDatasetState />
        </div>
      ) : (
        <>
          {/* Compact Auto-Detection Summary (Target, Model & Horizon) */}
          <Card padding="sm" className="shrink-0">
            <div className="grid items-center gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                <p className="text-[11px] font-medium text-slate-500">{ft.targetLabel}</p>
                <div className="mt-0.5 flex items-center justify-between gap-2">
                  <span className="truncate text-xs font-bold text-slate-900">
                    {report.targetLabel}
                  </span>
                  <Badge tone="brand">Auto-Detected</Badge>
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                <p className="text-[11px] font-medium text-slate-500">{ft.modelLabel}</p>
                <div className="mt-0.5 flex items-center justify-between gap-2">
                  <span className="truncate text-xs font-bold text-slate-900">
                    {report.modelLabel}
                  </span>
                  <Badge tone="success">
                    <Sparkles className="mr-1 inline h-3 w-3" aria-hidden="true" />
                    Auto
                  </Badge>
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                <p className="text-[11px] font-medium text-slate-500">{ft.horizonLabel}</p>
                <div className="mt-0.5 flex items-center justify-between gap-2">
                  <span className="truncate text-xs font-bold text-slate-900">
                    Next {autoHorizon} Months
                  </span>
                  <Badge tone="brand">Auto-Detected</Badge>
                </div>
              </div>
            </div>
          </Card>

          {!report.isReady ? (
            <AlertBanner
              tone="warning"
              title={ft.disabledTitle}
              description={report.blockedReason}
            />
          ) : (
            <div className="flex min-h-0 flex-1 flex-col gap-2 lg:overflow-hidden">
              <FrameTabs
                ariaLabel="Forecasting workspace categories"
                activeTab={activeTab}
                onChange={setActiveTab}
                tabs={[
                  { id: 'chart', label: `${ft.chartTitle}` },
                  { id: 'future', label: `Future Estimates (${autoHorizon}m)` },
                ]}
              />

              {activeTab === 'chart' && (
                <div className="flex min-h-0 flex-1 flex-col gap-2 lg:overflow-hidden">
                  <div className="grid shrink-0 gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
                    <Card padding="sm" className="p-2.5">
                      <p className="text-[11px] font-medium text-slate-500">Model Used</p>
                      <p className="mt-0.5 truncate text-xs font-bold text-slate-900">{report.modelLabel}</p>
                      <div className="mt-1">
                        <Badge tone={report.accuracy?.beatsBaseline ? 'success' : 'neutral'}>
                          {report.accuracy?.beatsBaseline ? 'Beats Baseline RMSE' : 'Baseline Selected'}
                        </Badge>
                      </div>
                    </Card>
                    <Card padding="sm" className="p-2.5">
                      <p className="text-[11px] font-medium text-slate-500">Data Period Used</p>
                      <p className="mt-0.5 truncate text-xs font-bold text-slate-900">{report.dataPeriodUsed}</p>
                      <p className="mt-1 text-[10px] text-slate-500">
                        Train: {report.trainCount} mo • Test: {report.testCount} mo
                      </p>
                    </Card>
                    <Card padding="sm" className="p-2.5">
                      <p className="text-[11px] font-medium text-slate-500">Holdout Accuracy (Model)</p>
                      <p className="mt-0.5 text-xs font-bold text-slate-900">
                        MAE: {formatTargetValue(report.accuracy?.modelMae ?? null)}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-600">
                        RMSE: {formatTargetValue(report.accuracy?.modelRmse ?? null)}
                      </p>
                    </Card>
                    <Card padding="sm" className="p-2.5">
                      <p className="text-[11px] font-medium text-slate-500">Baseline Accuracy (3-Mo MA)</p>
                      <p className="mt-0.5 text-xs font-bold text-slate-900">
                        MAE: {formatTargetValue(report.accuracy?.baselineMae ?? null)}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-600">
                        RMSE: {formatTargetValue(report.accuracy?.baselineRmse ?? null)}
                      </p>
                    </Card>
                  </div>

                  <Card padding="sm" className="flex min-h-0 flex-1 flex-col">
                    <CardHeader className="mb-1 shrink-0">
                      <div>
                        <CardTitle className="flex items-center gap-2 text-sm">
                          <TrendingUp className="h-4 w-4 text-[var(--bi-brand-primary)]" />
                          {ft.chartTitle} — {report.targetLabel}
                        </CardTitle>
                        <CardDescription className="text-[11px]">
                          {charts.historicalActual} • {charts.baselineMa} • {charts.modelEstimate}
                        </CardDescription>
                      </div>
                    </CardHeader>
                    <CardContent
                      role="button"
                      tabIndex={0}
                      onClick={() => setPopOutSection('chart')}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setPopOutSection('chart');
                        }
                      }}
                      aria-label={`Open full-size ${ft.chartTitle}`}
                      className="min-h-[200px] flex-1 cursor-pointer rounded-xl transition-all hover:ring-2 hover:ring-[var(--bi-brand-primary)]/30"
                    >
                      <ResponsiveContainer width="100%" height="100%">
                        <ComposedChart data={report.chartPoints}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
                          <YAxis
                            tick={{ fontSize: 11, fill: '#64748b' }}
                            tickFormatter={(v: number) =>
                              report.unit === 'currency'
                                ? formatCurrency(v, currency, true)
                                : formatNumber(v)
                            }
                          />
                          <Tooltip
                            formatter={(val) =>
                              typeof val === 'number' ? formatTargetValue(val) : String(val)
                            }
                          />
                          <Legend wrapperStyle={{ fontSize: '11px' }} />
                          <Area type="monotone" dataKey="upperBound" name={charts.upperInterval} stroke="none" fill="#dbeafe" fillOpacity={0.65} />
                          <Area type="monotone" dataKey="lowerBound" name={charts.lowerInterval} stroke="none" fill="#ffffff" fillOpacity={1} />
                          <Line type="monotone" dataKey="actual" name={charts.historicalActual} stroke="#0f172a" strokeWidth={2.5} />
                          <Line type="monotone" dataKey="baselinePredicted" name={charts.baselineMa} stroke="#94a3b8" strokeDasharray="3 3" strokeWidth={2} />
                          <Line type="monotone" dataKey="predicted" name={charts.modelEstimate} stroke="#254de4" strokeDasharray="6 4" strokeWidth={2.5} />
                        </ComposedChart>
                      </ResponsiveContainer>
                    </CardContent>
                  </Card>
                </div>
              )}

              {activeTab === 'future' && (
                <div className="grid min-h-0 flex-1 gap-4 lg:grid-cols-2 lg:overflow-hidden">
                  <Card padding="sm" className="flex min-h-0 flex-col">
                    <CardHeader className="mb-2 shrink-0">
                      <div>
                        <CardTitle>
                          {historyTableMode === 'backtest' ? 'Holdout Test Window' : 'Historical Values'}
                        </CardTitle>
                        <CardDescription>
                          {historyTableMode === 'backtest' ? report.testPeriodRange : report.dataPeriodUsed}
                        </CardDescription>
                      </div>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => setHistoryTableMode('backtest')}
                          className={[
                            'cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium',
                            historyTableMode === 'backtest'
                              ? 'bg-slate-900 text-white'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200',
                          ].join(' ')}
                        >
                          Test Split
                        </button>
                        <button
                          type="button"
                          onClick={() => setHistoryTableMode('all_history')}
                          className={[
                            'cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium',
                            historyTableMode === 'all_history'
                              ? 'bg-slate-900 text-white'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200',
                          ].join(' ')}
                        >
                          All History
                        </button>
                      </div>
                    </CardHeader>
                    <CardContent className="min-h-0 flex-1 overflow-hidden">
                      {historyTableMode === 'backtest' ? (
                        <DataTable columns={backtestColumns} data={report.backtestRows.slice(0, 8)} rowKey={(r) => r.period} />
                      ) : (
                        <DataTable
                          columns={[
                            {
                              key: 'period',
                              header: 'Month',
                              sortValue: (r) => r.period,
                              render: (r) => <span className="font-semibold text-slate-900">{r.label}</span>,
                            },
                            {
                              key: 'actual',
                              header: 'Historical Actual',
                              align: 'right',
                              sortValue: (r) => r.actual ?? 0,
                              render: (r) => formatTargetValue(r.actual),
                            },
                            {
                              key: 'fitted',
                              header: 'Model Fitted',
                              align: 'right',
                              render: (r) => formatTargetValue(r.predicted),
                            },
                          ]}
                          data={report.chartPoints.filter((p) => p.actual !== null).slice(-8)}
                          rowKey={(r) => r.period}
                        />
                      )}
                    </CardContent>
                  </Card>

                  <Card padding="sm" className="flex min-h-0 flex-col">
                    <CardHeader className="mb-2 shrink-0">
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => setPopOutSection('future')}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setPopOutSection('future');
                          }
                        }}
                        aria-label={`Open full-size Future Forecast Estimates`}
                        className="cursor-pointer rounded-lg p-1 transition-colors hover:bg-slate-50"
                      >
                        <CardTitle>Future Forecast Estimates ({autoHorizon} Months)</CardTitle>
                        <CardDescription>Predicted estimates with 95% intervals where supported</CardDescription>
                      </div>
                    </CardHeader>
                    <CardContent className="min-h-0 flex-1 overflow-hidden">
                      <DataTable columns={futureColumns} data={report.futureRows.slice(0, 8)} rowKey={(r) => r.period} />
                    </CardContent>
                  </Card>
                </div>
              )}
            </div>
          )}
        </>
      )}

      <FeaturePopOutModal
        isOpen={popOutSection !== null}
        onClose={() => setPopOutSection(null)}
        title={
          popOutSection === 'chart'
            ? `${ft.chartTitle} — ${report.targetLabel} (Pop-Out View)`
            : `Future Forecast Estimates (${autoHorizon} Months) — Pop-Out View`
        }
        description="Interactive forecast view computed from your uploaded dataset."
        popoutPath="/forecasting"
      >
        {popOutSection === 'chart' && (
          <div className="h-[60vh] min-h-[360px]">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={report.chartPoints}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  tickFormatter={(v: number) =>
                    report.unit === 'currency' ? formatCurrency(v, currency, true) : formatNumber(v)
                  }
                />
                <Tooltip
                  formatter={(val) =>
                    typeof val === 'number' ? formatTargetValue(val) : String(val)
                  }
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Area type="monotone" dataKey="upperBound" name={charts.upperInterval} stroke="none" fill="#dbeafe" fillOpacity={0.65} />
                <Area type="monotone" dataKey="lowerBound" name={charts.lowerInterval} stroke="none" fill="#ffffff" fillOpacity={1} />
                <Line type="monotone" dataKey="actual" name={charts.historicalActual} stroke="#0f172a" strokeWidth={2.5} />
                <Line type="monotone" dataKey="baselinePredicted" name={charts.baselineMa} stroke="#94a3b8" strokeDasharray="3 3" strokeWidth={2} />
                <Line type="monotone" dataKey="predicted" name={charts.modelEstimate} stroke="#254de4" strokeDasharray="6 4" strokeWidth={2.5} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        )}
        {popOutSection === 'future' && (
          <DataTable columns={futureColumns} data={report.futureRows} rowKey={(r) => `pop-${r.period}`} />
        )}
      </FeaturePopOutModal>
    </div>
  );
}
