import { useEffect, useMemo, useState } from 'react';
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
  BarChart3,
  Bot,
  Eye,
  EyeOff,
  Info,
  LayoutGrid,
  Trash2,
} from 'lucide-react';
import {
  buildCategoryBreakdown,
  buildCustomerPerformance,
  buildGranularTimeSeries,
  buildInventoryPerformance,
  buildProductPerformance,
  type TimeGranularity,
} from '@/analytics/chartDataBuilder';
import { CORE_BUSINESS_METRIC_IDS } from '@/analytics/metricCatalog';
import { EmptyDatasetState } from '@/components/dashboard/EmptyDatasetState';
import { MetricExplainModal } from '@/components/dashboard/MetricExplainModal';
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
  ConfirmDialog,
  FeaturePopOutModal,
} from '@/components/ui';
import { QuickDataSheetUpload } from '@/components/upload/QuickDataSheetUpload';
import { useWorkspace } from '@/context/useWorkspace';
import { getChartSeriesLabels, getLocalizedMetricName } from '@/i18n/metricTranslations';
import { getTranslations } from '@/i18n/translations';
import {
  formatCurrency,
  formatDeltaPercent,
  formatMetricValue,
} from '@/lib/formatters';
import type { MetricResult } from '@/types/bi';

const PIE_COLORS = ['#254de4', '#0ea5e9', '#10b981', '#f59e0b', '#6366f1', '#64748b'];

type DashboardGraphId =
  | 'overview_line'
  | 'revenue_circle'
  | 'financial_circle'
  | 'margin_circle'
  | 'product_circle'
  | 'revenue_trend'
  | 'profit_trend'
  | 'ebitda_trend'
  | 'comparison'
  | 'sales_by_product'
  | 'sales_by_category'
  | 'customer_perf'
  | 'inventory_perf'
  | 'period_compare';

type PopOutTarget = DashboardGraphId | 'all_metrics' | null;

const VALID_GRAPH_IDS = new Set<DashboardGraphId>([
  'overview_line',
  'revenue_circle',
  'financial_circle',
  'margin_circle',
  'product_circle',
  'revenue_trend',
  'profit_trend',
  'ebitda_trend',
  'comparison',
  'sales_by_product',
  'sales_by_category',
  'customer_perf',
  'inventory_perf',
  'period_compare',
]);

