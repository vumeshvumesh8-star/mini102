import {
  formatCurrency,
  formatDeltaPercent,
  formatMetricValue,
  formatNumber,
} from '@/lib/formatters';
import type {
  BusinessProfile,
  ClvAssumptions,
  DatasetInfo,
  DateRangeFilter,
  SavedScenario,
} from '@/types/bi';
import {
  buildCategoryBreakdown,
  buildCustomerPerformance,
  buildDeterministicInsights,
  buildInventoryPerformance,
  buildMonthlyTimeSeries,
  buildProductPerformance,
} from './chartDataBuilder';
import { generateStage8Forecast } from './forecastEngine';
import {
  extractFinancialInputsFromDatasets,
  filterSalesRecordsByDateRange,
} from './inputExtractor';
import { computeAll25Metrics } from './metricEngine';
import {
  analyzeBusinessPerformance,
  DEFAULT_MONITORING_THRESHOLDS,
} from './performanceMonitor';

export type ReportTypeId =
  | 'business_performance'
  | 'financial_analysis'
  | 'profitability'
  | 'sales_analysis'
  | 'inventory'
  | 'customer_analysis'
  | 'forecast'
  | 'what_if'
  | 'ai_insights';

export interface ReportTypeSpec {
  id: ReportTypeId;
  label: string;
  description: string;
}

export const REPORT_TYPE_SPECS: ReportTypeSpec[] = [
  {
    id: 'business_performance',
    label: '1. Business Performance Report',
    description: 'Period comparisons, statistical performance alerts, moving averages, and product watchlists.',
  },
  {
    id: 'financial_analysis',
    label: '2. Financial Analysis Report',
    description: 'Complete 25-metric financial & operational audit with formulas and period deltas.',
  },
  {
    id: 'profitability',
    label: '3. Profitability Report',
    description: 'Revenue, COGS, Gross Profit, EBITDA, Net Profit, ROI, and margin trends.',
  },
  {
    id: 'sales_analysis',
    label: '4. Sales Analysis Report',
    description: 'Revenue trajectory, Sales Growth, Orders, AOV, and top product/category breakdowns.',
  },
  {
    id: 'inventory',
    label: '5. Inventory Report',
    description: 'Inventory Turnover, Days Inventory Outstanding, and stock valuation snapshots.',
  },
  {
    id: 'customer_analysis',
    label: '6. Customer Analysis Report',
    description: 'Customer Retention Rate, CLV estimates, and top customer spend rankings.',
  },
  {
    id: 'forecast',
    label: '7. Forecast Report',
    description: 'Chronological train/test forecast, MAE/RMSE vs baseline, future estimates, and 95% intervals.',
  },
  {
    id: 'what_if',
    label: '8. What-If Scenario Report',
    description: 'Hypothetical scenario assumptions compared against actual calculated baselines.',
  },
  {
    id: 'ai_insights',
    label: '9. AI Business Insights Report',
    description: 'Data-driven observations paired with verified AI Assistant recommendations when available.',
  },
];

export interface ReportKpiEntry {
  name: string;
  value: string;
  formula: string;
  kind: 'Actual' | 'Estimate' | 'Forecast' | 'Hypothetical';
  delta: string;
  period: string;
}

export interface ReportComparisonEntry {
  label: string;
  current: string;
  previous: string;
  change: string;
}

export interface ReportChartPoint {
  label: string;
  primary: number;
  secondary?: number;
}

export interface GeneratedReportDocument {
  reportType: ReportTypeId;
  title: string;
  businessName: string;
  datasetName: string;
  isDemoData: boolean;
  generatedAt: string;
  dateRangeLabel: string;
  isEmpty: boolean;
  emptyReason?: string;
  kpis: ReportKpiEntry[];
  comparisonRows: ReportComparisonEntry[];
  chartTitle: string;
  primarySeriesLabel: string;
  secondarySeriesLabel?: string;
  chartSeries: ReportChartPoint[];
  tableHeaders: string[];
  tableRows: Array<Array<string | number>>;
  insights: Array<{ title: string; detail: string; source: string }>;
  limitations: string[];
}

