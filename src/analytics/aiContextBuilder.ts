import { formatCurrency, formatDeltaPercent, formatMetricValue } from '@/lib/formatters';
import type {
  BusinessProfile,
  ClvAssumptions,
  DatasetInfo,
  DateRangeFilter,
  WhatIfAssumptions,
} from '@/types/bi';
import type { GroundedAiContext } from '@/types/ai';
import {
  buildCategoryBreakdown,
  buildCustomerPerformance,
  buildGranularTimeSeries,
  buildInventoryPerformance,
  buildMonthlyTimeSeries,
  buildProductPerformance,
} from './chartDataBuilder';
import { generateStage8Forecast } from './forecastEngine';
import { extractFinancialInputsFromDatasets, filterSalesRecordsByDateRange } from './inputExtractor';
import { computeAll25Metrics } from './metricEngine';
import { analyzeBusinessPerformance, DEFAULT_MONITORING_THRESHOLDS } from './performanceMonitor';
import { DEFAULT_WHAT_IF_ASSUMPTIONS, runWhatIfSimulationFromInputs } from './whatIfEngine';

function detectWhatIfIntent(question: string): {
  assumptions: WhatIfAssumptions;
  description: string;
} | null {
  const q = question.toLowerCase();
  const pctMatch = /(-?\d+(?:\.\d+)?)\s*%/.exec(q);
  if (!pctMatch) return null;

  const rawPct = Number(pctMatch[1]);
  if (!Number.isFinite(rawPct)) return null;

  const isDecrease =
    /\b(decrease|reduce|lower|cut|drop)\b/.test(q) && rawPct > 0;
  const signedPct = isDecrease ? -rawPct : rawPct;

  const assumptions: WhatIfAssumptions = { ...DEFAULT_WHAT_IF_ASSUMPTIONS };
  const labels: string[] = [];

  if (/\b(price|selling price)\b|ಬೆಲೆ|ಮಾರಾಟ ಬೆಲೆ|मूल्य|விலை|ధర|precio|prix/i.test(q)) {
    assumptions.priceChangePct = signedPct;
    labels.push(`Selling Price ${signedPct >= 0 ? '+' : ''}${signedPct}%`);
  } else if (/\b(volume|sales volume|units)\b/i.test(q)) {
    assumptions.volumeChangePct = signedPct;
    labels.push(`Sales Volume ${signedPct >= 0 ? '+' : ''}${signedPct}%`);
  } else if (/\b(operating expense|opex|overhead)\b/i.test(q)) {
    assumptions.opexChangePct = signedPct;
    labels.push(`Operating Expenses ${signedPct >= 0 ? '+' : ''}${signedPct}%`);
  } else if (/\b(cogs|product cost|cost of goods)\b/i.test(q)) {
    assumptions.cogsChangePct = signedPct;
    labels.push(`Product Cost (COGS) ${signedPct >= 0 ? '+' : ''}${signedPct}%`);
  } else if (/\b(marketing)\b/i.test(q)) {
    assumptions.marketingChangePct = signedPct;
    labels.push(`Marketing Spend ${signedPct >= 0 ? '+' : ''}${signedPct}%`);
  } else if (/\b(inventory)\b/i.test(q)) {
    assumptions.inventoryChangePct = signedPct;
    labels.push(`Inventory ${signedPct >= 0 ? '+' : ''}${signedPct}%`);
  } else {
    return null;
  }

  return { assumptions, description: labels.join(', ') };
}

/**
 * Retrieves and packages verified, pre-computed metrics, product rankings,
 * period-over-period comparisons, performance alerts, forecast summaries, and
 * optional What-If simulation results before querying the server-side LLM.
 */