export function DashboardPage() {
  const {
    businessProfile,
    workspacePreferences,
    activeDataset,
    activeAnalysisDatasets,
    deleteUserDataset,
    filteredRecords,
    computedMetrics,
    financialInputs,
    openRightAiPanel,
    requestedGraphPopOut,
    setRequestedGraphPopOut,
  } = useWorkspace();

  const granularity: TimeGranularity = 'monthly';
  const [popOutTarget, setPopOutTarget] = useState<PopOutTarget>(null);
  const [selectedMetric, setSelectedMetric] = useState<MetricResult | null>(null);
  const [selectedGraphId, setSelectedGraphId] = useState<DashboardGraphId>('overview_line');
  const [showGraphs, setShowGraphs] = useState(false);
  const [showMetrics, setShowMetrics] = useState(false);
  const [circleMode, setCircleMode] = useState<'product' | 'category'>('product');
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);

  // Open a popped-out graph directly when triggered by a Bell notification click
  useEffect(() => {
    if (requestedGraphPopOut && VALID_GRAPH_IDS.has(requestedGraphPopOut as DashboardGraphId)) {
      const target = requestedGraphPopOut as DashboardGraphId;
      setRequestedGraphPopOut(null);
      Promise.resolve().then(() => setPopOutTarget(target));
    }
  }, [requestedGraphPopOut, setRequestedGraphPopOut]);

  const t = getTranslations(workspacePreferences.language);
  const charts = getChartSeriesLabels(workspacePreferences.language);
  const currency = businessProfile.currency;

  const scopedSalesRecords = filteredRecords;
  const dashboardMetrics = computedMetrics;

  const incomeStatementRows = useMemo(
    () =>
      activeAnalysisDatasets
        .filter((d) => d.datasetType === 'income_statements')
        .flatMap((d) => d.importedRows),
    [activeAnalysisDatasets]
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

  const coreMetrics = useMemo(
    () =>
      dashboardMetrics
        .filter((m) => CORE_BUSINESS_METRIC_IDS.has(m.id))
        .map((m, idx) => ({ metric: m, displayIndex: idx + 1 })),
    [dashboardMetrics]
  );

  const summaryCards = useMemo(() => {
    const revMetric = dashboardMetrics.find((m) => m.id === 'revenue');
    const ebitdaMetric = dashboardMetrics.find((m) => m.id === 'ebitda');
    const netProfitMetric = dashboardMetrics.find((m) => m.id === 'net_profit');

    // Total Revenue across all records in the active uploaded datasets
    let allDatasetRevSum = 0;
    let hasAllDatasetRev = false;
    for (const ds of activeAnalysisDatasets) {
      for (const rec of ds.records) {
        if (typeof rec.revenue === 'number' && Number.isFinite(rec.revenue)) {
          allDatasetRevSum += rec.revenue;
          hasAllDatasetRev = true;
        }
      }
      if (ds.datasetType === 'income_statements' || ds.datasetType === 'products') {
        for (const row of ds.importedRows) {
          const val =
            typeof row.revenue === 'number'
              ? row.revenue
              : typeof row.total_revenue === 'number'
                ? row.total_revenue
                : null;
          if (val !== null && Number.isFinite(val) && ds.records.length === 0) {
            allDatasetRevSum += val;
            hasAllDatasetRev = true;
          }
        }
      }
    }
    const totalRevenueValue =
      hasAllDatasetRev
        ? allDatasetRevSum
        : revMetric?.status === 'computed' && revMetric.value !== null
          ? revMetric.value
          : null;

    // Total Cost from validated active-period cost components
    const costParts: Array<{ label: string; value: number }> = [];
    if (typeof financialInputs.cogs === 'number' && Number.isFinite(financialInputs.cogs)) {
      costParts.push({ label: 'COGS', value: financialInputs.cogs });
    }
    if (
      typeof financialInputs.operatingExpenses === 'number' &&
      Number.isFinite(financialInputs.operatingExpenses)
    ) {
      costParts.push({ label: 'Operating Expenses', value: financialInputs.operatingExpenses });
    }
    if (
      typeof financialInputs.marketingSpend === 'number' &&
      Number.isFinite(financialInputs.marketingSpend)
    ) {
      costParts.push({ label: 'Marketing', value: financialInputs.marketingSpend });
    }
    if (
      typeof financialInputs.interestExpense === 'number' &&
      Number.isFinite(financialInputs.interestExpense)
    ) {
      costParts.push({ label: 'Interest', value: financialInputs.interestExpense });
    }
    if (
      typeof financialInputs.taxExpense === 'number' &&
      Number.isFinite(financialInputs.taxExpense)
    ) {
      costParts.push({ label: 'Tax', value: financialInputs.taxExpense });
    }
    const totalCostValue =
      costParts.length > 0 ? costParts.reduce((sum, part) => sum + part.value, 0) : null;
    const totalCostFormula =
      costParts.length > 0 ? costParts.map((p) => p.label).join(' + ') : 'COGS + Operating Expenses';

    // Active period Revenue (used only as internal input to Profit & Loss derivation)
    const activeRevenueValue =
      revMetric?.status === 'computed' && revMetric.value !== null ? revMetric.value : null;

    // EBITDA
    const ebitdaValue =
      ebitdaMetric?.status === 'computed' && ebitdaMetric.value !== null ? ebitdaMetric.value : null;
    const ebitdaMissingFields = ebitdaMetric?.missingFields ?? ['depreciation', 'amortization'];

    // Profit from Net Profit metric when available, else Revenue - Total Cost
    const profitLossValue =
      netProfitMetric?.status === 'computed' && netProfitMetric.value !== null
        ? netProfitMetric.value
        : activeRevenueValue !== null && totalCostValue !== null
          ? activeRevenueValue - totalCostValue
          : null;
    const profitLossFormula =
      netProfitMetric?.status === 'computed'
        ? netProfitMetric.formula
        : activeRevenueValue !== null && totalCostValue !== null
          ? `Revenue - (${totalCostFormula})`
          : 'Revenue - Total Cost';

    return {
      totalRevenueValue,
      revenueDeltaPct: revMetric?.deltaPct ?? null,
      totalCostValue,
      totalCostFormula,
      ebitdaValue,
      ebitdaDeltaPct: ebitdaMetric?.deltaPct ?? null,
      ebitdaMissingFields,
      ebitValue:
        typeof financialInputs.ebit === 'number' && Number.isFinite(financialInputs.ebit)
          ? financialInputs.ebit
          : null,
      profitLossValue,
      profitLossFormula,
    };
  }, [activeAnalysisDatasets, dashboardMetrics, financialInputs]);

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

  const circularCostProfitData = (() => {
    const rev = dashboardMetrics.find((m) => m.id === 'revenue');
    const cogs = dashboardMetrics.find((m) => m.id === 'cogs');
    const gp = dashboardMetrics.find((m) => m.id === 'gross_profit');
    const ebitda = dashboardMetrics.find((m) => m.id === 'ebitda');

    const slices: Array<{ name: string; value: number; fill: string }> = [];
    if (cogs?.status === 'computed' && cogs.value !== null && cogs.value > 0) {
      slices.push({ name: charts.cogs, value: cogs.value, fill: '#64748b' });
    }
    if (gp?.status === 'computed' && gp.value !== null && gp.value > 0) {
      slices.push({ name: charts.grossProfit, value: gp.value, fill: '#10b981' });
    } else if (rev?.status === 'computed' && rev.value !== null && rev.value > 0 && slices.length === 0) {
      slices.push({ name: charts.revenue, value: rev.value, fill: '#254de4' });
    }
    if (ebitda?.status === 'computed' && ebitda.value !== null && ebitda.value > 0) {
      slices.push({ name: charts.ebitda, value: ebitda.value, fill: '#6366f1' });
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
    const cLabels = getChartSeriesLabels(workspacePreferences.language);
    const ids = [
      { id: 'gross_profit_margin', name: cLabels.grossMargin, fill: '#254de4' },
      { id: 'ebitda_margin', name: cLabels.ebitdaMargin, fill: '#6366f1' },
      { id: 'operating_profit_margin', name: cLabels.operatingMargin, fill: '#0ea5e9' },
      { id: 'net_profit_margin', name: cLabels.netMargin, fill: '#10b981' },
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
  }, [dashboardMetrics, workspacePreferences.language]);

  const graphCatalog: Array<{
    id: DashboardGraphId;
    title: string;
    subtitle: string;
  }> = [
    {
      id: 'overview_line',
      title: t.dashboard.overviewTitle,
      subtitle: t.dashboard.overviewSubtitle,
    },
    {
      id: 'revenue_circle',
      title:
        circleMode === 'product'
          ? t.dashboard.revenueByProduct
          : t.dashboard.revenueByCategory,
      subtitle: t.dashboard.circularDist,
    },
    {
      id: 'financial_circle',
      title: t.dashboard.financialSplitTitle,
      subtitle: t.dashboard.financialSplitDesc,
    },
    {
      id: 'margin_circle',
      title: t.dashboard.profitRingsTitle,
      subtitle: t.dashboard.profitRingsDesc,
    },
    {
      id: 'product_circle',
      title: t.dashboard.productShareTitle,
      subtitle: t.dashboard.productShareDesc,
    },
    {
      id: 'revenue_trend',
      title: t.dashboard.revenueTrendTitle,
      subtitle: t.dashboard.revenueTrendDesc,
    },
    {
      id: 'profit_trend',
      title: t.dashboard.profitTrendTitle,
      subtitle: t.dashboard.profitTrendDesc,
    },
    {
      id: 'ebitda_trend',
      title: t.dashboard.ebitdaTrendTitle,
      subtitle: t.dashboard.ebitdaTrendDesc,
    },
    {
      id: 'comparison',
      title: t.dashboard.comparisonTitle,
      subtitle: t.dashboard.comparisonDesc,
    },
    {
      id: 'sales_by_product',
      title: t.dashboard.salesByProductTitle,
      subtitle: t.dashboard.salesByProductDesc,
    },
    {
      id: 'sales_by_category',
      title: t.dashboard.salesByCategoryTitle,
      subtitle: t.dashboard.salesByCategoryDesc,
    },
    {
      id: 'customer_perf',
      title: t.dashboard.customerPerfTitle,
      subtitle: t.dashboard.customerPerfDesc,
    },
    {
      id: 'inventory_perf',
      title: t.dashboard.inventoryPerfTitle,
      subtitle: t.dashboard.inventoryPerfDesc,
    },
    {
      id: 'period_compare',
      title: t.dashboard.comparisonTitle,
      subtitle: 'Interactive period comparison',
    },
  ];

  function renderGraphCanvas(graphId: DashboardGraphId, heightClass = 'h-64', compactTile = false) {
    switch (graphId) {
      case 'overview_line':
        return periodSeries.length === 0 ? (
          <div className={`flex ${heightClass} items-center justify-center text-xs text-slate-500`}>
            N/A — No period records.
          </div>
        ) : (
          <div className={heightClass}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={periodSeries}>
                <defs>
                  <linearGradient id={compactTile ? 'tileRevFill' : 'overviewRevFill'} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#38bdf8" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id={compactTile ? 'tileProfFill' : 'overviewProfFill'} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#a855f7" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#a855f7" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#94a3b8' }} hide={compactTile} />
                <YAxis
                  tick={{ fontSize: 10, fill: '#94a3b8' }}
                  hide={compactTile}
                  tickFormatter={(val: number) => formatCurrency(val, currency, true)}
                />
                {!compactTile && (
                  <Tooltip
                    formatter={(val) =>
                      typeof val === 'number' ? formatCurrency(val, currency) : String(val)
                    }
                  />
                )}
                {!compactTile && <Legend wrapperStyle={{ fontSize: '11px' }} />}
                <Area
                  type="monotone"
                  dataKey="revenue"
                  name={charts.revenue}
                  stroke="#38bdf8"
                  strokeWidth={2.2}
                  fill={`url(#${compactTile ? 'tileRevFill' : 'overviewRevFill'})`}
                  isAnimationActive={false}
                />
                <Area
                  type="monotone"
                  dataKey="netProfit"
                  name={charts.profit}
                  stroke="#a855f7"
                  strokeWidth={2.2}
                  fill={`url(#${compactTile ? 'tileProfFill' : 'overviewProfFill'})`}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        );

      case 'revenue_circle':
        return overviewCircleSlices.length === 0 ? (
          <div className={`flex ${heightClass} items-center justify-center text-xs text-slate-500`}>
            N/A — Insufficient product/category revenue data.
          </div>
        ) : compactTile ? (
          <div className={heightClass}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={overviewCircleSlices}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={20}
                  outerRadius={36}
                  paddingAngle={2}
                  isAnimationActive={false}
                >
                  {overviewCircleSlices.map((s) => (
                    <Cell key={s.name} fill={s.fill} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="grid h-full items-center gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            <div className="relative h-full min-h-[140px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={overviewCircleSlices}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={40}
                    outerRadius={64}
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
                <span className="text-[11px] font-bold text-slate-900">
                  {circularCostProfitData.totalRevenueFormatted}
                </span>
                <span className="text-[9px] text-slate-500">
                  {t.dashboard.totalRevenueCenter}
                </span>
              </div>
            </div>
            <ul className="space-y-1.5 text-[11px]">
              {overviewCircleSlices.map((item) => (
                <li key={item.name} className="flex items-center justify-between gap-1.5">
                  <span className="flex min-w-0 items-center gap-1.5 text-slate-700">
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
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
        );

      case 'financial_circle':
        return circularCostProfitData.slices.length === 0 ? (
          <div className={`flex ${heightClass} items-center justify-center text-xs text-slate-500`}>
            N/A — Insufficient financial components.
          </div>
        ) : (
          <div className={`relative ${heightClass}`}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={circularCostProfitData.slices}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={compactTile ? 20 : 56}
                  outerRadius={compactTile ? 36 : 84}
                  paddingAngle={3}
                  isAnimationActive={false}
                >
                  {circularCostProfitData.slices.map((s) => (
                    <Cell key={s.name} fill={s.fill} />
                  ))}
                </Pie>
                {!compactTile && (
                  <Tooltip
                    formatter={(val) =>
                      typeof val === 'number' ? formatCurrency(val, currency) : String(val)
                    }
                  />
                )}
                {!compactTile && <Legend wrapperStyle={{ fontSize: '11px' }} />}
              </PieChart>
            </ResponsiveContainer>
          </div>
        );

      case 'margin_circle':
        return circularMarginRings.length === 0 ? (
          <div className={`flex ${heightClass} items-center justify-center text-xs text-slate-500`}>
            N/A — Margin inputs unavailable.
          </div>
        ) : (
          <div className={heightClass}>
            <ResponsiveContainer width="100%" height="100%">
              <RadialBarChart
                cx="50%"
                cy="50%"
                innerRadius="25%"
                outerRadius="92%"
                barSize={compactTile ? 6 : 12}
                data={circularMarginRings}
                startAngle={90}
                endAngle={-270}
              >
                <PolarAngleAxis type="number" domain={[0, 100]} angleAxisId={0} tick={false} />
                <RadialBar background dataKey="value" cornerRadius={8} isAnimationActive={false} />
                {!compactTile && (
                  <Tooltip
                    formatter={(_val, _name, item) => {
                      const payload = item?.payload as { rawPct?: number } | undefined;
                      return payload?.rawPct !== undefined
                        ? `${payload.rawPct.toFixed(1)}%`
                        : 'N/A';
                    }}
                  />
                )}
                {!compactTile && <Legend wrapperStyle={{ fontSize: '11px' }} />}
              </RadialBarChart>
            </ResponsiveContainer>
          </div>
        );

      case 'product_circle':
        return productPerformance.length === 0 ? (
          <div className={`flex ${heightClass} items-center justify-center text-xs text-slate-500`}>
            N/A — Requires product_name data.
          </div>
        ) : (
          <div className={heightClass}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={productPerformance.slice(0, 6)}
                  dataKey="revenue"
                  nameKey="productName"
                  innerRadius={compactTile ? 20 : 52}
                  outerRadius={compactTile ? 36 : 82}
                  paddingAngle={2}
                  isAnimationActive={false}
                >
                  {productPerformance.slice(0, 6).map((p, idx) => (
                    <Cell key={p.productName} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                {!compactTile && (
                  <Tooltip
                    formatter={(val) =>
                      typeof val === 'number' ? formatCurrency(val, currency) : String(val)
                    }
                  />
                )}
                {!compactTile && <Legend wrapperStyle={{ fontSize: '11px' }} />}
              </PieChart>
            </ResponsiveContainer>
          </div>
        );

      case 'revenue_trend':
        return periodSeries.length === 0 ? (
          <div className={`flex ${heightClass} items-center justify-center text-xs text-slate-500`}>
            N/A — No time-series revenue records.
          </div>
        ) : (
          <div className={heightClass}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={periodSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} hide={compactTile} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  hide={compactTile}
                  tickFormatter={(val: number) => formatCurrency(val, currency, true)}
                />
                {!compactTile && (
                  <Tooltip
                    formatter={(val) =>
                      typeof val === 'number' ? formatCurrency(val, currency) : String(val)
                    }
                  />
                )}
                <Area
                  type="monotone"
                  dataKey="revenue"
                  name={charts.revenue}
                  stroke="#254de4"
                  strokeWidth={2.2}
                  fill="#dbeafe"
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        );

      case 'profit_trend':
        return periodSeries.length === 0 ? (
          <div className={`flex ${heightClass} items-center justify-center text-xs text-slate-500`}>
            N/A — No profit time-series records.
          </div>
        ) : (
          <div className={heightClass}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={periodSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} hide={compactTile} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  hide={compactTile}
                  tickFormatter={(val: number) => formatCurrency(val, currency, true)}
                />
                {!compactTile && (
                  <Tooltip
                    formatter={(val) =>
                      typeof val === 'number' ? formatCurrency(val, currency) : String(val)
                    }
                  />
                )}
                {!compactTile && <Legend wrapperStyle={{ fontSize: '12px' }} />}
                <Line
                  type="monotone"
                  dataKey="grossProfit"
                  name={charts.grossProfit}
                  stroke="#0ea5e9"
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="netProfit"
                  name={charts.netProfit}
                  stroke="#059669"
                  strokeWidth={2.2}
                  dot={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        );

      case 'ebitda_trend':
        return !hasExplicitEbitdaSeries ? (
          <div className={`flex ${heightClass} items-center justify-center px-3 text-center text-[11px] text-slate-500`}>
            N/A — Explicit D&amp;A required for EBITDA series.
          </div>
        ) : (
          <div className={heightClass}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={periodSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} hide={compactTile} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  hide={compactTile}
                  tickFormatter={(val: number) => formatCurrency(val, currency, true)}
                />
                {!compactTile && (
                  <Tooltip
                    formatter={(val) =>
                      typeof val === 'number' ? formatCurrency(val, currency) : String(val)
                    }
                  />
                )}
                <Area
                  type="monotone"
                  dataKey="ebitdaValue"
                  name={charts.ebitda}
                  stroke="#6366f1"
                  fill="#e0e7ff"
                  strokeWidth={2.2}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        );

      case 'comparison':
        return periodSeries.length === 0 ? (
          <div className={`flex ${heightClass} items-center justify-center text-xs text-slate-500`}>
            N/A — Insufficient data for comparison chart.
          </div>
        ) : (
          <div className={heightClass}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={periodSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} hide={compactTile} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  hide={compactTile}
                  tickFormatter={(val: number) => formatCurrency(val, currency, true)}
                />
                {!compactTile && (
                  <Tooltip
                    formatter={(val) =>
                      typeof val === 'number' ? formatCurrency(val, currency) : String(val)
                    }
                  />
                )}
                {!compactTile && <Legend wrapperStyle={{ fontSize: '12px' }} />}
                <Bar dataKey="revenue" name={charts.revenue} fill="#254de4" radius={[3, 3, 0, 0]} isAnimationActive={false} />
                <Bar dataKey="cogs" name={charts.cogs} fill="#64748b" radius={[3, 3, 0, 0]} isAnimationActive={false} />
                <Bar
                  dataKey="operatingExpenses"
                  name={charts.opexShort}
                  fill="#f59e0b"
                  radius={[3, 3, 0, 0]}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        );

      case 'sales_by_product':
        return productPerformance.length === 0 ? (
          <div className={`flex ${heightClass} items-center justify-center text-xs text-slate-500`}>
            N/A — Requires product_name data.
          </div>
        ) : (
          <div className={heightClass}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={productPerformance} layout="vertical" margin={compactTile ? undefined : { left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  type="number"
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  hide={compactTile}
                  tickFormatter={(val: number) => formatCurrency(val, currency, true)}
                />
                <YAxis
                  type="category"
                  dataKey="productName"
                  width={compactTile ? 45 : 145}
                  hide={compactTile}
                  tick={{ fontSize: 11, fill: '#334155' }}
                />
                {!compactTile && (
                  <Tooltip
                    formatter={(val) =>
                      typeof val === 'number' ? formatCurrency(val, currency) : String(val)
                    }
                  />
                )}
                {!compactTile && <Legend wrapperStyle={{ fontSize: '12px' }} />}
                <Bar dataKey="revenue" name={charts.revenue} fill="#254de4" radius={[0, 4, 4, 0]} isAnimationActive={false} />
                <Bar
                  dataKey="grossProfit"
                  name={charts.grossProfit}
                  fill="#10b981"
                  radius={[0, 4, 4, 0]}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        );

      case 'sales_by_category':
        return categoryBreakdown.length === 0 ? (
          <div className={`flex ${heightClass} items-center justify-center text-xs text-slate-500`}>
            N/A — No category breakdown.
          </div>
        ) : (
          <div className={heightClass}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={categoryBreakdown}
                  dataKey="revenue"
                  nameKey="category"
                  innerRadius={compactTile ? 20 : 52}
                  outerRadius={compactTile ? 36 : 86}
                  paddingAngle={2}
                  isAnimationActive={false}
                >
                  {categoryBreakdown.map((entry, idx) => (
                    <Cell key={entry.category} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                {!compactTile && (
                  <Tooltip
                    formatter={(val) =>
                      typeof val === 'number' ? formatCurrency(val, currency) : String(val)
                    }
                  />
                )}
                {!compactTile && <Legend wrapperStyle={{ fontSize: '12px' }} />}
              </PieChart>
            </ResponsiveContainer>
          </div>
        );

      case 'customer_perf':
        return customerPerformance.length === 0 ? (
          <div className={`flex ${heightClass} items-center justify-center text-xs text-slate-500`}>
            N/A — Requires customer_id or Customers sheet.
          </div>
        ) : (
          <div className={heightClass}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={customerPerformance}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="customerLabel" tick={{ fontSize: 11, fill: '#64748b' }} hide={compactTile} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  hide={compactTile}
                  tickFormatter={(val: number) => formatCurrency(val, currency, true)}
                />
                {!compactTile && (
                  <Tooltip
                    formatter={(val) =>
                      typeof val === 'number' ? formatCurrency(val, currency) : String(val)
                    }
                  />
                )}
                <Bar dataKey="revenue" name={charts.revenue} fill="#0ea5e9" radius={[3, 3, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        );

      case 'inventory_perf':
        return inventoryPerformance.length === 0 ? (
          <div className={`flex ${heightClass} items-center justify-center text-xs text-slate-500`}>
            N/A — Requires Inventory dataset.
          </div>
        ) : (
          <div className={heightClass}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={inventoryPerformance}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} hide={compactTile} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  hide={compactTile}
                  tickFormatter={(val: number) => formatCurrency(val, currency, true)}
                />
                {!compactTile && (
                  <Tooltip
                    formatter={(val) =>
                      typeof val === 'number' ? formatCurrency(val, currency) : String(val)
                    }
                  />
                )}
                <Bar
                  dataKey="inventoryValue"
                  name={charts.inventoryValue}
                  fill="#10b981"
                  radius={[3, 3, 0, 0]}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        );

      case 'period_compare':
        return compactTile ? (
          <div className={`flex ${heightClass} items-center justify-center text-center text-[11px] font-medium text-slate-600`}>
            {periodSeries.length >= 2
              ? `${periodSeries[periodSeries.length - 1].label} vs ${periodSeries[periodSeries.length - 2].label}`
              : 'Requires 2+ periods'}
          </div>
        ) : (
          <PeriodComparisonPanel series={periodSeries} currency={currency} />
        );
    }
  }

  const activePopOutGraph = graphCatalog.find((g) => g.id === popOutTarget);

  return (
    <div
      data-testid="dashboard-no-scroll-shell"
      className="flex flex-col gap-2.5 lg:h-full lg:min-h-0 lg:overflow-hidden"
    >
      <div className="shrink-0">
        <PageHeader
          compact
          hidePopOut
          title={t.dashboard.title}
          description=""
          badge={
            activeDataset ? (
              <Badge tone="success">{t.dashboard.userDatasetBadge}</Badge>
            ) : undefined
          }
          actions={
            activeAnalysisDatasets.length === 0 ? undefined : (
              <>
                <QuickDataSheetUpload variant="button" buttonLabel="Upload Another Sheet" />
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                  onClick={() => setDeleteConfirmOpen(true)}
                >
                  Delete Dataset
                </Button>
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
            )
          }
        />
      </div>

      {activeAnalysisDatasets.length === 0 ? (
        <div className="min-h-0 flex-1 overflow-y-auto">
          <EmptyDatasetState />
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto pr-0.5">
          {/* 4 Core Summary Cards: Total Revenue, Total Cost, EBITDA, Profit */}
          <section
            aria-label="Core financial summary"
            className="grid shrink-0 gap-3 sm:grid-cols-2 lg:grid-cols-4"
          >
            {/* 1. Total Revenue */}
            <Card padding="sm" className="flex flex-col justify-between p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {t.dashboard.heroTotalRevenue}
                </span>
                {summaryCards.revenueDeltaPct !== null ? (
                  <Badge tone={summaryCards.revenueDeltaPct >= 0 ? 'success' : 'danger'}>
                    {formatDeltaPercent(summaryCards.revenueDeltaPct)}
                  </Badge>
                ) : (
                  <Badge tone="brand">{t.dashboard.actual}</Badge>
                )}
              </div>
              <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
                {summaryCards.totalRevenueValue !== null
                  ? formatMetricValue(
                      summaryCards.totalRevenueValue,
                      'currency',
                      currency,
                      workspacePreferences.metrics
                    )
                  : t.dashboard.unavailable}
              </p>
              <p className="mt-1 truncate text-[11px] text-slate-500">
                {summaryCards.totalRevenueValue !== null
                  ? `SUM(Revenue) • ${activeAnalysisDatasets.length} ${t.aiPanel.datasetsSuffix}`
                  : `${t.dashboard.missingPrefix}: revenue`}
              </p>
            </Card>

            {/* 2. Total Cost */}
            <Card padding="sm" className="flex flex-col justify-between p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {t.dashboard.heroTotalCost}
                </span>
                <Badge tone="neutral">{t.dashboard.actual}</Badge>
              </div>
              <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
                {summaryCards.totalCostValue !== null
                  ? formatMetricValue(
                      summaryCards.totalCostValue,
                      'currency',
                      currency,
                      workspacePreferences.metrics
                    )
                  : t.dashboard.unavailable}
              </p>
              <p className="mt-1 truncate text-[11px] text-slate-500">
                {summaryCards.totalCostValue !== null
                  ? summaryCards.totalCostFormula
                  : `${t.dashboard.missingPrefix}: cogs / operating_expenses`}
              </p>
            </Card>

            {/* 3. EBITDA */}
            <Card padding="sm" className="flex flex-col justify-between p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {t.dashboard.heroEbitda}
                </span>
                {summaryCards.ebitdaDeltaPct !== null ? (
                  <Badge tone={summaryCards.ebitdaDeltaPct >= 0 ? 'success' : 'danger'}>
                    {formatDeltaPercent(summaryCards.ebitdaDeltaPct)}
                  </Badge>
                ) : summaryCards.ebitdaValue !== null ? (
                  <Badge tone="brand">{t.dashboard.actual}</Badge>
                ) : (
                  <Badge tone="warning">{t.dashboard.unavailable}</Badge>
                )}
              </div>
              <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
                {summaryCards.ebitdaValue !== null
                  ? formatMetricValue(
                      summaryCards.ebitdaValue,
                      'currency',
                      currency,
                      workspacePreferences.metrics
                    )
                  : t.dashboard.unavailable}
              </p>
              <p className="mt-1 truncate text-[11px] text-slate-500">
                {summaryCards.ebitdaValue !== null
                  ? 'EBIT + Depreciation + Amortization'
                  : summaryCards.ebitValue !== null
                    ? `EBIT: ${formatMetricValue(summaryCards.ebitValue, 'currency', currency, workspacePreferences.metrics)} (${t.dashboard.missingPrefix}: ${summaryCards.ebitdaMissingFields.join(', ')})`
                    : `${t.dashboard.missingPrefix}: ${summaryCards.ebitdaMissingFields.join(', ')}`}
              </p>
            </Card>

            {/* 4. Profit */}
            <Card padding="sm" className="flex flex-col justify-between p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {t.dashboard.profitLabel}
                </span>
                {summaryCards.profitLossValue !== null ? (
                  <Badge tone={summaryCards.profitLossValue >= 0 ? 'success' : 'warning'}>
                    {t.dashboard.profitLabel}
                  </Badge>
                ) : (
                  <Badge tone="warning">{t.dashboard.unavailable}</Badge>
                )}
              </div>
              <p
                className={[
                  'mt-2 text-2xl font-bold tracking-tight',
                  summaryCards.profitLossValue === null
                    ? 'text-slate-900'
                    : summaryCards.profitLossValue >= 0
                      ? 'text-emerald-600'
                      : 'text-rose-600',
                ].join(' ')}
              >
                {summaryCards.profitLossValue !== null
                  ? formatMetricValue(
                      summaryCards.profitLossValue,
                      'currency',
                      currency,
                      workspacePreferences.metrics
                    )
                  : t.dashboard.unavailable}
              </p>
              <p className="mt-1 truncate text-[11px] text-slate-500">
                {summaryCards.profitLossValue !== null
                  ? summaryCards.profitLossFormula
                  : `${t.dashboard.missingPrefix}: revenue, cogs`}
              </p>
            </Card>
          </section>

          {/* Hide / Show Option Controls for Graphs & Charts and Metrics */}
          <div className="flex shrink-0 flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 shadow-xs">
            <Button
              type="button"
              variant={showGraphs ? 'primary' : 'outline'}
              size="sm"
              aria-expanded={showGraphs}
              leftIcon={
                showGraphs ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />
              }
              onClick={() => setShowGraphs((v) => !v)}
            >
              {showGraphs ? t.dashboard.hideGraphsBtn : `${t.dashboard.showGraphsBtn} (${graphCatalog.length})`}
            </Button>

            <Button
              type="button"
              variant={showMetrics ? 'primary' : 'outline'}
              size="sm"
              aria-expanded={showMetrics}
              leftIcon={
                showMetrics ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />
              }
              onClick={() => setShowMetrics((v) => !v)}
            >
              {showMetrics
                ? t.dashboard.hideMetricsBtn
                : `${t.dashboard.showMetricsBtn} (${coreMetrics.length})`}
            </Button>
          </div>

          {/* Expandable Graphs & Charts Panel (Hidden by Default) */}
          {showGraphs && (
            <Card padding="sm" className="shrink-0 p-3.5">
              <CardHeader className="mb-3 flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <BarChart3 className="h-4 w-4 text-[var(--bi-brand-primary)]" aria-hidden="true" />
                  <div>
                    <CardTitle>
                      {graphCatalog.find((g) => g.id === selectedGraphId)?.title ?? t.dashboard.overviewTitle}
                    </CardTitle>
                    <CardDescription>
                      {graphCatalog.find((g) => g.id === selectedGraphId)?.subtitle ??
                        t.dashboard.overviewSubtitle}
                    </CardDescription>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <label htmlFor="dashboard-graph-selector" className="sr-only">
                    Select Dashboard Graph
                  </label>
                  <select
                    id="dashboard-graph-selector"
                    aria-label="Select Dashboard Graph"
                    value={selectedGraphId}
                    onChange={(e) => setSelectedGraphId(e.target.value as DashboardGraphId)}
                    className="cursor-pointer rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-[var(--bi-brand-primary)] focus:outline-none"
                  >
                    {graphCatalog.map((g, idx) => (
                      <option key={g.id} value={g.id}>
                        {idx + 1}. {g.title}
                      </option>
                    ))}
                  </select>
                  {selectedGraphId === 'revenue_circle' && (
                    <button
                      type="button"
                      onClick={() => setCircleMode((m) => (m === 'product' ? 'category' : 'product'))}
                      className="cursor-pointer rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                    >
                      {circleMode === 'product' ? t.dashboard.byCategory : t.dashboard.byProduct}
                    </button>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setPopOutTarget(selectedGraphId)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setPopOutTarget(selectedGraphId);
                    }
                  }}
                  aria-label={`Open full-size pop-out for ${graphCatalog.find((g) => g.id === selectedGraphId)?.title ?? 'Graph'}`}
                  className="cursor-pointer rounded-xl transition-all hover:ring-2 hover:ring-[var(--bi-brand-primary)]/30"
                >
                  {renderGraphCanvas(selectedGraphId, 'h-64')}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Expandable Metrics Panel (Hidden by Default) */}
          {showMetrics && (
            <Card padding="sm" className="shrink-0 p-3.5">
              <CardHeader className="mb-3">
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setPopOutTarget('all_metrics')}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setPopOutTarget('all_metrics');
                    }
                  }}
                  aria-label={`Open full-size ${t.dashboard.keyMetricsTitle}`}
                  className="flex cursor-pointer items-center gap-2 rounded-lg p-1 transition-colors hover:bg-slate-50"
                >
                  <LayoutGrid className="h-4 w-4 text-[var(--bi-brand-primary)]" aria-hidden="true" />
                  <div>
                    <CardTitle>{t.dashboard.keyMetricsTitle}</CardTitle>
                    <CardDescription>{t.dashboard.keyMetricsDesc}</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid gap-2.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                  {coreMetrics.map(({ metric, displayIndex }) => (
                    <button
                      key={metric.id}
                      type="button"
                      onClick={() => setSelectedMetric(metric)}
                      aria-label={`Inspect ${metric.name}`}
                      className="flex cursor-pointer flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 text-left transition-all hover:border-[var(--bi-brand-primary)] hover:shadow-xs"
                    >
                      <div className="flex w-full items-start justify-between gap-1.5">
                        <p className="truncate text-xs font-semibold text-slate-900">
                          #{displayIndex}{' '}
                          {getLocalizedMetricName(metric.id, metric.name, workspacePreferences.language)}
                        </p>
                      </div>
                      <div className="mt-1.5 flex w-full items-baseline justify-between gap-2">
                        <span className="text-base font-bold text-slate-900">
                          {metric.status === 'computed'
                            ? formatMetricValue(
                                metric.value,
                                metric.unit,
                                currency,
                                workspacePreferences.metrics
                              )
                            : t.dashboard.unavailable}
                        </span>
                        {metric.status === 'computed' && metric.deltaPct !== null && (
                          <Badge tone={metric.deltaPct >= 0 ? 'success' : 'danger'}>
                            {formatDeltaPercent(metric.deltaPct)}
                          </Badge>
                        )}
                      </div>
                      <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-[var(--bi-brand-primary)]">
                        <Info className="h-3 w-3" />
                        {t.dashboard.explain}
                      </span>
                    </button>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* Graph & Metrics Matrix Pop-Out Modal */}
      <FeaturePopOutModal
        isOpen={popOutTarget !== null}
        onClose={() => setPopOutTarget(null)}
        title={
          activePopOutGraph
            ? `${activePopOutGraph.title} — Pop-Out View`
            : popOutTarget === 'all_metrics'
              ? `${t.dashboard.keyMetricsTitle} — Pop-Out View`
              : `${t.dashboard.overviewTitle} — Pop-Out View`
        }
        description="Interactive full-size view computed from your uploaded dataset records."
        popoutPath={popOutTarget === 'all_metrics' ? '/analytics' : '/dashboard'}
      >
        {activePopOutGraph?.id === 'revenue_circle' && (
          <div className="mb-3 flex justify-end">
            <button
              type="button"
              onClick={() =>
                setCircleMode((m) => (m === 'product' ? 'category' : 'product'))
              }
              className="cursor-pointer rounded-lg border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              {circleMode === 'product' ? t.dashboard.byCategory : t.dashboard.byProduct}
            </button>
          </div>
        )}
        {activePopOutGraph && renderGraphCanvas(activePopOutGraph.id, 'h-[62vh] min-h-[380px]')}

        {popOutTarget === 'all_metrics' && (
          <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {coreMetrics.map(({ metric, displayIndex }) => (
              <div
                key={`pop-metric-${metric.id}`}
                onClick={() => setSelectedMetric(metric)}
                className="flex cursor-pointer flex-col justify-between rounded-xl border border-slate-200 bg-slate-50 p-3 transition-all hover:border-[var(--bi-brand-primary)]"
              >
                <p className="truncate text-xs font-semibold text-slate-900">
                  #{displayIndex}{' '}
                  {getLocalizedMetricName(metric.id, metric.name, workspacePreferences.language)}
                </p>
                <div className="mt-2 flex items-baseline justify-between gap-2">
                  <span className="text-lg font-bold text-slate-900">
                    {metric.status === 'computed'
                      ? formatMetricValue(
                          metric.value,
                          metric.unit,
                          currency,
                          workspacePreferences.metrics
                        )
                      : t.dashboard.unavailable}
                  </span>
                  {metric.status === 'computed' && metric.deltaPct !== null && (
                    <Badge tone={metric.deltaPct >= 0 ? 'success' : 'danger'}>
                      {formatDeltaPercent(metric.deltaPct)}
                    </Badge>
                  )}
                </div>
                <p className="mt-1 truncate text-[11px] text-slate-500">{metric.formula}</p>
              </div>
            ))}
          </div>
        )}
      </FeaturePopOutModal>

      <MetricExplainModal
        metric={selectedMetric}
        currency={currency}
        onClose={() => setSelectedMetric(null)}
      />

      <ConfirmDialog
        isOpen={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        onConfirm={() => {
          const toDelete = [...activeAnalysisDatasets];
          setDeleteConfirmOpen(false);
          for (const ds of toDelete) {
            deleteUserDataset(ds.id);
          }
        }}
        title={
          activeDataset
            ? `Delete "${activeDataset.name}"?`
            : `Delete ${activeAnalysisDatasets.length} Active Dataset(s)?`
        }
        description="This removes the selected dataset from your workspace and returns Dashboard to Upload Data Sheet so you can upload another dataset."
        confirmLabel="Confirm Delete"
        tone="danger"
      />
    </div>
  );
}
