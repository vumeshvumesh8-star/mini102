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
  ShieldAlert,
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
  Modal,
  Select,
  type TableColumn,
} from '@/components/ui';
import { useWorkspace } from '@/context/useWorkspace';
import { getFeatureTranslations } from '@/i18n/featureTranslations';
import { getChartSeriesLabels } from '@/i18n/metricTranslations';
import { formatCurrency, formatDeltaPercent } from '@/lib/formatters';
import type {
  AlertCategory,
  AlertSeverity,
  CategoryBreakdownPoint,
  PerformanceAlert,
} from '@/types/bi';

export function PerformancePage() {
  const {
    activeAnalysisDatasets,
    dateRange,
    computedMetrics,
    filteredRecords,
    businessProfile,
    workspacePreferences,
  } = useWorkspace();
  const ft = getFeatureTranslations(workspacePreferences.language).performance;
  const charts = getChartSeriesLabels(workspacePreferences.language);

  const currency = businessProfile.currency;
  const thresholds = DEFAULT_MONITORING_THRESHOLDS;

  const [severityFilter, setSeverityFilter] = useState<'all' | AlertSeverity>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | AlertCategory>('all');
  const [inspectedAlert, setInspectedAlert] = useState<PerformanceAlert | null>(null);
  const [popOutSection, setPopOutSection] = useState<
    'alerts' | 'revenue_ma' | 'inventory' | 'categories' | null
  >(null);
  const [activeTab, setActiveTab] = useState<'alerts' | 'charts' | 'categories'>('alerts');

  const report = useMemo(
    () =>
      analyzeBusinessPerformance(
        activeAnalysisDatasets,
        dateRange,
        computedMetrics,
        thresholds,
        currency,
        workspacePreferences.language
      ),
    [
      activeAnalysisDatasets,
      dateRange,
      computedMetrics,
      thresholds,
      currency,
      workspacePreferences.language,
    ]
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

  const severityLabelMap: Record<AlertSeverity, string> = {
    critical: ft.severityCritical,
    warning: ft.severityWarning,
    positive: ft.severityPositive,
    info: ft.severityInfo,
  };

  const categoryColumns: TableColumn<CategoryBreakdownPoint>[] = [
    {
      key: 'category',
      header: ft.colCategory,
      sortValue: (r) => r.category,
      render: (r) => <span className="font-semibold text-slate-900">{r.category}</span>,
    },
    {
      key: 'revenue',
      header: charts.revenue,
      align: 'right',
      sortValue: (r) => r.revenue,
      render: (r) => formatCurrency(r.revenue, currency),
    },
    {
      key: 'grossProfit',
      header: charts.grossProfit,
      align: 'right',
      sortValue: (r) => r.grossProfit,
      render: (r) => formatCurrency(r.grossProfit, currency),
    },
    {
      key: 'margin',
      header: ft.colMarginPct,
      align: 'right',
      sortValue: (r) => r.marginPct,
      render: (r) => (
        <Badge tone={r.marginPct >= 45 ? 'success' : 'neutral'}>{r.marginPct.toFixed(1)}%</Badge>
      ),
    },
    {
      key: 'share',
      header: ft.colShare,
      align: 'right',
      sortValue: (r) => r.sharePct,
      render: (r) => `${r.sharePct.toFixed(1)}%`,
    },
  ];

  return (
    <div
      data-testid="performance-no-scroll-shell"
      className="flex flex-col gap-2.5 lg:h-full lg:min-h-0 lg:overflow-hidden"
    >
      <div className="shrink-0">
        <PageHeader
          compact
          hidePopOut
          title={ft.title}
          description=""
          badge={
            activeAnalysisDatasets.length > 0 ? (
              <Badge tone="brand">
                {report.totalPeriods} {ft.periodsAnalyzedSuffix}
              </Badge>
            ) : undefined
          }
        />
      </div>

      {activeAnalysisDatasets.length === 0 ? (
        <div className="min-h-0 flex-1 overflow-y-auto">
          <EmptyDatasetState />
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-2 lg:overflow-hidden">
          <FrameTabs
            ariaLabel={ft.title}
            activeTab={activeTab}
            onChange={setActiveTab}
            tabs={[
              { id: 'alerts', label: `${ft.alertsTitle} (${filteredAlerts.length})` },
              { id: 'charts', label: ft.chartsTabLabel },
              { id: 'categories', label: ft.categoriesTitle },
            ]}
          />

          {activeTab === 'alerts' && (
            <div className="flex min-h-0 flex-1 flex-col gap-2 lg:overflow-hidden">
              <div className="grid shrink-0 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
                {report.kpiHighlights.map((kpi) => (
                  <Card key={kpi.metricId} padding="sm" className="p-2.5">
                    <p className="truncate text-[11px] font-medium text-slate-500">{kpi.metricName}</p>
                    <p className="mt-0.5 text-base font-bold text-slate-900">{kpi.currentFormatted}</p>
                    <div className="mt-1 flex items-center justify-between text-[10px]">
                      <span className="text-slate-500">
                        {ft.prevLabel} {kpi.previousFormatted}
                      </span>
                      {kpi.deltaPct !== null && (
                        <Badge tone={kpi.isSignificant ? (kpi.deltaPct >= 0 ? 'success' : 'warning') : 'neutral'}>
                          {formatDeltaPercent(kpi.deltaPct)}
                        </Badge>
                      )}
                    </div>
                  </Card>
                ))}
              </div>

              <Card padding="sm" className="flex min-h-0 flex-1 flex-col overflow-hidden">
                <CardHeader className="mb-2 shrink-0">
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => setPopOutSection('alerts')}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setPopOutSection('alerts');
                      }
                    }}
                    aria-label={ft.popOutAlertsAria}
                    className="cursor-pointer rounded-lg p-1 transition-colors hover:bg-slate-50"
                  >
                    <CardTitle className="flex items-center gap-2 text-sm">
                      <ShieldAlert className="h-4 w-4 text-[var(--bi-brand-primary)]" />
                      {ft.alertsShortTitle} ({filteredAlerts.length})
                    </CardTitle>
                    <CardDescription className="text-xs">
                      {ft.alertsExplainSubtitle}
                    </CardDescription>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Select
                      aria-label={ft.filterSeverityAria}
                      value={severityFilter}
                      onChange={(e) => setSeverityFilter(e.target.value as 'all' | AlertSeverity)}
                      options={[
                        { label: ft.allSeveritiesOption, value: 'all' },
                        { label: ft.severityCritical, value: 'critical' },
                        { label: ft.severityWarning, value: 'warning' },
                        { label: ft.severityPositive, value: 'positive' },
                      ]}
                    />
                    <Select
                      aria-label={ft.filterCategoryAria}
                      value={categoryFilter}
                      onChange={(e) => setCategoryFilter(e.target.value as 'all' | AlertCategory)}
                      options={[
                        { label: ft.allCategoriesOption, value: 'all' },
                        { label: ft.catRevenue, value: 'revenue' },
                        { label: ft.catMargins, value: 'margin' },
                        { label: ft.catExpenses, value: 'expense' },
                        { label: ft.catProducts, value: 'product' },
                        { label: ft.catInventory, value: 'inventory' },
                        { label: ft.catKpis, value: 'kpi' },
                      ]}
                    />
                  </div>
                </CardHeader>
                <CardContent className="min-h-0 flex-1 space-y-2 overflow-hidden">
                  {filteredAlerts.length === 0 ? (
                    <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                      <p className="font-semibold">{ft.noAnomaliesBounds}</p>
                    </div>
                  ) : (
                    filteredAlerts.slice(0, 4).map((alert) => {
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
                          className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Badge tone={tone}>
                                {severityLabelMap[alert.severity].toUpperCase()}
                              </Badge>
                              <span className="text-xs font-semibold text-slate-900">{alert.metricName}</span>
                              <span className="text-[11px] text-slate-500">• {alert.timePeriod}</span>
                            </div>
                            <p className="mt-0.5 truncate text-xs text-slate-700">{alert.reason}</p>
                          </div>
                          <Button variant="outline" size="sm" onClick={() => setInspectedAlert(alert)}>
                            {ft.supportingDataBtn}
                          </Button>
                        </div>
                      );
                    })
                  )}
                </CardContent>
              </Card>
            </div>
          )}

          {activeTab === 'charts' && (
            <div className="grid min-h-0 flex-1 gap-4 lg:grid-cols-2 lg:overflow-hidden">
              <Card padding="sm" className="flex min-h-0 flex-col">
                <CardHeader className="mb-1 shrink-0">
                  <div>
                    <CardTitle className="flex items-center gap-2 text-sm">
                      <TrendingUp className="h-4 w-4 text-[var(--bi-brand-primary)]" />
                      {ft.revenueMaTitle} ({thresholds.movingAverageWindow})
                    </CardTitle>
                    <CardDescription className="text-[11px]">
                      {charts.revenue} • {charts.rollingAvg} • {charts.operatingExpenses}
                    </CardDescription>
                  </div>
                </CardHeader>
                <CardContent
                  role="button"
                  tabIndex={0}
                  onClick={() => setPopOutSection('revenue_ma')}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setPopOutSection('revenue_ma');
                    }
                  }}
                  aria-label={ft.popOutRevenueAria}
                  className="min-h-[220px] flex-1 cursor-pointer rounded-xl transition-all hover:ring-2 hover:ring-[var(--bi-brand-primary)]/30"
                >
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
                      <Legend wrapperStyle={{ fontSize: '11px' }} />
                      <Bar dataKey="revenue" name={charts.revenue} fill="#254de4" radius={[4, 4, 0, 0]} />
                      <Line type="monotone" dataKey="revenueMovingAvg" name={charts.rollingAvg} stroke="#059669" strokeWidth={2.5} dot={false} />
                      <Line type="monotone" dataKey="operatingExpenses" name={charts.operatingExpenses} stroke="#f59e0b" strokeWidth={2} dot={false} />
                    </ComposedChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              <Card padding="sm" className="flex min-h-0 flex-col">
                <CardHeader className="mb-1 shrink-0">
                  <div>
                    <CardTitle className="text-sm">{ft.inventoryTitle}</CardTitle>
                    <CardDescription className="text-[11px]">{charts.inventoryValue}</CardDescription>
                  </div>
                </CardHeader>
                <CardContent
                  role="button"
                  tabIndex={0}
                  onClick={() => setPopOutSection('inventory')}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setPopOutSection('inventory');
                    }
                  }}
                  aria-label={ft.popOutInventoryAria}
                  className="min-h-[220px] flex-1 cursor-pointer rounded-xl transition-all hover:ring-2 hover:ring-[var(--bi-brand-primary)]/30"
                >
                  {report.inventorySeries.length === 0 ? (
                    <div className="flex h-full items-center justify-center text-sm text-slate-500">
                      {ft.inventoryEmptyNote}
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={report.inventorySeries}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
                        <YAxis tick={{ fontSize: 11, fill: '#64748b' }} tickFormatter={(v: number) => formatCurrency(v, currency, true)} />
                        <Tooltip formatter={(val) => (typeof val === 'number' ? formatCurrency(val, currency) : String(val))} />
                        <Area type="monotone" dataKey="inventoryValue" name={charts.inventoryValue} stroke="#0ea5e9" fill="#e0f2fe" strokeWidth={2.5} />
                      </AreaChart>
                    </ResponsiveContainer>
                  )}
                </CardContent>
              </Card>
            </div>
          )}

          {activeTab === 'categories' && (
            <Card padding="sm" className="flex min-h-0 flex-1 flex-col overflow-hidden">
              <CardHeader className="mb-2 shrink-0">
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setPopOutSection('categories')}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setPopOutSection('categories');
                    }
                  }}
                  aria-label={`${ft.popOutCategoriesPrefix} ${ft.categoriesTitle}`}
                  className="cursor-pointer rounded-lg p-1 transition-colors hover:bg-slate-50"
                >
                  <CardTitle>{ft.categoriesTitle}</CardTitle>
                  <CardDescription>{charts.revenue} • {charts.grossMargin}</CardDescription>
                </div>
              </CardHeader>
              <CardContent className="min-h-0 flex-1 overflow-y-auto">
                <DataTable
                  columns={categoryColumns}
                  data={categories.slice(0, 8)}
                  rowKey={(r) => r.category}
                />
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* Alert Supporting Data Modal */}
      <Modal
        isOpen={Boolean(inspectedAlert)}
        onClose={() => setInspectedAlert(null)}
        title={inspectedAlert?.metricName ?? ft.alertDetailsTitle}
        description={inspectedAlert?.timePeriod}
        footer={
          <Button variant="primary" size="sm" onClick={() => setInspectedAlert(null)}>
            {ft.closeBtn}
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
                <p className="text-slate-500">{ft.observedValueLabel}</p>
                <p className="mt-0.5 text-base font-bold text-slate-900">
                  {inspectedAlert.observedValue}
                </p>
              </div>
              <div>
                <p className="text-slate-500">{ft.comparisonValueLabel}</p>
                <p className="mt-0.5 text-base font-semibold text-slate-800">
                  {inspectedAlert.comparisonValue}
                </p>
              </div>
            </div>

            <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-3.5 text-xs text-slate-700">
              <p>
                <strong>{ft.statMethodLabel}</strong> {inspectedAlert.supportingData.method}
              </p>
              <p>
                <strong>{ft.sampleSizeLabel}</strong> {inspectedAlert.supportingData.sampleCount}{' '}
                {ft.periodsUnitLabel}
              </p>
              {inspectedAlert.supportingData.zScore !== null && (
                <p>
                  <strong>{ft.zScoreLabel}</strong> {inspectedAlert.supportingData.zScore}σ
                </p>
              )}
              {inspectedAlert.supportingData.iqrBounds && (
                <p>
                  <strong>{ft.iqrBoundsLabel}</strong> {inspectedAlert.supportingData.iqrBounds}
                </p>
              )}
              {inspectedAlert.supportingData.movingAverage && (
                <p>
                  <strong>{ft.maBaselineLabel}</strong>{' '}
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
            ? `${ft.alertsShortTitle} (${filteredAlerts.length})`
            : popOutSection === 'revenue_ma'
              ? `${ft.revenueMaTitle} (${thresholds.movingAverageWindow})`
              : popOutSection === 'inventory'
                ? ft.inventoryTitle
                : ft.categoriesTitle
        }
        popoutPath="/performance"
      >
        {popOutSection === 'alerts' && (
          <div className="space-y-2.5">
            {filteredAlerts.length === 0 ? (
              <p className="text-sm text-slate-600">{ft.noAnomaliesShort}</p>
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
                <Bar dataKey="revenue" name={charts.revenue} fill="#254de4" radius={[4, 4, 0, 0]} />
                <Line type="monotone" dataKey="revenueMovingAvg" name={charts.rollingAvg} stroke="#059669" strokeWidth={2.5} dot={false} />
                <Line type="monotone" dataKey="operatingExpenses" name={charts.operatingExpenses} stroke="#f59e0b" strokeWidth={2} dot={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        )}
        {popOutSection === 'inventory' && (
          report.inventorySeries.length === 0 ? (
            <p className="text-sm text-slate-500">{ft.inventoryEmptyNote}</p>
          ) : (
            <div className="h-[60vh] min-h-[360px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={report.inventorySeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} tickFormatter={(v: number) => formatCurrency(v, currency, true)} />
                  <Tooltip formatter={(val) => (typeof val === 'number' ? formatCurrency(val, currency) : String(val))} />
                  <Area type="monotone" dataKey="inventoryValue" name={charts.inventoryValue} stroke="#0ea5e9" fill="#e0f2fe" strokeWidth={2.5} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )
        )}
        {popOutSection === 'categories' && (
          <DataTable columns={categoryColumns} data={categories} rowKey={(r) => `pop-${r.category}`} />
        )}
      </FeaturePopOutModal>
    </div>
  );
}