export function buildGroundedAiContext(
  datasets: DatasetInfo[],
  dateRange: DateRangeFilter,
  businessProfile: BusinessProfile,
  clvAssumptions: ClvAssumptions,
  question = '',
  isDemoData = false
): GroundedAiContext {
  const currency = businessProfile.currency;
  const sourceDatasetName =
    datasets.length === 0
      ? 'None'
      : isDemoData
        ? 'Oakwood Artisanal Goods (Demo Sample Data)'
        : datasets.length === 1
          ? datasets[0].name
          : `${datasets.length} Uploaded Business Datasets`;

  const { current: inputs, previous: prevInputs } = extractFinancialInputsFromDatasets(
    datasets,
    dateRange
  );
  const metrics = computeAll25Metrics(inputs, prevInputs, clvAssumptions);

  const computedMetrics = metrics
    .filter((m) => m.status === 'computed')
    .map((m) => ({
      id: m.id,
      name: m.name,
      value: formatMetricValue(m.value, m.unit, currency),
      kind: m.valueKind,
      comparisonPeriod: m.calculationPeriod,
      deltaPct: m.deltaPct !== null ? formatDeltaPercent(m.deltaPct) : 'N/A',
      formula: m.formula,
      sourceDataset: sourceDatasetName,
    }));

  const missingMetrics = metrics
    .filter((m) => m.status === 'unavailable')
    .map((m) => ({
      name: m.name,
      reason: m.unavailableReason ?? `Missing: ${m.missingFields.join(', ')}`,
    }));

  const salesRaw = datasets
    .filter((d) => d.datasetType === 'sales_transactions')
    .flatMap((d) => d.records);
  const { current: filteredSales } = filterSalesRecordsByDateRange(salesRaw, dateRange);
  const productRows = datasets
    .filter((d) => d.datasetType === 'products')
    .flatMap((d) => d.importedRows);

  const allProducts = buildProductPerformance(filteredSales, 50, productRows);
  const topProductsByRevenue = allProducts.slice(0, 10).map((p) => ({
    productName: p.productName,
    revenue: formatCurrency(p.revenue, currency),
    marginPct: p.marginPct,
  }));
  const lowestMarginProducts = [...allProducts]
    .sort((a, b) => a.marginPct - b.marginPct)
    .slice(0, 8)
    .map((p) => ({
      productName: p.productName,
      revenue: formatCurrency(p.revenue, currency),
      marginPct: p.marginPct,
    }));

  const customerRows = datasets
    .filter((d) => d.datasetType === 'customers')
    .flatMap((d) => d.importedRows);
  const incomeRows = datasets
    .filter((d) => d.datasetType === 'income_statements')
    .flatMap((d) => d.importedRows);

  const categoryBreakdown = buildCategoryBreakdown(filteredSales, productRows)
    .slice(0, 10)
    .map((c) => ({
      category: c.category,
      revenue: formatCurrency(c.revenue, currency),
      grossProfit: formatCurrency(c.grossProfit, currency),
      marginPct: c.marginPct,
      sharePct: c.sharePct,
      orders: c.orders,
    }));

  const topCustomers = buildCustomerPerformance(filteredSales, customerRows, 10).map((c) => ({
    customerLabel: c.customerLabel,
    revenue: formatCurrency(c.revenue, currency),
    orders: c.orders,
  }));

  const inventoryItems = buildInventoryPerformance(filteredSales, datasets)
    .slice(0, 12)
    .map((item) => ({
      label: item.label,
      inventoryValue: formatCurrency(item.inventoryValue, currency),
      quantityOnHand: item.quantityOnHand,
      reorderLevel: item.reorderLevel,
    }));

  const rawPeriodSeries = buildGranularTimeSeries(filteredSales, incomeRows, 'monthly');
  const effectiveTrendSeries =
    rawPeriodSeries.length >= 2
      ? rawPeriodSeries
      : buildGranularTimeSeries(filteredSales, incomeRows, 'daily');
  const periodTrends = effectiveTrendSeries.slice(-12).map((p) => ({
    period: p.label,
    revenue: formatCurrency(p.revenue, currency),
    cogs: formatCurrency(p.cogs, currency),
    operatingExpenses: formatCurrency(p.operatingExpenses, currency),
    grossProfit: formatCurrency(p.grossProfit, currency),
    netProfit: formatCurrency(p.netProfit, currency),
  }));

  const datasetSummary = {
    totalDatasets: datasets.length,
    datasetTypes: Array.from(new Set(datasets.map((d) => d.datasetType))),
    totalRows: datasets.reduce((sum, d) => sum + d.importedRows.length, 0),
    availableColumns: Array.from(new Set(datasets.flatMap((d) => d.mappedFieldKeys))).slice(0, 30),
  };

  const monthlySeries = buildMonthlyTimeSeries(filteredSales);
  let latestVsPriorPeriod: GroundedAiContext['latestVsPriorPeriod'] = null;
  if (monthlySeries.length >= 2) {
    const latest = monthlySeries[monthlySeries.length - 1];
    const prior = monthlySeries[monthlySeries.length - 2];
    const revDelta =
      prior.revenue > 0 ? ((latest.revenue - prior.revenue) / prior.revenue) * 100 : null;
    latestVsPriorPeriod = {
      latestLabel: latest.label,
      priorLabel: prior.label,
      latestRevenue: formatCurrency(latest.revenue, currency),
      priorRevenue: formatCurrency(prior.revenue, currency),
      revenueDeltaPct: formatDeltaPercent(revDelta),
      latestNetProfit: formatCurrency(latest.netProfit, currency),
      priorNetProfit: formatCurrency(prior.netProfit, currency),
    };
  }

  const perfReport = analyzeBusinessPerformance(
    datasets,
    dateRange,
    metrics,
    DEFAULT_MONITORING_THRESHOLDS,
    currency
  );
  const performanceAlerts = perfReport.alerts.slice(0, 6).map((a) => ({
    metricName: a.metricName,
    severity: a.severity,
    observedValue: a.observedValue,
    comparisonValue: a.comparisonValue,
    timePeriod: a.timePeriod,
    reason: a.reason,
  }));

  const detectedWhatIf = detectWhatIfIntent(question);
  let hypotheticalSimulation: GroundedAiContext['hypotheticalSimulation'] = null;
  if (detectedWhatIf) {
    const sim = runWhatIfSimulationFromInputs(inputs, detectedWhatIf.assumptions);
    if (sim.isValid && sim.hasRequiredInputs) {
      hypotheticalSimulation = {
        assumptionDescription: detectedWhatIf.description,
        projectedRevenue: formatMetricValue(sim.projectedRevenue, 'currency', currency),
        projectedGrossProfit: formatMetricValue(sim.projectedGrossProfit, 'currency', currency),
        projectedOperatingProfit: formatMetricValue(
          sim.projectedOperatingProfit,
          'currency',
          currency
        ),
        projectedGrossMargin: formatMetricValue(
          sim.projectedGrossMarginPct,
          'percent',
          currency
        ),
      };
    }
  }

  const forecast = generateStage8Forecast(datasets, dateRange, 'revenue', 3, 'auto', undefined, isDemoData);
  const forecastSummary =
    forecast.isReady && forecast.futureRows.length > 0 && forecast.accuracy
      ? {
          targetLabel: forecast.targetLabel,
          modelUsed: forecast.modelLabel,
          dataPeriodUsed: forecast.dataPeriodUsed,
          nextPeriodEstimate: `${forecast.futureRows[0].label}: ${formatCurrency(
            forecast.futureRows[0].predicted,
            currency
          )}`,
          holdoutMae: formatCurrency(forecast.accuracy.modelMae, currency),
          holdoutRmse: formatCurrency(forecast.accuracy.modelRmse, currency),
        }
      : null;

  return {
    businessName: businessProfile.businessName,
    currency,
    sourceDatasetName,
    isDemoData,
    calculationPeriod: inputs.calculationPeriod,
    computedMetrics,
    missingMetrics,
    topProductsByRevenue,
    lowestMarginProducts,
    latestVsPriorPeriod,
    performanceAlerts,
    hypotheticalSimulation,
    forecastSummary,
    datasetSummary,
    categoryBreakdown,
    topCustomers,
    inventoryItems,
    periodTrends,
  };
}
