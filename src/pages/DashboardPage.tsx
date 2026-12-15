import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  PolarAngleAxis,
  RadialBar,
  RadialBarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Bot,
  Coins,
  Info,
  Lightbulb,
  Maximize2,
  PieChart as PieChartIcon,
  RotateCcw,
  Search,
  ShoppingCart,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  buildCategoryBreakdown,
  buildCustomerPerformance,
  buildDeterministicInsights,
  buildGranularTimeSeries,
  buildInventoryPerformance,
  buildProductPerformance,
  type TimeGranularity,
} from '@/analytics/chartDataBuilder';
import { extractFinancialInputsFromDatasets } from '@/analytics/inputExtractor';
import { computeAll25Metrics } from '@/analytics/metricEngine';
import { EmptyDatasetState } from '@/components/dashboard/EmptyDatasetState';
import { MetricExplainModal } from '@/components/dashboard/MetricExplainModal';
import { QuickDataSheetUpload } from '@/components/upload/QuickDataSheetUpload';
import { PeriodComparisonPanel } from '@/components/dashboard/PeriodComparisonPanel';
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
  Input,
  PopOutButton,
  Select,
  type TableColumn,
} from '@/components/ui';
import { useWorkspace } from '@/context/useWorkspace';
import { getTranslations } from '@/i18n/translations';
import {
  formatCurrency,
  formatDeltaPercent,
  formatDisplayDate,
  formatMetricValue,
} from '@/lib/formatters';
import type { BusinessRecord, MetricDomain, MetricResult } from '@/types/bi';

const CATEGORY_TAB_IDS: Array<MetricDomain | 'all'> = [
  'financial_performance',
  'profitability',
  'liquidity_health',
  'operational_sales',
  'advanced_analytics',
  'all',
];

const PIE_COLORS = ['#254de4', '#0ea5e9', '#10b981', '#f59e0b', '#6366f1', '#64748b'];