export interface BuildReportParams {
  reportType: ReportTypeId;
  datasets: DatasetInfo[];
  datasetLabel: string;
  isDemoData: boolean;
  dateRange: DateRangeFilter;
  businessProfile: BusinessProfile;
  clvAssumptions: ClvAssumptions;
  savedScenarios: SavedScenario[];
  aiInsightsEntries?: Array<{ title: string; detail: string; source: string }>;
}

export function buildReportDocument(params: BuildReportParams): GeneratedReportDocument {
  const {
    reportType,
    datasets,
    datasetLabel,
    isDemoData,
    dateRange,
    businessProfile,
    clvAssumptions,
    savedScenarios,
    aiInsightsEntries = [],
  } = params;

  const currency = businessProfile.currency;
  const spec = REPORT_TYPE_SPECS.find((s) => s.id === reportType)!;
  const generatedAt = new Date().toISOString();

  const { current: inputs, previous: prevInputs } = extractFinancialInputsFromDatasets(
    datasets,
    dateRange
  );
  const allMetrics = computeAll25Metrics(inputs, prevInputs, clvAssumptions);
  const byId = new Map(allMetrics.map((m) => [m.id, m]));

  const salesRaw = datasets
    .filter((d) => d.datasetType === 'sales_transactions')
    .flatMap((d) => d.records);
  const { current: salesRecords } = filterSalesRecordsByDateRange(salesRaw, dateRange);
  const productRows = datasets
    .filter((d) => d.datasetType === 'products')
    .flatMap((d) => d.importedRows);
  const customerRows = datasets
    .filter((d) => d.datasetType === 'customers')
    .flatMap((d) => d.importedRows);

  const monthlySeries = buildMonthlyTimeSeries(salesRecords);
  const categories = buildCategoryBreakdown(salesRecords);
  const products = buildProductPerformance(salesRecords, 15, productRows);
  const customers = buildCustomerPerformance(salesRecords, customerRows, 15);
  const inventoryPoints = buildInventoryPerformance(salesRecords, datasets);
  const perfReport = analyzeBusinessPerformance(
    datasets,
    dateRange,
    allMetrics,
    DEFAULT_MONITORING_THRESHOLDS,
    currency
  );
  const deterministicInsights = buildDeterministicInsights(
    allMetrics,
    categories,
    products,
    currency
  ).map((i) => ({
    title: i.title,
    detail: `${i.summary} (${i.evidence})`,
    source: 'Deterministic Analytics Engine',
  }));

  const toKpiEntries = (ids: string[]): ReportKpiEntry[] =>
    ids
      .map((id) => byId.get(id))
      .filter((m): m is NonNullable<typeof m> => Boolean(m))
      .map((m) => ({
        name: m.name,
        value:
          m.status === 'computed'
            ? formatMetricValue(m.value, m.unit, currency)
            : 'N/A',
        formula: m.formula,
        kind: m.valueKind === 'actual' ? 'Actual' : 'Estimate',
        delta: m.deltaPct !== null ? formatDeltaPercent(m.deltaPct) : 'N/A',
        period: m.calculationPeriod,
      }));

  const baseDoc: GeneratedReportDocument = {
    reportType,
    title: spec.label.replace(/^\d+\.\s*/, ''),
    businessName: businessProfile.businessName,
    datasetName: datasetLabel,
    isDemoData,
    generatedAt,
    dateRangeLabel: inputs.calculationPeriod,
    isEmpty: datasets.length === 0,
    emptyReason:
      datasets.length === 0
        ? 'No dataset selected or uploaded. Upload a data sheet before generating a report.'
        : undefined,
    kpis: [],
    comparisonRows: perfReport.kpiHighlights.map((h) => ({
      label: h.metricName,
      current: h.currentFormatted,
      previous: h.previousFormatted,
      change: h.deltaPct !== null ? formatDeltaPercent(h.deltaPct) : 'N/A',
    })),
    chartTitle: 'Trend Overview',
    primarySeriesLabel: 'Value',
    chartSeries: [],
    tableHeaders: [],
    tableRows: [],
    insights: deterministicInsights,
    limitations: isDemoData
      ? ['Report generated using isolated Demo Sample Data (Oakwood Artisanal Goods).']
      : [],
  };

  if (datasets.length === 0) {
    return baseDoc;
  }

  switch (reportType) {
    case 'business_performance': {
      baseDoc.kpis = toKpiEntries([
        'revenue',
        'gross_profit',
        'gross_profit_margin',
        'ebitda',
        'net_profit',
        'sales_growth_rate',
      ]);
      baseDoc.chartTitle = 'Historical Revenue vs. 3-Period Moving Average';
      baseDoc.primarySeriesLabel = 'Revenue';
      baseDoc.secondarySeriesLabel = '3-Mo Moving Avg';
      baseDoc.chartSeries = perfReport.historicalRows.map((r) => ({
        label: r.label,
        primary: r.revenue,
        secondary: r.revenueMovingAvg ?? undefined,
      }));
      baseDoc.tableHeaders = ['Period', 'Revenue', '3-Mo MA', 'Gross Margin', 'OpEx', 'Z-Score'];
      baseDoc.tableRows = perfReport.historicalRows.map((r) => [
        r.label,
        formatCurrency(r.revenue, currency),
        r.revenueMovingAvg !== null ? formatCurrency(r.revenueMovingAvg, currency) : 'N/A',
        r.grossMarginPct !== null ? `${r.grossMarginPct.toFixed(1)}%` : 'N/A',
        formatCurrency(r.operatingExpenses, currency),
        r.revenueZScore !== null ? `${r.revenueZScore}σ` : 'N/A',
      ]);
      if (perfReport.alerts.length > 0) {
        baseDoc.insights = [
          ...perfReport.alerts.map((a) => ({
            title: `[${a.severity.toUpperCase()}] ${a.metricName}`,
            detail: `${a.reason} (Observed: ${a.observedValue} vs ${a.comparisonValue})`,
            source: 'Performance Monitoring Engine',
          })),
          ...baseDoc.insights,
        ];
      }
      if (baseDoc.tableRows.length === 0) {
        baseDoc.isEmpty = true;
        baseDoc.emptyReason = 'No historical period records available for Business Performance Report.';
      }
      return baseDoc;
    }

    case 'financial_analysis': {
      baseDoc.kpis = allMetrics.map((m) => ({
        name: `#${m.number} ${m.name}`,
        value:
          m.status === 'computed'
            ? formatMetricValue(m.value, m.unit, currency)
            : 'N/A',
        formula: m.formula,
        kind: m.valueKind === 'actual' ? 'Actual' : 'Estimate',
        delta: m.deltaPct !== null ? formatDeltaPercent(m.deltaPct) : 'N/A',
        period: m.calculationPeriod,
      }));
      baseDoc.chartTitle = 'Monthly Revenue & Net Profit';
      baseDoc.primarySeriesLabel = 'Revenue';
      baseDoc.secondarySeriesLabel = 'Net Profit';
      baseDoc.chartSeries = monthlySeries.map((p) => ({
        label: p.label,
        primary: p.revenue,
        secondary: p.netProfit,
      }));
      baseDoc.tableHeaders = ['#', 'Metric', 'Type', 'Value', 'Delta', 'Formula / Missing Notes'];
      baseDoc.tableRows = allMetrics.map((m) => [
        m.number,
        m.name,
        m.valueKind === 'actual' ? 'Actual' : 'Estimate',
        m.status === 'computed' ? formatMetricValue(m.value, m.unit, currency) : 'N/A',
        m.deltaPct !== null ? formatDeltaPercent(m.deltaPct) : 'N/A',
        m.status === 'computed' ? m.formula : m.unavailableReason ?? m.missingFields.join(', '),
      ]);
      return baseDoc;
    }

    case 'profitability': {
      baseDoc.kpis = toKpiEntries([
        'revenue',
        'cogs',
        'gross_profit',
        'ebitda',
        'net_profit',
        'gross_profit_margin',
        'ebitda_margin',
        'operating_profit_margin',
        'net_profit_margin',
        'roi',
      ]);
      baseDoc.chartTitle = 'Gross Profit vs. Net Profit Trend';
      baseDoc.primarySeriesLabel = 'Gross Profit';
      baseDoc.secondarySeriesLabel = 'Net Profit';
      baseDoc.chartSeries = monthlySeries.map((p) => ({
        label: p.label,
        primary: p.grossProfit,
        secondary: p.netProfit,
      }));
      baseDoc.tableHeaders = ['Category', 'Revenue', 'COGS', 'Gross Profit', 'Margin %'];
      baseDoc.tableRows = categories.map((c) => [
        c.category,
        formatCurrency(c.revenue, currency),
        formatCurrency(c.cogs, currency),
        formatCurrency(c.grossProfit, currency),
        `${c.marginPct.toFixed(1)}%`,
      ]);
      if (baseDoc.kpis.every((k) => k.value === 'N/A')) {
        baseDoc.isEmpty = true;
        baseDoc.emptyReason = 'Insufficient revenue or cost columns to generate a Profitability Report.';
      }
      return baseDoc;
    }

    case 'sales_analysis': {
      baseDoc.kpis = toKpiEntries([
        'revenue',
        'sales_growth_rate',
        'average_order_value',
        'break_even_point',
      ]);
      baseDoc.chartTitle = 'Top Products by Sales Revenue';
      baseDoc.primarySeriesLabel = 'Revenue';
      baseDoc.secondarySeriesLabel = 'Gross Profit';
      baseDoc.chartSeries = products.slice(0, 8).map((p) => ({
        label: p.productName,
        primary: p.revenue,
        secondary: p.grossProfit,
      }));
      baseDoc.tableHeaders = ['Product', 'Category', 'Units Sold', 'Revenue', 'Gross Profit', 'Margin %'];
      baseDoc.tableRows = products.map((p) => [
        p.productName,
        p.category,
        p.unitsSold,
        formatCurrency(p.revenue, currency),
        formatCurrency(p.grossProfit, currency),
        `${p.marginPct.toFixed(1)}%`,
      ]);
      if (products.length === 0 && monthlySeries.length === 0) {
        baseDoc.isEmpty = true;
        baseDoc.emptyReason = 'No sales transactions or product sales records available.';
      }
      return baseDoc;
    }

    case 'inventory': {
      baseDoc.kpis = toKpiEntries(['inventory_turnover', 'cash_conversion_cycle']);
      baseDoc.chartTitle = 'Inventory Valuation Across Periods / SKUs';
      baseDoc.primarySeriesLabel = 'Inventory Value';
      baseDoc.chartSeries = inventoryPoints.map((pt) => ({
        label: pt.label,
        primary: pt.inventoryValue,
      }));
      baseDoc.tableHeaders = ['Snapshot / Product', 'Inventory Value', 'Qty On Hand', 'Reorder Level'];
      baseDoc.tableRows = inventoryPoints.map((pt) => [
        pt.label,
        formatCurrency(pt.inventoryValue, currency),
        pt.quantityOnHand !== null ? pt.quantityOnHand : 'N/A',
        pt.reorderLevel !== null ? pt.reorderLevel : 'N/A',
      ]);
      if (inventoryPoints.length === 0) {
        baseDoc.isEmpty = true;
        baseDoc.emptyReason =
          'No inventory records or balance sheet inventory values exist in the selected dataset.';
      }
      return baseDoc;
    }

    case 'customer_analysis': {
      baseDoc.kpis = toKpiEntries(['customer_retention_rate', 'customer_lifetime_value']);
      baseDoc.chartTitle = 'Top Customers by Revenue';
      baseDoc.primarySeriesLabel = 'Customer Spend';
      baseDoc.chartSeries = customers.slice(0, 8).map((c) => ({
        label: c.customerLabel,
        primary: c.revenue,
      }));
      baseDoc.tableHeaders = ['Customer', 'Total Orders', 'Total Revenue'];
      baseDoc.tableRows = customers.map((c) => [
        c.customerLabel,
        c.orders,
        formatCurrency(c.revenue, currency),
      ]);
      if (customers.length === 0) {
        baseDoc.isEmpty = true;
        baseDoc.emptyReason =
          'No customer_id or Customer Information dataset available in the active selection.';
      }
      return baseDoc;
    }

    case 'forecast': {
      const forecast = generateStage8Forecast(
        datasets,
        dateRange,
        'revenue',
        6,
        'auto',
        undefined,
        isDemoData
      );
      if (!forecast.isReady || !forecast.accuracy) {
        baseDoc.isEmpty = true;
        baseDoc.emptyReason =
          forecast.blockedReason ?? 'Insufficient historical periods for Forecast Report.';
        return baseDoc;
      }
      baseDoc.kpis = [
        {
          name: 'Forecast Model Used',
          value: forecast.modelLabel,
          formula: 'Lowest chronological holdout RMSE',
          kind: 'Forecast',
          delta: forecast.accuracy.beatsBaseline ? 'Beats Baseline' : 'Baseline',
          period: forecast.dataPeriodUsed,
        },
        {
          name: 'Holdout MAE',
          value: formatCurrency(forecast.accuracy.modelMae, currency),
          formula: 'MEAN(|Actual - Predicted|)',
          kind: 'Forecast',
          delta: `Baseline: ${formatCurrency(forecast.accuracy.baselineMae, currency)}`,
          period: forecast.testPeriodRange,
        },
        {
          name: 'Holdout RMSE',
          value: formatCurrency(forecast.accuracy.modelRmse, currency),
          formula: 'SQRT(MEAN((Actual - Predicted)^2))',
          kind: 'Forecast',
          delta: `Baseline: ${formatCurrency(forecast.accuracy.baselineRmse, currency)}`,
          period: forecast.testPeriodRange,
        },
      ];
      baseDoc.comparisonRows = forecast.backtestRows.map((b) => ({
        label: b.label,
        current: formatCurrency(b.actual, currency),
        previous: formatCurrency(b.predicted, currency),
        change: formatCurrency(b.error, currency),
      }));
      baseDoc.chartTitle = 'Historical Revenue vs. Forecast Estimates';
      baseDoc.primarySeriesLabel = 'Estimated / Fitted';
      baseDoc.secondarySeriesLabel = 'Historical Actual';
      baseDoc.chartSeries = forecast.chartPoints
        .filter((p) => p.predicted !== null || p.actual !== null)
        .map((p) => ({
          label: p.label,
          primary: p.predicted ?? p.actual ?? 0,
          secondary: p.actual ?? undefined,
        }));
      baseDoc.tableHeaders = ['Forecast Month', 'Estimated Revenue', '95% Lower Bound', '95% Upper Bound'];
      baseDoc.tableRows = forecast.futureRows.map((r) => [
        r.label,
        formatCurrency(r.predicted, currency),
        r.lowerBound !== null ? formatCurrency(r.lowerBound, currency) : 'N/A',
        r.upperBound !== null ? formatCurrency(r.upperBound, currency) : 'N/A',
      ]);
      baseDoc.limitations = [...baseDoc.limitations, ...forecast.limitations];
      return baseDoc;
    }

    case 'what_if': {
      if (savedScenarios.length === 0) {
        baseDoc.isEmpty = true;
        baseDoc.emptyReason =
          'No saved What-If scenarios exist yet. Save at least one scenario in What-If Analysis to generate a What-If Scenario Report.';
        return baseDoc;
      }
      const baselineRev = inputs.revenue;
      const baselineGp =
        inputs.revenue !== null && inputs.cogs !== null ? inputs.revenue - inputs.cogs : null;
      baseDoc.kpis = [
        {
          name: 'Saved Scenarios Count',
          value: formatNumber(savedScenarios.length),
          formula: 'COUNT(savedScenarios)',
          kind: 'Hypothetical',
          delta: 'N/A',
          period: inputs.calculationPeriod,
        },
        {
          name: 'Baseline Revenue (Actual)',
          value: baselineRev !== null ? formatCurrency(baselineRev, currency) : 'N/A',
          formula: 'SUM(Revenue)',
          kind: 'Actual',
          delta: 'Baseline',
          period: inputs.calculationPeriod,
        },
        {
          name: 'Baseline Gross Profit (Actual)',
          value: baselineGp !== null ? formatCurrency(baselineGp, currency) : 'N/A',
          formula: 'Revenue - COGS',
          kind: 'Actual',
          delta: 'Baseline',
          period: inputs.calculationPeriod,
        },
      ];
      baseDoc.chartTitle = 'Saved Hypothetical Scenarios: Projected Revenue vs. Gross Profit';
      baseDoc.primarySeriesLabel = 'Hypothetical Revenue';
      baseDoc.secondarySeriesLabel = 'Hypothetical Gross Profit';
      baseDoc.chartSeries = savedScenarios.map((s) => ({
        label: s.name,
        primary: s.projectedRevenue ?? 0,
        secondary: s.projectedGrossProfit ?? undefined,
      }));
      baseDoc.tableHeaders = [
        'Scenario',
        'Assumptions (P/V/C/O/M/I %)',
        'Hyp. Revenue',
        'Hyp. Gross Profit',
        'Hyp. EBIT',
        'Hyp. Break-Even',
      ];
      baseDoc.tableRows = savedScenarios.map((s) => [
        s.name,
        `${s.assumptions.priceChangePct}/${s.assumptions.volumeChangePct}/${s.assumptions.cogsChangePct}/${s.assumptions.opexChangePct}/${s.assumptions.marketingChangePct}/${s.assumptions.inventoryChangePct}`,
        formatMetricValue(s.projectedRevenue, 'currency', currency),
        formatMetricValue(s.projectedGrossProfit, 'currency', currency),
        formatMetricValue(s.projectedOperatingProfit, 'currency', currency),
        formatMetricValue(s.projectedBreakEvenUnits, 'units', currency),
      ]);
      baseDoc.limitations.push(
        'All scenario figures are hypothetical simulations based on user assumptions, not guaranteed outcomes.'
      );
      return baseDoc;
    }

    case 'ai_insights': {
      const combinedInsights = [...aiInsightsEntries, ...deterministicInsights];
      baseDoc.kpis = toKpiEntries([
        'revenue',
        'gross_profit_margin',
        'ebitda',
        'net_profit_margin',
        'sales_growth_rate',
      ]);
      baseDoc.chartTitle = 'Key Metrics Underlying Insights';
      baseDoc.primarySeriesLabel = 'Monthly Revenue';
      baseDoc.secondarySeriesLabel = 'Monthly Net Profit';
      baseDoc.chartSeries = monthlySeries.map((m) => ({
        label: m.label,
        primary: m.revenue,
        secondary: m.netProfit,
      }));
      baseDoc.insights = combinedInsights;
      baseDoc.tableHeaders = ['Insight / Recommendation', 'Source', 'Evidence & Explanation'];
      baseDoc.tableRows = combinedInsights.map((ins) => [
        ins.title,
        ins.source,
        ins.detail,
      ]);
      if (aiInsightsEntries.length === 0) {
        baseDoc.limitations.push(
          'No live LLM Assistant responses were present in this session; showing deterministic data-driven insights only.'
        );
      }
      if (combinedInsights.length === 0) {
        baseDoc.isEmpty = true;
        baseDoc.emptyReason = 'No computed insights or AI recommendations available yet.';
      }
      return baseDoc;
    }
  }
}
