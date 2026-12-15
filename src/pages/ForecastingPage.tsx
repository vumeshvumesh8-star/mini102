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
import { AlertTriangle, Info, TrendingUp } from 'lucide-react';
import {
  generateStage8Forecast,
  type BacktestComparisonRow,
  type ForecastModelId,
  type ForecastTarget,
  type FutureForecastRow,
  type ModelAccuracySummary,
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
  PopOutButton,
  Select,
  type TableColumn,
} from '@/components/ui';
import { useWorkspace } from '@/context/useWorkspace';
import { formatCurrency, formatNumber } from '@/lib/formatters';

export function ForecastingPage() {
  const {
    activeAnalysisDatasets,
    dateRange,
    filteredRecords,
    businessProfile,
  } = useWorkspace();

  const [target, setTarget] = useState<ForecastTarget>('revenue');
  const [selectedProduct, setSelectedProduct] = useState<string>('');
  const [modelId, setModelId] = useState<ForecastModelId>('auto');
  const [horizon, setHorizon] = useState<string>('6');
  const [historyTableMode, setHistoryTableMode] = useState<'backtest' | 'all_history'>('backtest');
  const [popOutSection, setPopOutSection] = useState<'chart' | 'accuracy' | 'future' | null>(null);

  const currency = businessProfile.currency;

  const availableProducts = useMemo(() => {
    const set = new Set<string>();
    for (const r of filteredRecords) {
      if (r.product_name?.trim()) set.add(r.product_name.trim());
    }
    return Array.from(set).sort();
  }, [filteredRecords]);

  const effectiveProduct =
    selectedProduct && availableProducts.includes(selectedProduct)
      ? selectedProduct
      : availableProducts[0] ?? '';

  const report = useMemo(
    () =>
      generateStage8Forecast(
        activeAnalysisDatasets,
        dateRange,
        target,
        Number(horizon),
        modelId,
        target === 'product_sales' ? effectiveProduct : undefined,
        false
      ),
    [
      activeAnalysisDatasets,
      dateRange,
      target,
      horizon,
      modelId,
      effectiveProduct,
    ]
  );

  const formatTargetValue = (val: number | null) => {
    if (val === null || !Number.isFinite(val)) return 'N/A';
    return report.unit === 'currency'
      ? formatCurrency(val, currency)
      : formatNumber(val, 1);
  };

  const accuracyColumns: TableColumn<ModelAccuracySummary>[] = [
    {
      key: 'model',
      header: 'Forecasting Method',
      sortValue: (r) => r.modelName,
      render: (r) => (
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-slate-900">{r.modelName}</span>
          {r.isBaseline && <Badge tone="neutral">Baseline</Badge>}
          {r.isSelected && <Badge tone="brand">Active Model</Badge>}
        </div>
      ),
    },
    {
      key: 'mae',
      header: 'Holdout MAE',
      align: 'right',
      sortValue: (r) => r.mae,
      render: (r) => formatTargetValue(r.mae),
    },
    {
      key: 'rmse',
      header: 'Holdout RMSE',
      align: 'right',
      sortValue: (r) => r.rmse,
      render: (r) => (
        <span className="font-semibold text-slate-900">{formatTargetValue(r.rmse)}</span>
      ),
    },
  ];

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
    <div className="space-y-6">
      <PageHeader
        title="Predictive Business Analytics"
        description="Chronological train/test forecasting with baseline accuracy benchmarking (MAE, RMSE) and prediction intervals."
        badge={
          <div className="flex flex-wrap gap-2">
            <Badge tone="warning">Estimates Only — Not Guaranteed</Badge>
          </div>
        }
      />

      {activeAnalysisDatasets.length === 0 ? (
        <EmptyDatasetState />
      ) : (
        <>
          {/* Controls */}
          <Card padding="sm">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Select
                label="Forecast Target"
                value={target}
                onChange={(e) => setTarget(e.target.value as ForecastTarget)}
                options={[
                  { label: 'Monthly Revenue', value: 'revenue' },
                  { label: 'Monthly Sales Volume (Units)', value: 'sales_units' },
                  { label: 'Gross Profit Trend', value: 'gross_profit' },
                  { label: 'Net Profit Trend', value: 'net_profit' },
                  { label: 'Product-Level Sales', value: 'product_sales' },
                ]}
              />

              {target === 'product_sales' && (
                <Select
                  label="Select Product"
                  value={effectiveProduct}
                  onChange={(e) => setSelectedProduct(e.target.value)}
                  options={
                    availableProducts.length === 0
                      ? [{ label: 'No products available', value: '' }]
                      : availableProducts.map((p) => ({ label: p, value: p }))
                  }
                />
              )}

              <Select
                label="Forecasting Model"
                value={modelId}
                onChange={(e) => setModelId(e.target.value as ForecastModelId)}
                options={[
                  { label: 'Auto (Lowest Test RMSE)', value: 'auto' },
                  { label: 'OLS Linear Trend Regression', value: 'ols_linear' },
                  { label: "Holt's Exponential Smoothing", value: 'holt_linear' },
                  { label: '3-Month Moving Average (Baseline)', value: 'moving_average' },
                  { label: 'Naive Last-Period (Baseline)', value: 'naive_last' },
                ]}
              />

              <Select
                label="Forecast Horizon"
                value={horizon}
                onChange={(e) => setHorizon(e.target.value)}
                options={[
                  { label: 'Next 3 Months', value: '3' },
                  { label: 'Next 4 Months', value: '4' },
                  { label: 'Next 6 Months', value: '6' },
                  { label: 'Next 9 Months', value: '9' },
                  { label: 'Next 12 Months', value: '12' },
                ]}
              />
            </div>
          </Card>

          {!report.isReady ? (
            <AlertBanner
              tone="warning"
              title="Forecasting Disabled — Insufficient or Unsuitable Data"
              description={report.blockedReason}
            />
          ) : (
            <>
              <AlertBanner
                tone="info"
                title="Forecast Estimate Notice"
                description={report.estimateDisclaimer}
              />

              {report.missingPeriods.length > 0 && (
                <AlertBanner
                  tone="warning"
                  title={`Missing Calendar Periods Detected (${report.missingPeriods.length} gap month(s))`}
                  description={`Missing months: ${report.missingPeriods.join(', ')}. Forecasts should be interpreted cautiously when historical months are skipped.`}
                />
              )}

              {/* Metadata & Accuracy Cards */}
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <Card padding="sm">
                  <p className="text-xs font-medium text-slate-500">Model Used</p>
                  <p className="mt-1 text-sm font-bold text-slate-900">{report.modelLabel}</p>
                  <div className="mt-2">
                    <Badge tone={report.accuracy?.beatsBaseline ? 'success' : 'neutral'}>
                      {report.accuracy?.beatsBaseline
                        ? 'Beats Baseline RMSE'
                        : 'Matches / Baseline Selected'}
                    </Badge>
                  </div>
                </Card>

                <Card padding="sm">
                  <p className="text-xs font-medium text-slate-500">Data Period Used</p>
                  <p className="mt-1 text-sm font-bold text-slate-900">{report.dataPeriodUsed}</p>
                  <p className="mt-2 text-[11px] text-slate-500">
                    Train: {report.trainCount} mo ({report.trainPeriodRange}) • Test: {report.testCount} mo
                  </p>
                </Card>

                <Card padding="sm">
                  <p className="text-xs font-medium text-slate-500">Holdout Accuracy (Model)</p>
                  <p className="mt-1 text-sm font-bold text-slate-900">
                    MAE: {formatTargetValue(report.accuracy?.modelMae ?? null)}
                  </p>
                  <p className="mt-2 text-xs text-slate-600">
                    RMSE: {formatTargetValue(report.accuracy?.modelRmse ?? null)}
                  </p>
                </Card>

                <Card padding="sm">
                  <p className="text-xs font-medium text-slate-500">Baseline Accuracy (3-Mo MA)</p>
                  <p className="mt-1 text-sm font-bold text-slate-900">
                    MAE: {formatTargetValue(report.accuracy?.baselineMae ?? null)}
                  </p>
                  <p className="mt-2 text-xs text-slate-600">
                    RMSE: {formatTargetValue(report.accuracy?.baselineRmse ?? null)}
                  </p>
                </Card>
              </div>

              {/* Historical vs Predicted + Prediction Interval Chart */}
              <Card>
                <CardHeader>
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <TrendingUp className="h-4 w-4 text-[var(--bi-brand-primary)]" />
                      {report.targetLabel} — Historical vs. Predicted Estimate
                    </CardTitle>
                    <CardDescription>
                      Actual observations, chronological backtest &amp; future estimates, 3-month baseline, and 95% prediction interval
                    </CardDescription>
                  </div>
                  <PopOutButton
                    iconOnly
                    onClick={() => setPopOutSection('chart')}
                    ariaLabel="Pop out Forecast Chart"
                  />
                </CardHeader>
                <CardContent className="h-80">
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
                      <Legend wrapperStyle={{ fontSize: '12px' }} />
                      <Area
                        type="monotone"
                        dataKey="upperBound"
                        name="95% Upper Interval"
                        stroke="none"
                        fill="#dbeafe"
                        fillOpacity={0.65}
                      />
                      <Area
                        type="monotone"
                        dataKey="lowerBound"
                        name="95% Lower Interval"
                        stroke="none"
                        fill="#ffffff"
                        fillOpacity={1}
                      />
                      <Line
                        type="monotone"
                        dataKey="actual"
                        name="Historical Actual"
                        stroke="#0f172a"
                        strokeWidth={2.5}
                      />
                      <Line
                        type="monotone"
                        dataKey="baselinePredicted"
                        name="Baseline (3-Mo MA)"
                        stroke="#94a3b8"
                        strokeDasharray="3 3"
                        strokeWidth={2}
                      />
                      <Line
                        type="monotone"
                        dataKey="predicted"
                        name="Model Estimate"
                        stroke="#254de4"
                        strokeDasharray="6 4"
                        strokeWidth={2.5}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              {/* Model Comparison & Limitations */}
              <div className="grid gap-6 lg:grid-cols-3">
                <Card className="lg:col-span-2">
                  <CardHeader>
                    <div>
                      <CardTitle>Model vs. Baseline Accuracy Evaluation</CardTitle>
                      <CardDescription>
                        Evaluated chronologically on holdout test window ({report.testPeriodRange})
                      </CardDescription>
                    </div>
                    <PopOutButton
                      iconOnly
                      onClick={() => setPopOutSection('accuracy')}
                      ariaLabel="Pop out Model Accuracy Evaluation"
                    />
                  </CardHeader>
                  <CardContent>
                    <DataTable
                      columns={accuracyColumns}
                      data={report.modelComparisons}
                      rowKey={(r) => r.modelId}
                    />
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <div>
                      <CardTitle className="flex items-center gap-2">
                        <Info className="h-4 w-4 text-amber-600" />
                        Forecast Limitations
                      </CardTitle>
                      <CardDescription>Important caveats and model scope</CardDescription>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-2 text-xs text-slate-700">
                      {report.limitations.map((lim, idx) => (
                        <li
                          key={`lim-${idx}`}
                          className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5"
                        >
                          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                          <span>{lim}</span>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              </div>

              {/* Backtest & Future Forecasts Tables */}
              <div className="grid gap-6 lg:grid-cols-2">
                <Card>
                  <CardHeader>
                    <div>
                      <CardTitle>
                        {historyTableMode === 'backtest'
                          ? 'Historical vs. Predicted (Holdout Test Window)'
                          : 'Historical Monthly Values'}
                      </CardTitle>
                      <CardDescription>
                        {historyTableMode === 'backtest'
                          ? `Chronological test slice: ${report.testPeriodRange}`
                          : `Full observed period: ${report.dataPeriodUsed}`}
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
                  <CardContent>
                    {historyTableMode === 'backtest' ? (
                      <DataTable
                        columns={backtestColumns}
                        data={report.backtestRows}
                        rowKey={(r) => r.period}
                      />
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
                        data={report.chartPoints.filter((p) => p.actual !== null)}
                        rowKey={(r) => r.period}
                      />
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <div>
                      <CardTitle>Future Forecast Estimates ({horizon} Months)</CardTitle>
                      <CardDescription>
                        Predicted estimates with 95% intervals where supported
                      </CardDescription>
                    </div>
                    <PopOutButton
                      iconOnly
                      onClick={() => setPopOutSection('future')}
                      ariaLabel="Pop out Future Forecast Estimates"
                    />
                  </CardHeader>
                  <CardContent>
                    <DataTable
                      columns={futureColumns}
                      data={report.futureRows}
                      rowKey={(r) => r.period}
                    />
                  </CardContent>
                </Card>
              </div>
            </>
          )}
        </>
      )}

      {report && (
        <FeaturePopOutModal
          isOpen={popOutSection !== null}
          onClose={() => setPopOutSection(null)}
          title={
            popOutSection === 'chart'
              ? `${report.targetLabel} — Historical vs. Predicted Estimate`
              : popOutSection === 'accuracy'
                ? 'Model vs. Baseline Accuracy Evaluation'
                : `Future Forecast Estimates (${horizon} Months)`
          }
          description={report.dataPeriodUsed}
          popoutPath="/forecasting"
        >
          {popOutSection === 'chart' && (
            <div className="h-[62vh] min-h-[380px]">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={report.chartPoints}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748b' }} />
                  <YAxis
                    tick={{ fontSize: 12, fill: '#64748b' }}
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
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Area type="monotone" dataKey="upperBound" name="95% Upper Interval" stroke="none" fill="#dbeafe" fillOpacity={0.65} />
                  <Area type="monotone" dataKey="lowerBound" name="95% Lower Interval" stroke="none" fill="#ffffff" fillOpacity={1} />
                  <Line type="monotone" dataKey="actual" name="Historical Actual" stroke="#0f172a" strokeWidth={2.5} />
                  <Line type="monotone" dataKey="baselinePredicted" name="Baseline (3-Mo MA)" stroke="#94a3b8" strokeDasharray="3 3" strokeWidth={2} />
                  <Line type="monotone" dataKey="predicted" name="Model Estimate" stroke="#254de4" strokeDasharray="6 4" strokeWidth={2.5} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          )}
          {popOutSection === 'accuracy' && (
            <DataTable
              columns={accuracyColumns}
              data={report.modelComparisons}
              rowKey={(r) => `pop-${r.modelId}`}
            />
          )}
          {popOutSection === 'future' && (
            <DataTable
              columns={futureColumns}
              data={report.futureRows}
              rowKey={(r) => `pop-${r.period}`}
            />
          )}
        </FeaturePopOutModal>
      )}
    </div>
  );
}