export function DashboardPage() {
  const {
    businessProfile,
    updateBusinessProfile,
    currencyConversion,
    updateCurrencyConversion,
    workspacePreferences,
    activeDataset,
    activeAnalysisDatasets,
    dateRange,
    clvAssumptions,
    filteredRecords,
    computedMetrics,
    openRightAiPanel,
  } = useWorkspace();

  const [activeCategoryTab, setActiveCategoryTab] = useState<MetricDomain | 'all'>(
    'financial_performance'
  );
  const [granularity, setGranularity] = useState<TimeGranularity>('monthly');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [productFilter, setProductFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [inspectedMetric, setInspectedMetric] = useState<MetricResult | null>(null);
  const [popOutChart, setPopOutChart] = useState<
    | 'financial_circle'
    | 'margin_circle'
    | 'product_circle'
    | 'overview_line'
    | 'key_metrics'
    | 'recent_insights'
    | 'revenue_trend'
    | 'profit_trend'
    | 'ebitda_trend'
    | 'comparison'
    | 'sales_by_product'
    | 'sales_by_category'
    | 'customer_perf'
    | 'inventory_perf'
    | 'recent_activity'
    | null
  >(null);
  const [circleMode, setCircleMode] = useState<'product' | 'category'>('product');

  const t = getTranslations(workspacePreferences.language);
  const currency = businessProfile.currency;
  const granularityLabel = t.dashboard[granularity];

  const availableCategories = useMemo(() => {
    const set = new Set<string>();
    for (const r of filteredRecords) {
      if (r.category?.trim()) set.add(r.category.trim());
    }
    return Array.from(set).sort();
  }, [filteredRecords]);

  const availableProducts = useMemo(() => {
    const set = new Set<string>();
    for (const r of filteredRecords) {
      if (r.product_name?.trim()) set.add(r.product_name.trim());
    }
    return Array.from(set).sort();
  }, [filteredRecords]);

  const hasLocalSegmentFilter =
    categoryFilter !== 'all' || productFilter !== 'all';

  const scopedSalesRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return filteredRecords.filter((r) => {
      if (categoryFilter !== 'all' && (r.category?.trim() || '') !== categoryFilter) {
        return false;
      }
      if (productFilter !== 'all' && (r.product_name?.trim() || '') !== productFilter) {
        return false;
      }
      if (q) {
        const hay = `${r.product_name ?? ''} ${r.category ?? ''} ${r.order_id ?? ''} ${r.customer_id ?? ''} ${r.record_date}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [filteredRecords, categoryFilter, productFilter, searchQuery]);

  // Recompute KPIs dynamically when Product or Category filter narrows sales records
  const dashboardMetrics = useMemo(() => {
    if (!hasLocalSegmentFilter && !searchQuery.trim()) {
      return computedMetrics;
    }
    const baseSalesDs = activeAnalysisDatasets.find(
      (d) => d.datasetType === 'sales_transactions'
    );
    if (!baseSalesDs) return computedMetrics;

    const slicedDs = {
      ...baseSalesDs,
      records: scopedSalesRecords,
    };
    const { current, previous } = extractFinancialInputsFromDatasets([slicedDs], dateRange);
    return computeAll25Metrics(current, previous, clvAssumptions);
  }, [
    hasLocalSegmentFilter,
    searchQuery,
    computedMetrics,
    activeAnalysisDatasets,
    scopedSalesRecords,
    dateRange,
    clvAssumptions,
  ]);

  const visibleKpis = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return dashboardMetrics.filter((m) => {
      if (activeCategoryTab !== 'all' && m.domain !== activeCategoryTab) return false;
      if (
        q &&
        !hasLocalSegmentFilter &&
        !m.name.toLowerCase().includes(q) &&
        !m.description.toLowerCase().includes(q)
      ) {
        // Keep KPI cards visible if search matches records or KPI text
        const matchesAnyRecord = scopedSalesRecords.length > 0;
        return matchesAnyRecord;
      }
      return true;
    });
  }, [
    dashboardMetrics,
    activeCategoryTab,
    searchQuery,
    hasLocalSegmentFilter,
    scopedSalesRecords.length,
  ]);

  const incomeStatementRows = useMemo(
    () =>
      hasLocalSegmentFilter
        ? []
        : activeAnalysisDatasets
            .filter((d) => d.datasetType === 'income_statements')
            .flatMap((d) => d.importedRows),
    [activeAnalysisDatasets, hasLocalSegmentFilter]
  );

  const productRows = useMemo(
    () =>
      activeAnalysisDatasets
        .filter((d) => d.datasetType === 'products')
        .flatMap((d) => d.importedRows),
    [activeAnalysisDatasets]
  );

  const customerRows = useMemo(
    () =>
      activeAnalysisDatasets
        .filter((d) => d.datasetType === 'customers')
        .flatMap((d) => d.importedRows),
    [activeAnalysisDatasets]
  );

  const periodSeries = useMemo(
    () => buildGranularTimeSeries(scopedSalesRecords, incomeStatementRows, granularity),
    [scopedSalesRecords, incomeStatementRows, granularity]
  );

  const hasExplicitEbitdaSeries = useMemo(
    () => periodSeries.some((p) => p.hasExplicitEbitda && p.ebitdaValue !== null),
    [periodSeries]
  );

  const categoryBreakdown = useMemo(
    () => buildCategoryBreakdown(scopedSalesRecords, productRows),
    [scopedSalesRecords, productRows]
  );

  const productPerformance = useMemo(
    () => buildProductPerformance(scopedSalesRecords, 8, productRows),
    [scopedSalesRecords, productRows]
  );

  const customerPerformance = useMemo(
    () => buildCustomerPerformance(scopedSalesRecords, customerRows, 8),
    [scopedSalesRecords, customerRows]
  );

  const inventoryPerformance = useMemo(
    () => buildInventoryPerformance(scopedSalesRecords, activeAnalysisDatasets),
    [scopedSalesRecords, activeAnalysisDatasets]
  );

  const insights = buildDeterministicInsights(
    dashboardMetrics,
    categoryBreakdown,
    productPerformance,
    currency
  );

  const sparklineHeroCards = useMemo(() => {
    const rev = dashboardMetrics.find((m) => m.id === 'revenue');
    const net = dashboardMetrics.find((m) => m.id === 'net_profit');
    const gross = dashboardMetrics.find((m) => m.id === 'gross_profit');
    const profitMetric = net?.status === 'computed' ? net : gross ?? net;
    const growth = dashboardMetrics.find((m) => m.id === 'sales_growth_rate');
    const ebitda = dashboardMetrics.find((m) => m.id === 'ebitda');

    return [
      {
        key: 'revenue',
        title: t.dashboard.heroTotalRevenue,
        metric: rev,
        color: '#10b981',
        dataKey: 'revenue' as const,
        iconBg: 'bg-amber-500/15 text-amber-400',
        Icon: Coins,
      },
      {
        key: 'profit',
        title:
          profitMetric?.id === 'gross_profit'
            ? t.dashboard.heroGrossProfit
            : t.dashboard.heroTotalProfit,
        metric: profitMetric,
        color: '#38bdf8',
        dataKey: 'netProfit' as const,
        iconBg: 'bg-sky-500/15 text-sky-400',
        Icon: BarChart3,
      },
      {
        key: 'growth',
        title: t.dashboard.heroSalesGrowth,
        metric: growth,
        color: '#8b5cf6',
        dataKey: 'revenue' as const,
        iconBg: 'bg-purple-500/15 text-purple-400',
        Icon: ShoppingCart,
      },
      {
        key: 'ebitda',
        title: t.dashboard.heroEbitda,
        metric: ebitda,
        color: '#f59e0b',
        dataKey: 'grossProfit' as const,
        iconBg: 'bg-indigo-500/15 text-indigo-400',
        Icon: Activity,
      },
    ];
  }, [dashboardMetrics, t.dashboard]);

  const keySummaryMetrics = useMemo(() => {
    const targetIds = [
      'gross_profit_margin',
      'net_profit_margin',
      'current_ratio',
      'quick_ratio',
      'return_on_equity',
      'cash_conversion_cycle',
    ];
    return targetIds
      .map((id) => dashboardMetrics.find((m) => m.id === id))
      .filter((m): m is MetricResult => Boolean(m));
  }, [dashboardMetrics]);

  const overviewCircleSlices = useMemo(() => {
    if (circleMode === 'category') {
      return categoryBreakdown.slice(0, 4).map((c, idx) => ({
        name: c.category,
        value: c.revenue,
        sharePct: c.sharePct,
        fill: PIE_COLORS[idx % PIE_COLORS.length],
      }));
    }
    const totalProdRev = productPerformance.reduce((sum, p) => sum + Math.max(0, p.revenue), 0);
    return productPerformance.slice(0, 4).map((p, idx) => ({
      name: p.productName,
      value: Math.max(0, p.revenue),
      sharePct: totalProdRev > 0 ? (Math.max(0, p.revenue) / totalProdRev) * 100 : 0,
      fill: PIE_COLORS[idx % PIE_COLORS.length],
    }));
  }, [circleMode, categoryBreakdown, productPerformance]);

  // Real calculated data for Circular / Radial Graph Design cards
  const circularCostProfitData = (() => {
    const rev = dashboardMetrics.find((m) => m.id === 'revenue');
    const cogs = dashboardMetrics.find((m) => m.id === 'cogs');
    const gp = dashboardMetrics.find((m) => m.id === 'gross_profit');
    const ebitda = dashboardMetrics.find((m) => m.id === 'ebitda');

    const slices: Array<{ name: string; value: number; fill: string }> = [];
    if (cogs?.status === 'computed' && cogs.value !== null && cogs.value > 0) {
      slices.push({ name: 'COGS', value: cogs.value, fill: '#64748b' });
    }
    if (gp?.status === 'computed' && gp.value !== null && gp.value > 0) {
      slices.push({ name: 'Gross Profit', value: gp.value, fill: '#10b981' });
    } else if (rev?.status === 'computed' && rev.value !== null && rev.value > 0 && slices.length === 0) {
      slices.push({ name: 'Revenue', value: rev.value, fill: '#254de4' });
    }
    if (ebitda?.status === 'computed' && ebitda.value !== null && ebitda.value > 0) {
      slices.push({ name: 'EBITDA', value: ebitda.value, fill: '#6366f1' });
    }
    return {
      totalRevenueFormatted:
        rev?.status === 'computed'
          ? formatMetricValue(rev.value, rev.unit, currency, workspacePreferences.metrics)
          : 'N/A',
      slices,
    };
  })();

  const circularMarginRings = useMemo(() => {
    const ids = [
      { id: 'gross_profit_margin', name: 'Gross Margin', fill: '#254de4' },
      { id: 'ebitda_margin', name: 'EBITDA Margin', fill: '#6366f1' },
      { id: 'operating_profit_margin', name: 'Operating Margin', fill: '#0ea5e9' },
      { id: 'net_profit_margin', name: 'Net Margin', fill: '#10b981' },
    ];
    return ids
      .map((item) => {
        const m = dashboardMetrics.find((x) => x.id === item.id);
        if (!m || m.status !== 'computed' || m.value === null) return null;
        return {
          name: item.name,
          rawPct: m.value,
          value: Math.max(0, Math.min(100, Math.abs(m.value))),
          fill: item.fill,
        };
      })
      .filter((x): x is { name: string; rawPct: number; value: number; fill: string } => x !== null);
  }, [dashboardMetrics]);

  const recentActivity = useMemo(
    () =>
      [...scopedSalesRecords]
        .sort((a, b) => b.record_date.localeCompare(a.record_date))
        .slice(0, 25),
    [scopedSalesRecords]
  );

  const activityColumns: TableColumn<BusinessRecord>[] = [
    {
      key: 'date',
      header: t.dashboard.colDate,
      sortValue: (row) => row.record_date,
      render: (row) => (
        <span className="font-mono text-xs text-slate-600">
          {formatDisplayDate(row.record_date, workspacePreferences.dateFormat)}
        </span>
      ),
    },
    {
      key: 'order',
      header: t.dashboard.colOrderProduct,
      sortValue: (row) => row.product_name || row.order_id || '',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-900">{row.product_name || row.order_id || 'Entry'}</p>
          {row.order_id && <p className="text-xs text-slate-500">{row.order_id}</p>}
        </div>
      ),
    },
    {
      key: 'category',
      header: t.dashboard.colCategory,
      sortValue: (row) => row.category || '',
      render: (row) => <span className="text-slate-600">{row.category || '—'}</span>,
    },
    {
      key: 'revenue',
      header: t.dashboard.colRevenue,
      align: 'right',
      sortValue: (row) => row.revenue ?? -1,
      render: (row) => (
        <span className="font-semibold text-slate-900">
          {typeof row.revenue === 'number' ? formatCurrency(row.revenue, currency) : 'N/A'}
        </span>
      ),
    },
    {
      key: 'status',
      header: t.dashboard.colStatus,
      sortValue: (row) => row.order_status || '',
      render: (row) => {
        const status = row.order_status || 'recorded';
        const tone =
          status === 'completed'
            ? 'success'
            : status === 'returned' || status === 'cancelled'
              ? 'danger'
              : 'neutral';
        return <Badge tone={tone}>{status}</Badge>;
      },
    },
  ];

  function resetLocalFilters() {
    setCategoryFilter('all');
    setProductFilter('all');
    setSearchQuery('');
    setGranularity('monthly');
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.dashboard.title}
        description={
          activeDataset
            ? `${t.dashboard.subtitle} (${activeAnalysisDatasets.length > 1 ? `${activeAnalysisDatasets.length} ${t.aiPanel.datasetsSuffix}` : activeDataset.name} • ${scopedSalesRecords.length})`
            : t.dashboard.subtitle
        }
        badge={
          activeDataset ? (
            <Badge tone="success">{t.dashboard.userDatasetBadge}</Badge>
          ) : (
            <Badge tone="neutral">{t.dashboard.noDatasetBadge}</Badge>
          )
        }
        actions={
          <>
            <div
              role="group"
              aria-label="Revenue currency switch"
              className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs"
            >
              <button
                type="button"
                onClick={() => updateBusinessProfile({ currency: 'INR' })}
                className={[
                  'cursor-pointer rounded-md px-2.5 py-1 font-semibold transition-colors',
                  currency === 'INR'
                    ? 'bg-[var(--bi-brand-primary)] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900',
                ].join(' ')}
              >
                ₹ INR
              </button>
              <button
                type="button"
                onClick={() => updateBusinessProfile({ currency: 'USD' })}
                className={[
                  'cursor-pointer rounded-md px-2.5 py-1 font-semibold transition-colors',
                  currency === 'USD'
                    ? 'bg-[var(--bi-brand-primary)] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900',
                ].join(' ')}
              >
                $ USD
              </button>
              <span className="hidden h-4 w-px bg-slate-200 sm:inline-block" aria-hidden="true" />
              <label htmlFor="dash-source-currency" className="sr-only">
                Sheet base currency
              </label>
              <select
                id="dash-source-currency"
                title="Original currency of your uploaded sheet"
                value={currencyConversion.sourceCurrency}
                onChange={(e) =>
                  updateCurrencyConversion({
                    sourceCurrency: e.target.value as 'INR' | 'USD',
                    enabled: true,
                  })
                }
                className="cursor-pointer bg-transparent px-1.5 py-0.5 text-[11px] font-medium text-slate-600 focus:outline-none"
              >
                <option value="INR">Base: ₹ INR</option>
                <option value="USD">Base: $ USD</option>
              </select>
              {currencyConversion.sourceCurrency !== currency && (
                <label
                  className="flex items-center gap-1 pr-1.5 text-[11px] text-slate-600"
                  title="USD to INR conversion rate"
                >
                  <span>1$=₹</span>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    step={0.5}
                    aria-label="USD to INR rate"
                    value={currencyConversion.usdToInrRate}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (Number.isFinite(val) && val > 0) {
                        updateCurrencyConversion({ enabled: true, usdToInrRate: val });
                      }
                    }}
                    className="w-12 rounded border border-slate-200 bg-white px-1 py-0.5 text-[11px] font-semibold text-slate-800"
                  />
                </label>
              )}
            </div>
            <QuickDataSheetUpload variant="button" buttonLabel={t.emptyState.uploadCsv} />
            <Link to="/calculations">
              <Button variant="outline" size="sm">
                {t.dashboard.formulaDocs}
              </Button>
            </Link>
            <Button
              type="button"
              variant="primary"
              size="sm"
              leftIcon={<Bot className="h-4 w-4" />}
              onClick={openRightAiPanel}
            >
              {t.dashboard.askAiAssistant}
            </Button>
          </>
        }
      />

      {activeAnalysisDatasets.length === 0 ? (
        <EmptyDatasetState />
      ) : (
        <>
          {/* Reference Row 1: 4 Hero Sparkline KPI Cards */}
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {sparklineHeroCards.map((card) => {
              const Icon = card.Icon;
              const m = card.metric;
              const valueStr =
                m && m.status === 'computed'
                  ? formatMetricValue(m.value, m.unit, currency, workspacePreferences.metrics)
                  : 'N/A';
              const delta = m?.deltaPct ?? null;
              const isPos = delta !== null ? delta >= 0 : true;
              const gradId = `spark-${card.key}`;

              return (
                <button
                  key={card.key}
                  type="button"
                  onClick={() => m && setInspectedMetric(m)}
                  className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-[var(--bi-shadow-sm)] transition-all hover:border-[var(--bi-brand-primary)]"
                >
                  <div className="relative z-10 flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                      <span
                        className={`flex h-7 w-7 items-center justify-center rounded-lg ${card.iconBg}`}
                      >
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      {card.title}
                    </span>
                    <Info
                      className="h-3.5 w-3.5 text-slate-400 opacity-0 transition-opacity group-hover:opacity-100"
                      aria-hidden="true"
                    />
                  </div>

                  <div className="relative z-10 mt-3 flex items-end justify-between gap-2">
                    <div>
                      <p className="text-2xl font-bold tracking-tight text-slate-900">{valueStr}</p>
                      {delta !== null ? (
                        <span
                          className={[
                            'mt-1 inline-flex items-center gap-0.5 text-xs font-semibold',
                            isPos ? 'text-emerald-500' : 'text-red-500',
                          ].join(' ')}
                        >
                          {isPos ? (
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          ) : (
                            <ArrowDownRight className="h-3.5 w-3.5" />
                          )}
                          {formatDeltaPercent(delta)}
                        </span>
                      ) : (
                        <span className="mt-1 block text-[11px] text-slate-500">
                          {m?.status === 'unavailable'
                            ? t.dashboard.missingInputs
                            : t.dashboard.currentPeriod}
                        </span>
                      )}
                    </div>

                    {periodSeries.length > 1 && (
                      <div className="h-12 w-24 shrink-0">
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart data={periodSeries}>
                            <defs>
                              <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor={card.color} stopOpacity={0.35} />
                                <stop offset="95%" stopColor={card.color} stopOpacity={0} />
                              </linearGradient>
                            </defs>
                            <Area
                              type="monotone"
                              dataKey={card.dataKey}
                              stroke={card.color}
                              strokeWidth={2}
                              fill={`url(#${gradId})`}
                              dot={false}
                              isAnimationActive={false}
                            />
                          </AreaChart>
                        </ResponsiveContainer>
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </section>

          {/* Reference Row 2: Business Performance Overview (7/8) + Circular Revenue Donut (4/5) */}
          <section className="grid gap-5 lg:grid-cols-12">
            <Card className="lg:col-span-7 xl:col-span-8">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-sky-400" aria-hidden="true" />
                  <div>
                    <CardTitle>{t.dashboard.overviewTitle}</CardTitle>
                    <CardDescription>
                      {t.dashboard.overviewSubtitle} ({granularityLabel})
                    </CardDescription>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    aria-label="Overview period granularity"
                    value={granularity}
                    onChange={(e) => setGranularity(e.target.value as TimeGranularity)}
                    className="h-8 cursor-pointer rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-800"
                  >
                    <option value="daily">{t.dashboard.daily}</option>
                    <option value="monthly">{t.dashboard.monthly}</option>
                    <option value="quarterly">{t.dashboard.quarterly}</option>
                    <option value="yearly">{t.dashboard.yearly}</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => setPopOutChart('overview_line')}
                    aria-label="Pop out Business Performance Overview"
                    title={t.common.popOut}
                    className="cursor-pointer rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                  >
                    <Maximize2 className="h-4 w-4" />
                  </button>
                </div>
              </CardHeader>
              <CardContent className="h-64">
                {periodSeries.length === 0 ? (
                  <div className="flex h-full items-center justify-center text-sm text-slate-500">
                    N/A — No period time-series records match current filters.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={periodSeries}>
                      <defs>
                        <linearGradient id="overviewRevFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.22} />
                          <stop offset="95%" stopColor="#38bdf8" stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="overviewProfFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#a855f7" stopOpacity={0.22} />
                          <stop offset="95%" stopColor="#a855f7" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                      <YAxis
                        tick={{ fontSize: 11, fill: '#94a3b8' }}
                        tickFormatter={(val: number) => formatCurrency(val, currency, true)}
                      />
                      <Tooltip
                        formatter={(val) =>
                          typeof val === 'number' ? formatCurrency(val, currency) : String(val)
                        }
                      />
                      <Legend wrapperStyle={{ fontSize: '12px' }} />
                      <Area
                        type="monotone"
                        dataKey="revenue"
                        name="Revenue"
                        stroke="#38bdf8"
                        strokeWidth={2.5}
                        fill="url(#overviewRevFill)"
                      />
                      <Area
                        type="monotone"
                        dataKey="netProfit"
                        name="Profit"
                        stroke="#a855f7"
                        strokeWidth={2.5}
                        fill="url(#overviewProfFill)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

            <Card className="lg:col-span-5 xl:col-span-4">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <PieChartIcon className="h-4 w-4 text-indigo-400" aria-hidden="true" />
                  <div>
                    <CardTitle>
                      {circleMode === 'product'
                        ? t.dashboard.revenueByProduct
                        : t.dashboard.revenueByCategory}
                    </CardTitle>
                    <CardDescription>{t.dashboard.circularDist}</CardDescription>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      setCircleMode((m) => (m === 'product' ? 'category' : 'product'))
                    }
                    className="cursor-pointer rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                  >
                    {circleMode === 'product'
                      ? t.dashboard.byCategory
                      : t.dashboard.byProduct}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPopOutChart('product_circle')}
                    aria-label="Pop out Revenue Circle"
                    title={t.common.popOut}
                    className="cursor-pointer rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                  >
                    <Maximize2 className="h-4 w-4" />
                  </button>
                </div>
              </CardHeader>
              <CardContent>
                {overviewCircleSlices.length === 0 ? (
                  <div className="flex h-60 items-center justify-center text-sm text-slate-500">
                    N/A — Insufficient product/category revenue data.
                  </div>
                ) : (
                  <div className="grid items-center gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                    <div className="relative h-48">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={overviewCircleSlices}
                            dataKey="value"
                            nameKey="name"
                            innerRadius={48}
                            outerRadius={74}
                            paddingAngle={3}
                            isAnimationActive={false}
                          >
                            {overviewCircleSlices.map((s) => (
                              <Cell key={s.name} fill={s.fill} />
                            ))}
                          </Pie>
                          <Tooltip
                            formatter={(val) =>
                              typeof val === 'number' ? formatCurrency(val, currency) : String(val)
                            }
                          />
                        </PieChart>
                      </ResponsiveContainer>
                      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                        <span className="text-xs font-bold text-slate-900">
                          {circularCostProfitData.totalRevenueFormatted}
                        </span>
                        <span className="text-[10px] text-slate-500">
                          {t.dashboard.totalRevenueCenter}
                        </span>
                      </div>
                    </div>

                    <ul className="space-y-2 text-xs">
                      {overviewCircleSlices.map((item) => (
                        <li key={item.name} className="flex items-center justify-between gap-2">
                          <span className="flex min-w-0 items-center gap-2 text-slate-700">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{ backgroundColor: item.fill }}
                            />
                            <span className="truncate font-medium">{item.name}</span>
                          </span>
                          <span className="shrink-0 font-semibold text-slate-900">
                            {item.sharePct.toFixed(1)}%
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </CardContent>
            </Card>
          </section>

          {/* Reference Row 3: Key Metrics Summary (7) + Recent Insights (5) */}
          <section className="grid gap-5 lg:grid-cols-12">
            <Card className="lg:col-span-7">
              <CardHeader>
                <div>
                  <CardTitle>{t.dashboard.keyMetricsTitle}</CardTitle>
                  <CardDescription>{t.dashboard.keyMetricsDesc}</CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <Link
                    to="/analytics"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--bi-brand-primary)] hover:underline"
                  >
                    {t.dashboard.viewAll} <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                  <PopOutButton
                    iconOnly
                    onClick={() => setPopOutChart('key_metrics')}
                    ariaLabel="Pop out Key Metrics"
                  />
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {keySummaryMetrics.map((m) => {
                    const isPos = m.deltaPct !== null ? m.deltaPct >= 0 : true;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setInspectedMetric(m)}
                        className="cursor-pointer rounded-xl border border-slate-200 bg-slate-50 p-3 text-left transition-colors hover:border-[var(--bi-brand-primary)]"
                      >
                        <p className="truncate text-[11px] font-medium text-slate-600">{m.name}</p>
                        <p className="mt-1 text-lg font-bold text-slate-900">
                          {m.status === 'computed'
                            ? formatMetricValue(
                                m.value,
                                m.unit,
                                currency,
                                workspacePreferences.metrics
                              )
                            : 'N/A'}
                        </p>
                        <p
                          className={[
                            'mt-0.5 text-[11px] font-semibold',
                            m.deltaPct === null
                              ? 'text-slate-500'
                              : isPos
                                ? 'text-emerald-500'
                                : 'text-red-500',
                          ].join(' ')}
                        >
                          {m.deltaPct !== null
                            ? formatDeltaPercent(m.deltaPct)
                            : t.dashboard.currentScope}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </CardContent>
            </Card>

            <Card className="lg:col-span-5">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Lightbulb className="h-4 w-4 text-amber-400" aria-hidden="true" />
                  <CardTitle>{t.dashboard.recentInsightsTitle}</CardTitle>
                </div>
                <div className="flex items-center gap-2">
                  <Link
                    to="/performance"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--bi-brand-primary)] hover:underline"
                  >
                    {t.dashboard.viewDetails} <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                  <PopOutButton
                    iconOnly
                    onClick={() => setPopOutChart('recent_insights')}
                    ariaLabel="Pop out Recent Insights"
                  />
                </div>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {insights.length === 0 ? (
                  <p className="text-xs text-slate-500">{t.dashboard.noInsightsShort}</p>
                ) : (
                  insights.slice(0, 3).map((ins) => (
                    <div
                      key={ins.title}
                      className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs"
                    >
                      <span
                        className={[
                          'mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold',
                          ins.tone === 'positive'
                            ? 'bg-emerald-500/15 text-emerald-400'
                            : ins.tone === 'warning'
                              ? 'bg-amber-500/15 text-amber-400'
                              : 'bg-sky-500/15 text-sky-400',
                        ].join(' ')}
                      >
                        !
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-slate-900">{ins.title}</p>
                        <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-600">
                          {ins.summary}
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </section>
          {/* Interactive Filter Bar */}
          <Card padding="sm">
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-slate-600">
                  {t.dashboard.periodGranularity}
                </span>
                <div className="grid grid-cols-3 rounded-lg border border-slate-200 bg-slate-50 p-1">
                  {(['monthly', 'quarterly', 'yearly'] as const).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setGranularity(g)}
                      className={[
                        'cursor-pointer rounded-md px-2 py-1.5 text-xs font-semibold transition-colors',
                        granularity === g
                          ? 'bg-[var(--bi-brand-primary)] text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900',
                      ].join(' ')}
                    >
                      {t.dashboard[g]}
                    </button>
                  ))}
                </div>
              </div>

              <Select
                label={t.dashboard.categoryFilter}
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                options={[
                  { label: t.dashboard.allCategories, value: 'all' },
                  ...availableCategories.map((c) => ({ label: c, value: c })),
                ]}
              />

              <Select
                label={t.dashboard.productFilter}
                value={productFilter}
                onChange={(e) => setProductFilter(e.target.value)}
                options={[
                  { label: t.dashboard.allProducts, value: 'all' },
                  ...availableProducts.map((p) => ({ label: p, value: p })),
                ]}
              />

              <Input
                label={t.dashboard.searchLabel}
                placeholder={t.dashboard.searchPlaceholder}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                leftIcon={<Search className="h-4 w-4" />}
              />

              <div className="flex items-end">
                <Button
                  variant="outline"
                  fullWidth
                  leftIcon={<RotateCcw className="h-4 w-4" />}
                  onClick={resetLocalFilters}
                >
                  {t.dashboard.resetFilters}
                </Button>
              </div>
            </div>
          </Card>

          {/* 5 Category Tabs + 25 Clickable KPI Cards */}
          <section aria-label="25 Business Metrics by Category" className="space-y-4">
            <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
              {CATEGORY_TAB_IDS.map((tabId) => (
                <button
                  key={tabId}
                  type="button"
                  onClick={() => setActiveCategoryTab(tabId)}
                  className={[
                    'cursor-pointer rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors',
                    activeCategoryTab === tabId
                      ? 'bg-[var(--bi-brand-primary)] text-white shadow-xs'
                      : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50',
                  ].join(' ')}
                >
                  {t.dashboard.tabs[tabId]}
                </button>
              ))}
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
              {visibleKpis.map((metric) => {
                const isPositiveDelta = (metric.deltaPct ?? 0) >= 0;
                return (
                  <button
                    key={metric.id}
                    type="button"
                    onClick={() => setInspectedMetric(metric)}
                    className="group flex cursor-pointer flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 text-left shadow-[var(--bi-shadow-sm)] transition-all hover:border-[var(--bi-brand-primary)] hover:shadow-md"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-[11px] font-medium text-slate-500">
                          #{metric.number} {t.dashboard.tabs[metric.domain]}
                        </span>
                        <Badge tone={metric.valueKind === 'actual' ? 'neutral' : 'warning'}>
                          {metric.valueKind === 'actual'
                            ? t.dashboard.actual
                            : t.dashboard.estimate}
                        </Badge>
                      </div>
                      <p className="mt-1.5 text-sm font-semibold text-slate-800 group-hover:text-[var(--bi-brand-primary)]">
                        {metric.name}
                      </p>
                      <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
                        {metric.status === 'computed'
                          ? formatMetricValue(
                              metric.value,
                              metric.unit,
                              currency,
                              workspacePreferences.metrics
                            )
                          : 'N/A'}
                      </p>
                      {workspacePreferences.metrics.showFormulasByDefault && (
                        <p className="mt-1 truncate font-mono text-[10px] text-slate-400">
                          {metric.formula}
                        </p>
                      )}
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px]">
                      {metric.status === 'unavailable' ? (
                        <span className="truncate text-amber-700" title={metric.unavailableReason}>
                          {workspacePreferences.metrics.showUnavailableReasons
                            ? `${t.dashboard.missingPrefix}: ${metric.missingFields[0] ?? 'inputs'}`
                            : t.dashboard.unavailable}
                        </span>
                      ) : metric.deltaPct !== null ? (
                        <span
                          className={[
                            'inline-flex items-center gap-0.5 font-semibold',
                            isPositiveDelta ? 'text-emerald-600' : 'text-red-600',
                          ].join(' ')}
                        >
                          {isPositiveDelta ? (
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          ) : (
                            <ArrowDownRight className="h-3.5 w-3.5" />
                          )}
                          {formatDeltaPercent(metric.deltaPct)}
                        </span>
                      ) : (
                        <span className="text-slate-400">{t.dashboard.singlePeriod}</span>
                      )}
                      <span className="inline-flex items-center gap-1 font-medium text-[var(--bi-brand-primary)]">
                        <Info className="h-3 w-3" />
                        {t.dashboard.explain}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Circular Graph Design Showcase (Donut & Radial Concentric Rings + Pop Out) */}
          <section className="grid gap-6 lg:grid-cols-3">
            {/* Circular 1: Financial Revenue vs Cost Split Circle */}
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>{t.dashboard.financialSplitTitle}</CardTitle>
                  <CardDescription>{t.dashboard.financialSplitDesc}</CardDescription>
                </div>
                <button
                  type="button"
                  onClick={() => setPopOutChart('financial_circle')}
                  aria-label="Pop out Financial Split Circle"
                  title={t.common.popOut}
                  className="cursor-pointer rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                >
                  <Maximize2 className="h-4 w-4" />
                </button>
              </CardHeader>
              <CardContent>
                {circularCostProfitData.slices.length === 0 ? (
                  <div className="flex h-56 items-center justify-center text-sm text-slate-500">
                    N/A — Insufficient financial components.
                  </div>
                ) : (
                  <div className="relative h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={circularCostProfitData.slices}
                          dataKey="value"
                          nameKey="name"
                          innerRadius={56}
                          outerRadius={84}
                          paddingAngle={3}
                        >
                          {circularCostProfitData.slices.map((s) => (
                            <Cell key={s.name} fill={s.fill} />
                          ))}
                        </Pie>
                        <Tooltip
                          formatter={(val) =>
                            typeof val === 'number' ? formatCurrency(val, currency) : String(val)
                          }
                        />
                        <Legend wrapperStyle={{ fontSize: '11px' }} />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center pb-6">
                      <span className="text-[10px] font-semibold uppercase text-slate-500">
                        Revenue
                      </span>
                      <span className="text-xs font-bold text-slate-900">
                        {circularCostProfitData.totalRevenueFormatted}
                      </span>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Circular 2: Profitability Margins Concentric Radial Rings */}
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>{t.dashboard.profitRingsTitle}</CardTitle>
                  <CardDescription>{t.dashboard.profitRingsDesc}</CardDescription>
                </div>
                <button
                  type="button"
                  onClick={() => setPopOutChart('margin_circle')}
                  aria-label="Pop out Profitability Circle Rings"
                  title={t.common.popOut}
                  className="cursor-pointer rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                >
                  <Maximize2 className="h-4 w-4" />
                </button>
              </CardHeader>
              <CardContent>
                {circularMarginRings.length === 0 ? (
                  <div className="flex h-56 items-center justify-center text-sm text-slate-500">
                    N/A — Margin inputs unavailable.
                  </div>
                ) : (
                  <div className="h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <RadialBarChart
                        cx="50%"
                        cy="50%"
                        innerRadius="25%"
                        outerRadius="92%"
                        barSize={12}
                        data={circularMarginRings}
                        startAngle={90}
                        endAngle={-270}
                      >
                        <PolarAngleAxis
                          type="number"
                          domain={[0, 100]}
                          angleAxisId={0}
                          tick={false}
                        />
                        <RadialBar
                          background
                          dataKey="value"
                          cornerRadius={8}
                          isAnimationActive={false}
                        />
                        <Tooltip
                          formatter={(_val, _name, item) => {
                            const payload = item?.payload as { rawPct?: number } | undefined;
                            return payload?.rawPct !== undefined
                              ? `${payload.rawPct.toFixed(1)}%`
                              : 'N/A';
                          }}
                        />
                        <Legend wrapperStyle={{ fontSize: '11px' }} />
                      </RadialBarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Circular 3: Product Revenue Circle Share */}
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>{t.dashboard.productShareTitle}</CardTitle>
                  <CardDescription>{t.dashboard.productShareDesc}</CardDescription>
                </div>
                <button
                  type="button"
                  onClick={() => setPopOutChart('product_circle')}
                  aria-label="Pop out Product Share Circle"
                  title={t.common.popOut}
                  className="cursor-pointer rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                >
                  <Maximize2 className="h-4 w-4" />
                </button>
              </CardHeader>
              <CardContent>
                {productPerformance.length === 0 ? (
                  <div className="flex h-56 items-center justify-center text-sm text-slate-500">
                    N/A — Requires mapped product_name data.
                  </div>
                ) : (
                  <div className="relative h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={productPerformance.slice(0, 6)}
                          dataKey="revenue"
                          nameKey="productName"
                          innerRadius={52}
                          outerRadius={82}
                          paddingAngle={2}
                        >
                          {productPerformance.slice(0, 6).map((p, idx) => (
                            <Cell
                              key={p.productName}
                              fill={PIE_COLORS[idx % PIE_COLORS.length]}
                            />
                          ))}
                        </Pie>
                        <Tooltip
                          formatter={(val) =>
                            typeof val === 'number' ? formatCurrency(val, currency) : String(val)
                          }
                        />
                        <Legend wrapperStyle={{ fontSize: '11px' }} />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center pb-6">
                      <span className="text-[10px] font-semibold uppercase text-slate-500">
                        {t.dashboard.productsCenter}
                      </span>
                      <span className="text-sm font-bold text-slate-900">
                        {productPerformance.length}
                      </span>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </section>

          {/* Charts Grid: 1. Revenue Trend & 2. Profit Trend */}
          <section className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>
                    {t.dashboard.revenueTrendTitle} ({granularityLabel})
                  </CardTitle>
                  <CardDescription>{t.dashboard.revenueTrendDesc}</CardDescription>
                </div>
                <PopOutButton
                  iconOnly
                  onClick={() => setPopOutChart('revenue_trend')}
                  ariaLabel="Pop out Revenue Trend"
                />
              </CardHeader>
              <CardContent className="h-72">
                {periodSeries.length === 0 ? (
                  <div className="flex h-full items-center justify-center text-sm text-slate-500">
                    N/A — No time-series revenue records match current filters.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={periodSeries}>
                      <defs>
                        <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#254de4" stopOpacity={0.2} />
                          <stop offset="95%" stopColor="#254de4" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
                      <YAxis
                        tick={{ fontSize: 11, fill: '#64748b' }}
                        tickFormatter={(val: number) => formatCurrency(val, currency, true)}
                      />
                      <Tooltip
                        formatter={(val) =>
                          typeof val === 'number' ? formatCurrency(val, currency) : String(val)
                        }
                      />
                      <Area
                        type="monotone"
                        dataKey="revenue"
                        name="Revenue"
                        stroke="#254de4"
                        strokeWidth={2.5}
                        fill="url(#revGrad)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div>
                  <CardTitle>
                    {t.dashboard.profitTrendTitle} ({granularityLabel})
                  </CardTitle>
                  <CardDescription>{t.dashboard.profitTrendDesc}</CardDescription>
                </div>
                <PopOutButton
                  iconOnly
                  onClick={() => setPopOutChart('profit_trend')}
                  ariaLabel="Pop out Profit Trend"
                />
              </CardHeader>
              <CardContent className="h-72">
                {periodSeries.length === 0 ? (
                  <div className="flex h-full items-center justify-center text-sm text-slate-500">
                    N/A — No profit time-series records match current filters.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={periodSeries}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
                      <YAxis
                        tick={{ fontSize: 11, fill: '#64748b' }}
                        tickFormatter={(val: number) => formatCurrency(val, currency, true)}
                      />
                      <Tooltip
                        formatter={(val) =>
                          typeof val === 'number' ? formatCurrency(val, currency) : String(val)
                        }
                      />
                      <Legend wrapperStyle={{ fontSize: '12px' }} />
                      <Line
                        type="monotone"
                        dataKey="grossProfit"
                        name="Gross Profit"
                        stroke="#0ea5e9"
                        strokeWidth={2}
                        dot={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="netProfit"
                        name="Net Profit"
                        stroke="#059669"
                        strokeWidth={2.5}
                        dot={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
          </section>

          {/* Charts Grid: 3. EBITDA Trend & 4. Monthly/Period Comparison */}
          <section className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>
                    {t.dashboard.ebitdaTrendTitle} ({granularityLabel})
                  </CardTitle>
                  <CardDescription>{t.dashboard.ebitdaTrendDesc}</CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  {!hasExplicitEbitdaSeries && <Badge tone="warning">N/A</Badge>}
                  <PopOutButton
                    iconOnly
                    onClick={() => setPopOutChart('ebitda_trend')}
                    ariaLabel="Pop out EBITDA Trend"
                  />
                </div>
              </CardHeader>
              <CardContent className="h-72">
                {!hasExplicitEbitdaSeries ? (
                  <div className="flex h-full flex-col items-center justify-center px-6 text-center text-sm text-slate-500">
                    <p className="font-semibold text-slate-700">N/A — Explicit D&amp;A Required</p>
                    <p className="mt-1 text-xs">
                      Upload an Income Statements dataset with Depreciation &amp; Amortization to plot EBITDA without fabrication.
                    </p>
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={periodSeries}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
                      <YAxis
                        tick={{ fontSize: 11, fill: '#64748b' }}
                        tickFormatter={(val: number) => formatCurrency(val, currency, true)}
                      />
                      <Tooltip
                        formatter={(val) =>
                          typeof val === 'number' ? formatCurrency(val, currency) : String(val)
                        }
                      />
                      <Area
                        type="monotone"
                        dataKey="ebitdaValue"
                        name="EBITDA"
                        stroke="#6366f1"
                        fill="#e0e7ff"
                        strokeWidth={2.5}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div>
                  <CardTitle>
                    {t.dashboard.comparisonTitle} ({granularityLabel})
                  </CardTitle>
                  <CardDescription>{t.dashboard.comparisonDesc}</CardDescription>
                </div>
                <PopOutButton
                  iconOnly
                  onClick={() => setPopOutChart('comparison')}
                  ariaLabel="Pop out Comparison Chart"
                />
              </CardHeader>
              <CardContent className="h-72">
                {periodSeries.length === 0 ? (
                  <div className="flex h-full items-center justify-center text-sm text-slate-500">
                    N/A — Insufficient data for comparison chart.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={periodSeries}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
                      <YAxis
                        tick={{ fontSize: 11, fill: '#64748b' }}
                        tickFormatter={(val: number) => formatCurrency(val, currency, true)}
                      />
                      <Tooltip
                        formatter={(val) =>
                          typeof val === 'number' ? formatCurrency(val, currency) : String(val)
                        }
                      />
                      <Legend wrapperStyle={{ fontSize: '12px' }} />
                      <Bar dataKey="revenue" name="Revenue" fill="#254de4" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="cogs" name="COGS" fill="#64748b" radius={[4, 4, 0, 0]} />
                      <Bar
                        dataKey="operatingExpenses"
                        name="OpEx"
                        fill="#f59e0b"
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
          </section>

          {/* Charts Grid: 5. Sales by Product & 6. Sales by Category */}
          <section className="grid gap-6 lg:grid-cols-5">
            <Card className="lg:col-span-3">
              <CardHeader>
                <div>
                  <CardTitle>{t.dashboard.salesByProductTitle}</CardTitle>
                  <CardDescription>{t.dashboard.salesByProductDesc}</CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <Link to="/performance">
                    <Button variant="ghost" size="sm" rightIcon={<ArrowRight className="h-3.5 w-3.5" />}>
                      {t.dashboard.deepDive}
                    </Button>
                  </Link>
                  <PopOutButton
                    iconOnly
                    onClick={() => setPopOutChart('sales_by_product')}
                    ariaLabel="Pop out Sales by Product"
                  />
                </div>
              </CardHeader>
              <CardContent className="h-72">
                {productPerformance.length === 0 ? (
                  <div className="flex h-full items-center justify-center text-sm text-slate-500">
                    N/A — Requires mapped product_name data.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={productPerformance} layout="vertical" margin={{ left: 20 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis
                        type="number"
                        tick={{ fontSize: 11, fill: '#64748b' }}
                        tickFormatter={(val: number) => formatCurrency(val, currency, true)}
                      />
                      <YAxis
                        type="category"
                        dataKey="productName"
                        width={145}
                        tick={{ fontSize: 11, fill: '#334155' }}
                      />
                      <Tooltip
                        formatter={(val) =>
                          typeof val === 'number' ? formatCurrency(val, currency) : String(val)
                        }
                      />
                      <Legend wrapperStyle={{ fontSize: '12px' }} />
                      <Bar dataKey="revenue" name="Revenue" fill="#254de4" radius={[0, 4, 4, 0]} />
                      <Bar
                        dataKey="grossProfit"
                        name="Gross Profit"
                        fill="#10b981"
                        radius={[0, 4, 4, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

            <Card className="lg:col-span-2">
              <CardHeader>
                <div>
                  <CardTitle>{t.dashboard.salesByCategoryTitle}</CardTitle>
                  <CardDescription>{t.dashboard.salesByCategoryDesc}</CardDescription>
                </div>
                <PopOutButton
                  iconOnly
                  onClick={() => setPopOutChart('sales_by_category')}
                  ariaLabel="Pop out Sales by Category"
                />
              </CardHeader>
              <CardContent>
                {categoryBreakdown.length === 0 ? (
                  <div className="flex h-64 items-center justify-center text-sm text-slate-500">
                    N/A — No category breakdown available.
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="h-48">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={categoryBreakdown}
                            dataKey="revenue"
                            nameKey="category"
                            innerRadius={45}
                            outerRadius={78}
                            paddingAngle={2}
                          >
                            {categoryBreakdown.map((entry, idx) => (
                              <Cell
                                key={entry.category}
                                fill={PIE_COLORS[idx % PIE_COLORS.length]}
                              />
                            ))}
                          </Pie>
                          <Tooltip
                            formatter={(val) =>
                              typeof val === 'number' ? formatCurrency(val, currency) : String(val)
                            }
                          />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <ul className="space-y-2 text-xs">
                      {categoryBreakdown.map((cat, idx) => (
                        <li key={cat.category} className="flex items-center justify-between">
                          <span className="flex items-center gap-2 text-slate-700">
                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                            />
                            <span className="font-medium">{cat.category}</span>
                          </span>
                          <span className="font-semibold text-slate-900">
                            {cat.sharePct.toFixed(1)}%
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </CardContent>
            </Card>
          </section>

          {/* Charts Grid: 7. Customer Performance & 8. Inventory Performance */}
          <section className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>{t.dashboard.customerPerfTitle}</CardTitle>
                  <CardDescription>{t.dashboard.customerPerfDesc}</CardDescription>
                </div>
                <PopOutButton
                  iconOnly
                  onClick={() => setPopOutChart('customer_perf')}
                  ariaLabel="Pop out Customer Performance"
                />
              </CardHeader>
              <CardContent className="h-72">
                {customerPerformance.length === 0 ? (
                  <div className="flex h-full items-center justify-center text-sm text-slate-500">
                    N/A — Requires customer_id or Customer Information dataset.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={customerPerformance}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="customerLabel" tick={{ fontSize: 11, fill: '#64748b' }} />
                      <YAxis
                        tick={{ fontSize: 11, fill: '#64748b' }}
                        tickFormatter={(val: number) => formatCurrency(val, currency, true)}
                      />
                      <Tooltip
                        formatter={(val, name) =>
                          name === 'Revenue' && typeof val === 'number'
                            ? formatCurrency(val, currency)
                            : String(val)
                        }
                      />
                      <Legend wrapperStyle={{ fontSize: '12px' }} />
                      <Bar dataKey="revenue" name="Revenue" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div>
                  <CardTitle>{t.dashboard.inventoryPerfTitle}</CardTitle>
                  <CardDescription>{t.dashboard.inventoryPerfDesc}</CardDescription>
                </div>
                <PopOutButton
                  iconOnly
                  onClick={() => setPopOutChart('inventory_perf')}
                  ariaLabel="Pop out Inventory Performance"
                />
              </CardHeader>
              <CardContent className="h-72">
                {inventoryPerformance.length === 0 ? (
                  <div className="flex h-full items-center justify-center text-sm text-slate-500">
                    N/A — Requires inventory_value or Inventory Records dataset.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={inventoryPerformance}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
                      <YAxis
                        tick={{ fontSize: 11, fill: '#64748b' }}
                        tickFormatter={(val: number) => formatCurrency(val, currency, true)}
                      />
                      <Tooltip
                        formatter={(val) =>
                          typeof val === 'number' ? formatCurrency(val, currency) : String(val)
                        }
                      />
                      <Bar
                        dataKey="inventoryValue"
                        name="Inventory Value"
                        fill="#10b981"
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
          </section>

          {/* Two-Period Interactive Comparison */}
          <PeriodComparisonPanel series={periodSeries} currency={currency} />

          {/* Sortable Recent Activity Table & Business Insights */}
          <section className="grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <div>
                  <CardTitle>{t.dashboard.recentActivityTitle}</CardTitle>
                  <CardDescription>{t.dashboard.recentActivityDesc}</CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <Link to="/data-upload">
                    <Button variant="ghost" size="sm">
                      {t.dashboard.manageData}
                    </Button>
                  </Link>
                  <PopOutButton
                    iconOnly
                    onClick={() => setPopOutChart('recent_activity')}
                    ariaLabel="Pop out Recent Activity"
                  />
                </div>
              </CardHeader>
              <CardContent>
                <DataTable
                  columns={activityColumns}
                  data={recentActivity}
                  rowKey={(row) => row.id}
                  initialSortKey="date"
                  initialSortDirection="desc"
                  caption="Sortable recent business transactions"
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Lightbulb className="h-4 w-4 text-amber-500" aria-hidden="true" />
                    {t.dashboard.businessInsightsTitle}
                  </CardTitle>
                  <CardDescription>{t.dashboard.businessInsightsDesc}</CardDescription>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {insights.length === 0 ? (
                  <p className="text-sm text-slate-500">
                    No insights available for the current filter slice.
                  </p>
                ) : (
                  insights.map((ins) => (
                    <div
                      key={ins.id}
                      className="rounded-xl border border-slate-200 bg-slate-50 p-3.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-slate-900">{ins.title}</p>
                        <Badge
                          tone={
                            ins.tone === 'positive'
                              ? 'success'
                              : ins.tone === 'warning'
                                ? 'warning'
                                : 'neutral'
                          }
                        >
                          {ins.tone}
                        </Badge>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-700">
                        {ins.summary}
                      </p>
                      <p className="mt-1.5 text-[11px] text-slate-500">
                        Evidence: {ins.evidence}
                      </p>
                    </div>
                  ))
                )}
                <div className="pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    fullWidth
                    leftIcon={<Sparkles className="h-3.5 w-3.5" />}
                    onClick={openRightAiPanel}
                  >
                    {t.dashboard.askAiExplainMore}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </section>
        </>
      )}

      <MetricExplainModal
        metric={inspectedMetric}
        currency={currency}
        onClose={() => setInspectedMetric(null)}
      />

      {/* Pop-Out Modal for All Dashboard Charts, Tables & Feature Cards */}
      <FeaturePopOutModal
        isOpen={popOutChart !== null}
        onClose={() => setPopOutChart(null)}
        title={
          (
            {
              overview_line: 'Business Performance Overview — Pop-Out View',
              financial_circle: 'Financial Split Circle — Pop-Out View',
              margin_circle: 'Profitability Circle Rings — Pop-Out View',
              product_circle: 'Revenue Share Circle — Pop-Out View',
              key_metrics: `${t.dashboard.keyMetricsTitle} — Pop-Out View`,
              recent_insights: `${t.dashboard.recentInsightsTitle} — Pop-Out View`,
              revenue_trend: `${t.dashboard.revenueTrendTitle} (${granularityLabel}) — Pop-Out View`,
              profit_trend: `${t.dashboard.profitTrendTitle} (${granularityLabel}) — Pop-Out View`,
              ebitda_trend: `${t.dashboard.ebitdaTrendTitle} (${granularityLabel}) — Pop-Out View`,
              comparison: `${t.dashboard.comparisonTitle} (${granularityLabel}) — Pop-Out View`,
              sales_by_product: `${t.dashboard.salesByProductTitle} — Pop-Out View`,
              sales_by_category: `${t.dashboard.salesByCategoryTitle} — Pop-Out View`,
              customer_perf: `${t.dashboard.customerPerfTitle} — Pop-Out View`,
              inventory_perf: `${t.dashboard.inventoryPerfTitle} — Pop-Out View`,
              recent_activity: `${t.dashboard.recentActivityTitle} — Pop-Out View`,
            } as const
          )[popOutChart ?? 'overview_line']
        }
        description="Enlarged interactive view computed from validated business records."
        popoutPath="/dashboard"
      >
        {(popOutChart === 'key_metrics' || popOutChart === 'recent_insights' || popOutChart === 'recent_activity') ? (
          <div>
            {popOutChart === 'key_metrics' && (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {keySummaryMetrics.map((m) => (
                  <button
                    key={`pop-${m.id}`}
                    type="button"
                    onClick={() => setInspectedMetric(m)}
                    className="cursor-pointer rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-left hover:border-[var(--bi-brand-primary)]"
                  >
                    <p className="text-xs font-medium text-slate-600">{m.name}</p>
                    <p className="mt-1 text-xl font-bold text-slate-900">
                      {m.status === 'computed'
                        ? formatMetricValue(m.value, m.unit, currency, workspacePreferences.metrics)
                        : 'N/A'}
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-slate-500">{m.formula}</p>
                  </button>
                ))}
              </div>
            )}
            {popOutChart === 'recent_insights' && (
              <div className="space-y-2.5">
                {insights.map((ins) => (
                  <div key={`pop-${ins.title}`} className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
                    <p className="font-semibold text-slate-900">{ins.title}</p>
                    <p className="mt-1 text-slate-600">{ins.summary}</p>
                  </div>
                ))}
              </div>
            )}
            {popOutChart === 'recent_activity' && (
              <DataTable
                columns={activityColumns}
                data={recentActivity}
                rowKey={(row) => `pop-${row.id}`}
                initialSortKey="date"
                initialSortDirection="desc"
              />
            )}
          </div>
        ) : (
          <div className="h-[58vh] min-h-[360px]">
            {popOutChart === 'overview_line' && periodSeries.length > 0 && (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={periodSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#94a3b8' }} />
                  <YAxis tick={{ fontSize: 12, fill: '#94a3b8' }} tickFormatter={(val: number) => formatCurrency(val, currency, true)} />
                  <Tooltip formatter={(val) => (typeof val === 'number' ? formatCurrency(val, currency) : String(val))} />
                  <Legend />
                  <Area type="monotone" dataKey="revenue" name="Revenue" stroke="#38bdf8" strokeWidth={2.5} fill="#38bdf822" />
                  <Area type="monotone" dataKey="netProfit" name="Profit" stroke="#a855f7" strokeWidth={2.5} fill="#a855f722" />
                </AreaChart>
              </ResponsiveContainer>
            )}
            {popOutChart === 'financial_circle' && circularCostProfitData.slices.length > 0 && (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={circularCostProfitData.slices} dataKey="value" nameKey="name" innerRadius={85} outerRadius={135} paddingAngle={3} label>
                    {circularCostProfitData.slices.map((s) => (
                      <Cell key={s.name} fill={s.fill} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(val) => (typeof val === 'number' ? formatCurrency(val, currency) : String(val))} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            )}
            {popOutChart === 'margin_circle' && circularMarginRings.length > 0 && (
              <ResponsiveContainer width="100%" height="100%">
                <RadialBarChart cx="50%" cy="50%" innerRadius="22%" outerRadius="95%" barSize={20} data={circularMarginRings} startAngle={90} endAngle={-270}>
                  <PolarAngleAxis type="number" domain={[0, 100]} angleAxisId={0} tick={false} />
                  <RadialBar background dataKey="value" cornerRadius={10} isAnimationActive={false} />
                  <Tooltip
                    formatter={(_val, _name, item) => {
                      const payload = item?.payload as { rawPct?: number } | undefined;
                      return payload?.rawPct !== undefined ? `${payload.rawPct.toFixed(1)}%` : 'N/A';
                    }}
                  />
                  <Legend />
                </RadialBarChart>
              </ResponsiveContainer>
            )}
            {popOutChart === 'product_circle' && productPerformance.length > 0 && (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={productPerformance.slice(0, 8)} dataKey="revenue" nameKey="productName" innerRadius={80} outerRadius={135} paddingAngle={2} label>
                    {productPerformance.slice(0, 8).map((p, idx) => (
                      <Cell key={p.productName} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(val) => (typeof val === 'number' ? formatCurrency(val, currency) : String(val))} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            )}
            {popOutChart === 'revenue_trend' && periodSeries.length > 0 && (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={periodSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 12, fill: '#64748b' }} tickFormatter={(val: number) => formatCurrency(val, currency, true)} />
                  <Tooltip formatter={(val) => (typeof val === 'number' ? formatCurrency(val, currency) : String(val))} />
                  <Area type="monotone" dataKey="revenue" name="Revenue" stroke="#254de4" strokeWidth={2.5} fill="#254de422" />
                </AreaChart>
              </ResponsiveContainer>
            )}
            {popOutChart === 'profit_trend' && periodSeries.length > 0 && (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={periodSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 12, fill: '#64748b' }} tickFormatter={(val: number) => formatCurrency(val, currency, true)} />
                  <Tooltip formatter={(val) => (typeof val === 'number' ? formatCurrency(val, currency) : String(val))} />
                  <Legend />
                  <Line type="monotone" dataKey="grossProfit" name="Gross Profit" stroke="#10b981" strokeWidth={2.5} dot={false} />
                  <Line type="monotone" dataKey="netProfit" name="Net Profit" stroke="#254de4" strokeWidth={2.5} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            )}
            {popOutChart === 'ebitda_trend' && hasExplicitEbitdaSeries && (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={periodSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 12, fill: '#64748b' }} tickFormatter={(val: number) => formatCurrency(val, currency, true)} />
                  <Tooltip formatter={(val) => (typeof val === 'number' ? formatCurrency(val, currency) : String(val))} />
                  <Area type="monotone" dataKey="ebitdaValue" name="EBITDA" stroke="#6366f1" fill="#e0e7ff" strokeWidth={2.5} />
                </AreaChart>
              </ResponsiveContainer>
            )}
            {popOutChart === 'comparison' && periodSeries.length > 0 && (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={periodSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 12, fill: '#64748b' }} tickFormatter={(val: number) => formatCurrency(val, currency, true)} />
                  <Tooltip formatter={(val) => (typeof val === 'number' ? formatCurrency(val, currency) : String(val))} />
                  <Legend />
                  <Bar dataKey="revenue" name="Revenue" fill="#254de4" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="cogs" name="COGS" fill="#64748b" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="operatingExpenses" name="OpEx" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
            {popOutChart === 'sales_by_product' && productPerformance.length > 0 && (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={productPerformance} layout="vertical" margin={{ left: 24 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis type="number" tick={{ fontSize: 12, fill: '#64748b' }} tickFormatter={(val: number) => formatCurrency(val, currency, true)} />
                  <YAxis type="category" dataKey="productName" width={160} tick={{ fontSize: 12, fill: '#334155' }} />
                  <Tooltip formatter={(val) => (typeof val === 'number' ? formatCurrency(val, currency) : String(val))} />
                  <Legend />
                  <Bar dataKey="revenue" name="Revenue" fill="#254de4" radius={[0, 4, 4, 0]} />
                  <Bar dataKey="grossProfit" name="Gross Profit" fill="#10b981" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
            {popOutChart === 'sales_by_category' && categoryBreakdown.length > 0 && (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={categoryBreakdown} dataKey="revenue" nameKey="category" innerRadius={70} outerRadius={130} paddingAngle={2} label>
                    {categoryBreakdown.map((entry, idx) => (
                      <Cell key={entry.category} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(val) => (typeof val === 'number' ? formatCurrency(val, currency) : String(val))} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            )}
            {popOutChart === 'customer_perf' && customerPerformance.length > 0 && (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={customerPerformance}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="customerLabel" tick={{ fontSize: 12, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 12, fill: '#64748b' }} tickFormatter={(val: number) => formatCurrency(val, currency, true)} />
                  <Tooltip formatter={(val) => (typeof val === 'number' ? formatCurrency(val, currency) : String(val))} />
                  <Bar dataKey="revenue" name="Revenue" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
            {popOutChart === 'inventory_perf' && inventoryPerformance.length > 0 && (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={inventoryPerformance}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 12, fill: '#64748b' }} tickFormatter={(val: number) => formatCurrency(val, currency, true)} />
                  <Tooltip formatter={(val) => (typeof val === 'number' ? formatCurrency(val, currency) : String(val))} />
                  <Bar dataKey="inventoryValue" name="Inventory Value" fill="#10b981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        )}
      </FeaturePopOutModal>
    </div>
  );
}
