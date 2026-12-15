import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  CheckCircle2,
  RotateCcw,
  ShieldAlert,
  SlidersHorizontal,
  TrendingUp,
} from 'lucide-react';
import { buildCategoryBreakdown } from '@/analytics/chartDataBuilder';
import {
  analyzeBusinessPerformance,
  DEFAULT_MONITORING_THRESHOLDS,
} from '@/analytics/performanceMonitor';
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
  Modal,
  PopOutButton,
  Select,
  type TableColumn,
} from '@/components/ui';
import { useWorkspace } from '@/context/useWorkspace';
import { formatCurrency, formatDeltaPercent } from '@/lib/formatters';
import type {
  AlertCategory,
  AlertSeverity,
  CategoryBreakdownPoint,
  HistoricalPeriodRow,
  MonitoringThresholds,
  PerformanceAlert,
  ProductTrendRow,
} from '@/types/bi';

export function PerformancePage() {
  const {
    activeAnalysisDatasets,
    dateRange,
    computedMetrics,
    filteredRecords,
    businessProfile,
  } = useWorkspace();

  const currency = businessProfile.currency;

  const [thresholds, setThresholds] = useState<MonitoringThresholds>(
    DEFAULT_MONITORING_THRESHOLDS
  );
  const [showThresholdEditor, setShowThresholdEditor] = useState(false);
  const [severityFilter, setSeverityFilter] = useState<'all' | AlertSeverity>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | AlertCategory>('all');
  const [inspectedAlert, setInspectedAlert] = useState<PerformanceAlert | null>(null);
  const [popOutSection, setPopOutSection] = useState<
    'alerts' | 'revenue_ma' | 'inventory' | 'historical' | 'products' | 'categories' | null
  >(null);

  const report = useMemo(
    () =>
      analyzeBusinessPerformance(
        activeAnalysisDatasets,
        dateRange,
        computedMetrics,
        thresholds,
        currency
      ),
    [activeAnalysisDatasets, dateRange, computedMetrics, thresholds, currency]
  );

  const categories = useMemo(
    () => buildCategoryBreakdown(filteredRecords),
    [filteredRecords]
  );

  const filteredAlerts = useMemo(
    () =>
      report.alerts.filter((a) => {
        if (severityFilter !== 'all' && a.severity !== severityFilter) return false;
        if (categoryFilter !== 'all' && a.category !== categoryFilter) return false;
        return true;
      }),
    [report.alerts, severityFilter, categoryFilter]
  );

  const historicalColumns: TableColumn<HistoricalPeriodRow>[] = [
    {
      key: 'period',
      header: 'Period',
      sortValue: (r) => r.period,
      render: (r) => <span className="font-semibold text-slate-900">{r.label}</span>,
    },
    {
      key: 'revenue',
      header: 'Revenue',
      align: 'right',
      sortValue: (r) => r.revenue,
      render: (r) => formatCurrency(r.revenue, currency),
    },
    {
      key: 'ma',
      header: `${thresholds.movingAverageWindow}-Mo Moving Avg`,
      align: 'right',
      sortValue: (r) => r.revenueMovingAvg ?? -1,
      render: (r) =>
        r.revenueMovingAvg !== null ? formatCurrency(r.revenueMovingAvg, currency) : 'N/A',
    },
    {
      key: 'margin',
      header: 'Gross Margin',
      align: 'right',
      sortValue: (r) => r.grossMarginPct ?? -999,
      render: (r) => (r.grossMarginPct !== null ? `${r.grossMarginPct.toFixed(1)}%` : 'N/A'),
    },
    {
      key: 'opex',
      header: 'OpEx',
      align: 'right',
      sortValue: (r) => r.operatingExpenses,
      render: (r) => formatCurrency(r.operatingExpenses, currency),
    },
    {
      key: 'zscore',
      header: 'Rev Z-Score / IQR',
      align: 'right',
      sortValue: (r) => Math.abs(r.revenueZScore ?? 0),
      render: (r) => (
        <div className="flex items-center justify-end gap-1.5">
          <span className="font-mono text-xs">
            {r.revenueZScore !== null ? `${r.revenueZScore}σ` : 'N/A'}
          </span>
          {r.isRevenueIqrOutlier && <Badge tone="warning">IQR Outlier</Badge>}
        </div>
      ),
    },
  ];

  const productTrendColumns: TableColumn<ProductTrendRow>[] = [
    {
      key: 'product',
      header: 'Product',
      sortValue: (r) => r.productName,
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900">{r.productName}</p>
          <p className="text-xs text-slate-500">{r.category}</p>
        </div>
      ),
    },
    {
      key: 'latest',
      header: 'Latest Period',
      align: 'right',
      sortValue: (r) => r.latestRevenue,
      render: (r) => formatCurrency(r.latestRevenue, currency),
    },
    {
      key: 'prior',
      header: 'Prior Period',
      align: 'right',
      sortValue: (r) => r.priorRevenue,
      render: (r) => formatCurrency(r.priorRevenue, currency),
    },
    {
      key: 'change',
      header: 'Sales Change',
      align: 'right',
      sortValue: (r) => r.changePct ?? -9999,
      render: (r) =>
        r.changePct === null ? (
          <span className="text-xs text-slate-400">N/A</span>
        ) : (
          <Badge tone={r.changePct < -thresholds.productDeclinePct ? 'danger' : r.changePct >= 0 ? 'success' : 'neutral'}>
            {formatDeltaPercent(r.changePct)}
          </Badge>
        ),
    },
    {
      key: 'margin',
      header: 'Margin %',
      align: 'right',
      sortValue: (r) => r.grossMarginPct,
      render: (r) => `${r.grossMarginPct.toFixed(1)}%`,
    },
    {
      key: 'status',
      header: 'Watch Status',
      sortValue: (r) => r.status,
      render: (r) => (
        <Badge
          tone={
            r.status === 'declining'
              ? 'danger'
              : r.status === 'low_margin'
                ? 'warning'
                : 'success'
          }
        >
          {r.status === 'declining'
            ? 'Declining Sales'
            : r.status === 'low_margin'
              ? 'Low Margin'
              : 'Healthy'}
        </Badge>
      ),
    },
  ];

  const categoryColumns: TableColumn<CategoryBreakdownPoint>[] = [
    {
      key: 'category',
      header: 'Category',
      sortValue: (r) => r.category,
      render: (r) => <span className="font-semibold text-slate-900">{r.category}</span>,
    },
    {
      key: 'revenue',
      header: 'Revenue',
      align: 'right',
      sortValue: (r) => r.revenue,
      render: (r) => formatCurrency(r.revenue, currency),
    },
    {
      key: 'grossProfit',
      header: 'Gross Profit',
      align: 'right',
      sortValue: (r) => r.grossProfit,
      render: (r) => formatCurrency(r.grossProfit, currency),
    },
    {
      key: 'margin',
      header: 'Margin %',
      align: 'right',
      sortValue: (r) => r.marginPct,
      render: (r) => (
        <Badge tone={r.marginPct >= 45 ? 'success' : 'neutral'}>{r.marginPct.toFixed(1)}%</Badge>
      ),
    },
    {
      key: 'share',
      header: 'Share',
      align: 'right',
      sortValue: (r) => r.sharePct,
      render: (r) => `${r.sharePct.toFixed(1)}%`,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Business Performance Monitoring"
        description="Statistical anomaly detection (Moving Averages, % Changes, Z-Score, IQR) and period-over-period performance tracking."
        badge={
          activeAnalysisDatasets.length > 0 ? (
            <Badge tone="brand">{report.totalPeriods} Period(s) Analyzed</Badge>
          ) : undefined
        }
        actions={
          <Button
            variant="outline"
            size="sm"
            leftIcon={<SlidersHorizontal className="h-4 w-4" />}
            onClick={() => setShowThresholdEditor((prev) => !prev)}
          >
            {showThresholdEditor ? 'Hide Thresholds' : 'Configure Thresholds'}
          </Button>
        }
      />

      {activeAnalysisDatasets.length === 0 ? (
        <EmptyDatasetState />
      ) : (
        <>
          {/* Configurable Anomaly & Alert Thresholds */}
          {showThresholdEditor && (
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Configurable Monitoring &amp; Anomaly Thresholds</CardTitle>
                  <CardDescription>
                    Adjust sensitivity so normal seasonal fluctuations are not falsely labeled as anomalies.
                  </CardDescription>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                  onClick={() => setThresholds(DEFAULT_MONITORING_THRESHOLDS)}
                >
                  Reset Defaults
                </Button>
              </CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Input
                  label="Moving Average Window (Months)"
                  type="number"
                  min={2}
                  max={12}
                  value={thresholds.movingAverageWindow}
                  onChange={(e) =>
                    setThresholds((p) => ({
                      ...p,
                      movingAverageWindow: Math.max(2, Number(e.target.value) || 3),
                    }))
                  }
                />
                <Input
                  label="Z-Score Threshold (σ)"
                  type="number"
                  min={1}
                  max={4}
                  step={0.1}
                  value={thresholds.zScoreThreshold}
                  onChange={(e) =>
                    setThresholds((p) => ({
                      ...p,
                      zScoreThreshold: Math.max(1, Number(e.target.value) || 2),
                    }))
                  }
                />
                <Input
                  label="IQR Multiplier"
                  type="number"
                  min={1}
                  max={3}
                  step={0.1}
                  value={thresholds.iqrMultiplier}
                  onChange={(e) =>
                    setThresholds((p) => ({
                      ...p,
                      iqrMultiplier: Math.max(1, Number(e.target.value) || 1.5),
                    }))
                  }
                />
                <Input
                  label="Revenue Change Alert (%)"
                  type="number"
                  min={5}
                  max={80}
                  value={thresholds.revenueChangePct}
                  onChange={(e) =>
                    setThresholds((p) => ({
                      ...p,
                      revenueChangePct: Math.max(1, Number(e.target.value) || 15),
                    }))
                  }
                />
                <Input
                  label="Margin Drop Alert (pts)"
                  type="number"
                  min={0.5}
                  max={30}
                  step={0.5}
                  value={thresholds.marginDropPts}
                  onChange={(e) =>
                    setThresholds((p) => ({
                      ...p,
                      marginDropPts: Math.max(0.5, Number(e.target.value) || 3),
                    }))
                  }
                />
                <Input
                  label="Expense Spike Alert (%)"
                  type="number"
                  min={5}
                  max={80}
                  value={thresholds.expenseSpikePct}
                  onChange={(e) =>
                    setThresholds((p) => ({
                      ...p,
                      expenseSpikePct: Math.max(1, Number(e.target.value) || 15),
                    }))
                  }
                />
                <Input
                  label="Inventory Change Alert (%)"
                  type="number"
                  min={5}
                  max={100}
                  value={thresholds.inventoryChangePct}
                  onChange={(e) =>
                    setThresholds((p) => ({
                      ...p,
                      inventoryChangePct: Math.max(1, Number(e.target.value) || 20),
                    }))
                  }
                />
                <Input
                  label="Product Decline Alert (%)"
                  type="number"
                  min={5}
                  max={80}
                  value={thresholds.productDeclinePct}
                  onChange={(e) =>
                    setThresholds((p) => ({
                      ...p,
                      productDeclinePct: Math.max(1, Number(e.target.value) || 15),
                    }))
                  }
                />
              </CardContent>
            </Card>
          )}

          {!report.hasEnoughHistoryForComparison && (
            <AlertBanner
              tone="info"
              title="Limited Period History"
              description="At least 2 monthly periods are required for period-over-period monitoring, and at least 4 periods are required for Z-score and IQR anomaly detection."
            />
          )}

          {/* Important KPI Changes */}
          <section className="space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-600">
              Current vs. Previous Period KPI Highlights
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
              {report.kpiHighlights.map((kpi) => (
                <Card key={kpi.metricId} padding="sm">
                  <p className="text-xs font-medium text-slate-500">{kpi.metricName}</p>
                  <p className="mt-1 text-lg font-bold text-slate-900">{kpi.currentFormatted}</p>
                  <div className="mt-2 flex items-center justify-between text-[11px]">
                    <span className="text-slate-500">Prev: {kpi.previousFormatted}</span>
                    {kpi.deltaPct !== null && (
                      <Badge
                        tone={
                          kpi.isSignificant
                            ? kpi.deltaPct >= 0
                              ? 'success'
                              : 'warning'
                            : 'neutral'
                        }
                      >
                        {formatDeltaPercent(kpi.deltaPct)}
                      </Badge>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          </section>

          {/* Performance Alerts Feed */}
          <Card>
            <CardHeader>
              <div>
                <CardTitle className="flex items-center gap-2">
                  <ShieldAlert className="h-4 w-4 text-[var(--bi-brand-primary)]" />
                  Performance Alerts ({filteredAlerts.length})
                </CardTitle>
                <CardDescription>
                  Explainable alerts backed by statistical thresholds and observed data
                </CardDescription>
              </div>
              <div className="flex flex-wrap gap-2">
                <Select
                  aria-label="Filter alerts by severity"
                  value={severityFilter}
                  onChange={(e) => setSeverityFilter(e.target.value as 'all' | AlertSeverity)}
                  options={[
                    { label: 'All Severities', value: 'all' },
                    { label: 'Critical', value: 'critical' },
                    { label: 'Warning', value: 'warning' },
                    { label: 'Positive', value: 'positive' },
                  ]}
                />
                <Select
                  aria-label="Filter alerts by category"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value as 'all' | AlertCategory)}
                  options={[
                    { label: 'All Categories', value: 'all' },
                    { label: 'Revenue', value: 'revenue' },
                    { label: 'Margins', value: 'margin' },
                    { label: 'Expenses', value: 'expense' },
                    { label: 'Products', value: 'product' },
                    { label: 'Inventory', value: 'inventory' },
                    { label: 'KPIs', value: 'kpi' },
                  ]}
                />
                <PopOutButton
                  iconOnly
                  onClick={() => setPopOutSection('alerts')}
                  ariaLabel="Pop out Performance Alerts"
                />
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {filteredAlerts.length === 0 ? (
                <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                  <div>
                    <p className="font-semibold">No performance anomalies triggered</p>
                    <p className="text-xs opacity-90">
                      Observed fluctuations are within your configured moving-average, percentage, Z-score ({thresholds.zScoreThreshold}σ), and IQR ({thresholds.iqrMultiplier}x) bounds.
                    </p>
                  </div>
                </div>
              ) : (
                filteredAlerts.map((alert) => {
                  const tone =
                    alert.severity === 'critical'
                      ? 'danger'
                      : alert.severity === 'warning'
                        ? 'warning'
                        : alert.severity === 'positive'
                          ? 'success'
                          : 'neutral';
                  return (
                    <div
                      key={alert.id}
                      className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:flex-row sm:items-start sm:justify-between"
                    >
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge tone={tone}>{alert.severity.toUpperCase()}</Badge>
                          <span className="text-sm font-semibold text-slate-900">
                            {alert.metricName}
                          </span>
                          <span className="text-xs text-slate-500">• {alert.timePeriod}</span>
                        </div>
                        <p className="text-sm text-slate-700">{alert.reason}</p>
                        <div className="flex flex-wrap gap-4 text-xs text-slate-600">
                          <span>
                            Observed: <strong className="text-slate-900">{alert.observedValue}</strong>
                          </span>
                          <span>
                            Comparison: <strong className="text-slate-900">{alert.comparisonValue}</strong>
                          </span>
                          <span>Method: {alert.supportingData.method}</span>
                        </div>
                      </div>

                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setInspectedAlert(alert)}
                      >
                        Supporting Data
                      </Button>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>

          {/* Historical Comparison Chart & Inventory Chart */}
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <TrendingUp className="h-4 w-4 text-[var(--bi-brand-primary)]" />
                    Historical Revenue vs. {thresholds.movingAverageWindow}-Period Moving Average
                  </CardTitle>
                  <CardDescription>
                    Tracks observed revenue against rolling baseline and operating expenses
                  </CardDescription>
                </div>
                <PopOutButton
                  iconOnly
                  onClick={() => setPopOutSection('revenue_ma')}
                  ariaLabel="Pop out Historical Revenue Chart"
                />
              </CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={report.historicalRows}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
                    <YAxis
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      tickFormatter={(v: number) => formatCurrency(v, currency, true)}
                    />
                    <Tooltip
                      formatter={(val) =>
                        typeof val === 'number' ? formatCurrency(val, currency) : String(val)
                      }
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar dataKey="revenue" name="Observed Revenue" fill="#254de4" radius={[4, 4, 0, 0]} />
                    <Line
                      type="monotone"
                      dataKey="revenueMovingAvg"
                      name={`${thresholds.movingAverageWindow}-Mo Moving Avg`}
                      stroke="#059669"
                      strokeWidth={2.5}
                      dot={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="operatingExpenses"
                      name="Operating Expenses"
                      stroke="#f59e0b"
                      strokeWidth={2}
                      dot={false}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Inventory Valuation Monitoring</CardTitle>
                  <CardDescription>
                    Detects unusual inventory build-up or depletion across periods
                  </CardDescription>
                </div>
                <PopOutButton
                  iconOnly
                  onClick={() => setPopOutSection('inventory')}
                  ariaLabel="Pop out Inventory Valuation Chart"
                />
              </CardHeader>
              <CardContent className="h-72">
                {report.inventorySeries.length === 0 ? (
                  <div className="flex h-full items-center justify-center text-sm text-slate-500">
                    N/A — Upload Balance Sheets or Inventory Records to monitor inventory changes.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={report.inventorySeries}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
                      <YAxis
                        tick={{ fontSize: 11, fill: '#64748b' }}
                        tickFormatter={(v: number) => formatCurrency(v, currency, true)}
                      />
                      <Tooltip
                        formatter={(val) =>
                          typeof val === 'number' ? formatCurrency(val, currency) : String(val)
                        }
                      />
                      <Area
                        type="monotone"
                        dataKey="inventoryValue"
                        name="Inventory Value"
                        stroke="#0ea5e9"
                        fill="#e0f2fe"
                        strokeWidth={2.5}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Historical Periods Table */}
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Historical Period-by-Period Comparison</CardTitle>
                <CardDescription>
                  Sortable monthly ledger with trailing moving average, Z-score, and IQR outlier flags
                </CardDescription>
              </div>
              <PopOutButton
                iconOnly
                onClick={() => setPopOutSection('historical')}
                ariaLabel="Pop out Historical Period Comparison"
              />
            </CardHeader>
            <CardContent>
              <DataTable
                columns={historicalColumns}
                data={report.historicalRows}
                rowKey={(r) => r.period}
                initialSortKey="period"
                initialSortDirection="desc"
              />
            </CardContent>
          </Card>

          {/* Product Watchlist & Category Profitability */}
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Product Trends &amp; Declining Sales Watchlist</CardTitle>
                  <CardDescription>
                    Identifies products with declining sales or margins below {thresholds.lowProductMarginPct}%
                  </CardDescription>
                </div>
                <PopOutButton
                  iconOnly
                  onClick={() => setPopOutSection('products')}
                  ariaLabel="Pop out Product Trends Watchlist"
                />
              </CardHeader>
              <CardContent>
                <DataTable
                  columns={productTrendColumns}
                  data={report.productTrends}
                  rowKey={(r) => r.productName}
                  emptyTitle="No product sales trends available"
                  emptyDescription="Requires product_name and revenue data."
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Category Profitability</CardTitle>
                  <CardDescription>Revenue, margin, and share breakdown by category</CardDescription>
                </div>
                <PopOutButton
                  iconOnly
                  onClick={() => setPopOutSection('categories')}
                  ariaLabel="Pop out Category Profitability"
                />
              </CardHeader>
              <CardContent>
                <DataTable
                  columns={categoryColumns}
                  data={categories}
                  rowKey={(r) => r.category}
                />
              </CardContent>
            </Card>
          </div>
        </>
      )}

      {/* Alert Supporting Data Modal */}
      <Modal
        isOpen={Boolean(inspectedAlert)}
        onClose={() => setInspectedAlert(null)}
        title={inspectedAlert?.metricName ?? 'Alert Details'}
        description={inspectedAlert?.timePeriod}
        footer={
          <Button variant="primary" size="sm" onClick={() => setInspectedAlert(null)}>
            Close
          </Button>
        }
      >
        {inspectedAlert && (
          <div className="space-y-4 text-sm">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-600" />
              <span className="font-semibold text-slate-900">{inspectedAlert.reason}</span>
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
              <div>
                <p className="text-slate-500">Observed Value</p>
                <p className="mt-0.5 text-base font-bold text-slate-900">
                  {inspectedAlert.observedValue}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Comparison Value</p>
                <p className="mt-0.5 text-base font-semibold text-slate-800">
                  {inspectedAlert.comparisonValue}
                </p>
              </div>
            </div>

            <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-3.5 text-xs text-slate-700">
              <p>
                <strong>Statistical Method:</strong> {inspectedAlert.supportingData.method}
              </p>
              <p>
                <strong>Sample Size:</strong> {inspectedAlert.supportingData.sampleCount} period(s)
              </p>
              {inspectedAlert.supportingData.zScore !== null && (
                <p>
                  <strong>Z-Score:</strong> {inspectedAlert.supportingData.zScore}σ
                </p>
              )}
              {inspectedAlert.supportingData.iqrBounds && (
                <p>
                  <strong>IQR Fence Bounds:</strong> {inspectedAlert.supportingData.iqrBounds}
                </p>
              )}
              {inspectedAlert.supportingData.movingAverage && (
                <p>
                  <strong>Moving Average Baseline:</strong>{' '}
                  {inspectedAlert.supportingData.movingAverage}
                </p>
              )}
              <p className="text-slate-500">{inspectedAlert.supportingData.dataNote}</p>
            </div>
          </div>
        )}
      </Modal>

      <FeaturePopOutModal
        isOpen={popOutSection !== null}
        onClose={() => setPopOutSection(null)}
        title={
          popOutSection === 'alerts'
            ? `Performance Alerts (${filteredAlerts.length})`
            : popOutSection === 'revenue_ma'
              ? `Historical Revenue vs. ${thresholds.movingAverageWindow}-Period Moving Average`
              : popOutSection === 'inventory'
                ? 'Inventory Valuation Monitoring'
                : popOutSection === 'historical'
                  ? 'Historical Period-by-Period Comparison'
                  : popOutSection === 'products'
                    ? 'Product Trends & Declining Sales Watchlist'
                    : 'Category Profitability'
        }
        popoutPath="/performance"
      >
        {popOutSection === 'alerts' && (
          <div className="space-y-2.5">
            {filteredAlerts.length === 0 ? (
              <p className="text-sm text-slate-600">No performance anomalies triggered.</p>
            ) : (
              filteredAlerts.map((alert) => (
                <div
                  key={`pop-${alert.id}`}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">{alert.metricName}</span>
                    <span className="font-mono font-bold text-slate-900">{alert.observedValue}</span>
                  </div>
                  <p className="mt-1 text-slate-700">{alert.reason}</p>
                </div>
              ))
            )}
          </div>
        )}
        {popOutSection === 'revenue_ma' && (
          <div className="h-[60vh] min-h-[360px]">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={report.historicalRows}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} tickFormatter={(v: number) => formatCurrency(v, currency, true)} />
                <Tooltip formatter={(val) => (typeof val === 'number' ? formatCurrency(val, currency) : String(val))} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="revenue" name="Observed Revenue" fill="#254de4" radius={[4, 4, 0, 0]} />
                <Line type="monotone" dataKey="revenueMovingAvg" name={`${thresholds.movingAverageWindow}-Mo Moving Avg`} stroke="#059669" strokeWidth={2.5} dot={false} />
                <Line type="monotone" dataKey="operatingExpenses" name="Operating Expenses" stroke="#f59e0b" strokeWidth={2} dot={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        )}
        {popOutSection === 'inventory' && (
          report.inventorySeries.length === 0 ? (
            <p className="text-sm text-slate-500">N/A — Upload Balance Sheets or Inventory Records.</p>
          ) : (
            <div className="h-[60vh] min-h-[360px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={report.inventorySeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} tickFormatter={(v: number) => formatCurrency(v, currency, true)} />
                  <Tooltip formatter={(val) => (typeof val === 'number' ? formatCurrency(val, currency) : String(val))} />
                  <Area type="monotone" dataKey="inventoryValue" name="Inventory Value" stroke="#0ea5e9" fill="#e0f2fe" strokeWidth={2.5} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )
        )}
        {popOutSection === 'historical' && (
          <DataTable columns={historicalColumns} data={report.historicalRows} rowKey={(r) => `pop-${r.period}`} initialSortKey="period" initialSortDirection="desc" />
        )}
        {popOutSection === 'products' && (
          <DataTable columns={productTrendColumns} data={report.productTrends} rowKey={(r) => `pop-${r.productName}`} />
        )}
        {popOutSection === 'categories' && (
          <DataTable columns={categoryColumns} data={categories} rowKey={(r) => `pop-${r.category}`} />
        )}
      </FeaturePopOutModal>
    </div>
  );
}
