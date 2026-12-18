import { getLocalizedMetricName } from '@/i18n/metricTranslations';
import { getPerformanceAlertCopy } from '@/i18n/performanceAlertTranslations';
import {
  formatCurrency,
  formatDeltaPercent,
  formatMetricValue,
  formatMonthLabel,
} from '@/lib/formatters';
import type {
  CurrencyCode,
  DatasetInfo,
  DateRangeFilter,
  HistoricalPeriodRow,
  KpiChangeHighlight,
  LanguageCode,
  MetricResult,
  MonitoringThresholds,
  PerformanceAlert,
  ProductTrendRow,
} from '@/types/bi';
import { filterSalesRecordsByDateRange } from './inputExtractor';

export const DEFAULT_MONITORING_THRESHOLDS: MonitoringThresholds = {
  movingAverageWindow: 3,
  zScoreThreshold: 2.0,
  iqrMultiplier: 1.5,
  revenueChangePct: 15,
  marginDropPts: 3.0,
  expenseSpikePct: 15,
  inventoryChangePct: 20,
  productDeclinePct: 15,
  lowProductMarginPct: 25,
};

export interface PerformanceMonitoringReport {
  hasEnoughHistoryForComparison: boolean;
  hasEnoughHistoryForStats: boolean;
  totalPeriods: number;
  alerts: PerformanceAlert[];
  historicalRows: HistoricalPeriodRow[];
  productTrends: ProductTrendRow[];
  kpiHighlights: KpiChangeHighlight[];
  inventorySeries: Array<{ label: string; period: string; inventoryValue: number }>;
}

export function computeMeanAndStdDev(values: number[]): { mean: number; stdDev: number } {
  if (values.length === 0) return { mean: 0, stdDev: 0 };
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  if (values.length < 2) return { mean, stdDev: 0 };
  const variance =
    values.reduce((acc, v) => acc + (v - mean) ** 2, 0) / (values.length - 1);
  return { mean, stdDev: Math.sqrt(variance) };
}

function percentileSorted(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0];
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  const weight = idx - lo;
  return sorted[lo] * (1 - weight) + sorted[hi] * weight;
}

export function computeQuartilesAndIqr(
  values: number[],
  multiplier = 1.5
): { q1: number; q3: number; iqr: number; lowerFence: number; upperFence: number } | null {
  if (values.length < 4) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const q1 = percentileSorted(sorted, 0.25);
  const q3 = percentileSorted(sorted, 0.75);
  const iqr = q3 - q1;
  return {
    q1,
    q3,
    iqr,
    lowerFence: q1 - multiplier * iqr,
    upperFence: q3 + multiplier * iqr,
  };
}

export function computeTrailingMovingAverage(
  values: number[],
  index: number,
  windowSize: number
): number | null {
  const safeWindow = Math.max(2, Math.floor(windowSize));
  if (index < safeWindow - 1) return null;
  let sum = 0;
  for (let i = index - safeWindow + 1; i <= index; i += 1) {
    sum += values[i];
  }
  return sum / safeWindow;
}

function formatPeriodLabel(periodKey: string): string {
  if (periodKey.length === 10) {
    const [y, m, d] = periodKey.split('-').map(Number);
    if (y && m && d) {
      return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-US', {
        month: 'short',
        day: '2-digit',
        timeZone: 'UTC',
      });
    }
  }
  return formatMonthLabel(periodKey);
}

/**
 * Pure explainable performance monitoring & statistical anomaly detection engine.
 * Combines trailing moving averages, period-over-period % changes, Z-scores,
 * and IQR fences without labelling normal noise as anomalies or claiming
 * unsupported causes.
 */
export function analyzeBusinessPerformance(
  datasets: DatasetInfo[],
  dateRange: DateRangeFilter,
  computedMetrics: MetricResult[],
  thresholds: MonitoringThresholds = DEFAULT_MONITORING_THRESHOLDS,
  currency: CurrencyCode = 'USD',
  language: LanguageCode = 'en'
): PerformanceMonitoringReport {
  const alertCopy = getPerformanceAlertCopy(language);
  const salesRecordsRaw = datasets
    .filter((d) => d.datasetType === 'sales_transactions')
    .flatMap((d) => d.records);

  const { current: salesRecords } = filterSalesRecordsByDateRange(salesRecordsRaw, dateRange);

  const incomeRows = datasets
    .filter((d) => d.datasetType === 'income_statements')
    .flatMap((d) => d.importedRows);

  const balanceRows = datasets
    .filter((d) => d.datasetType === 'balance_sheets')
    .flatMap((d) => d.importedRows)
    .sort((a, b) => String(a.as_of_date ?? '').localeCompare(String(b.as_of_date ?? '')));

  const inventoryRecords = datasets
    .filter((d) => d.datasetType === 'inventory_records')
    .flatMap((d) => d.importedRows);

  // Build monthly buckets
  const monthBuckets = new Map<
    string,
    {
      revenue: number;
      cogs: number;
      hasCogs: boolean;
      opex: number;
      marketing: number;
      inventoryValues: number[];
    }
  >();

  const ensureBucket = (key: string) => {
    if (!monthBuckets.has(key)) {
      monthBuckets.set(key, {
        revenue: 0,
        cogs: 0,
        hasCogs: false,
        opex: 0,
        marketing: 0,
        inventoryValues: [],
      });
    }
    return monthBuckets.get(key)!;
  };

  const distinctMonths = new Set(
    salesRecords.map((r) => r.record_date?.slice(0, 7)).filter((v): v is string => Boolean(v && v.length === 7))
  );
  const useDailyFallback = distinctMonths.size < 2 && incomeRows.length === 0 && salesRecords.length >= 2;

  for (const r of salesRecords) {
    if (!r.record_date || r.record_date.length < 7) continue;
    const key = useDailyFallback && r.record_date.length >= 10 ? r.record_date.slice(0, 10) : r.record_date.slice(0, 7);
    const b = ensureBucket(key);
    b.revenue += r.revenue ?? 0;
    if (typeof r.cogs === 'number') {
      b.cogs += r.cogs;
      b.hasCogs = true;
    }
    b.opex += r.operating_expenses ?? 0;
    b.marketing += r.marketing_spend ?? 0;
    if (typeof r.inventory_value === 'number') {
      b.inventoryValues.push(r.inventory_value);
    }
  }

  if (salesRecords.length === 0 && incomeRows.length > 0) {
    for (const stmt of incomeRows) {
      const ym = String(stmt.period_end ?? stmt.period_start ?? '').slice(0, 7);
      if (!ym) continue;
      const b = ensureBucket(ym);
      b.revenue += typeof stmt.revenue === 'number' ? stmt.revenue : 0;
      if (typeof stmt.cogs === 'number') {
        b.cogs += stmt.cogs;
        b.hasCogs = true;
      }
      b.opex += typeof stmt.operating_expenses === 'number' ? stmt.operating_expenses : 0;
      b.marketing += typeof stmt.marketing_spend === 'number' ? stmt.marketing_spend : 0;
    }
  }

  // Merge balance sheet / inventory_records inventory snapshots by month
  for (const bs of balanceRows) {
    const ym = String(bs.as_of_date ?? '').slice(0, 7);
    if (ym && typeof bs.inventory_value === 'number') {
      ensureBucket(ym).inventoryValues.push(bs.inventory_value);
    }
  }
  const invByMonth = new Map<string, number>();
  for (const inv of inventoryRecords) {
    const ym = String(inv.as_of_date ?? '').slice(0, 7);
    if (ym && typeof inv.total_inventory_value === 'number') {
      invByMonth.set(ym, (invByMonth.get(ym) ?? 0) + inv.total_inventory_value);
    }
  }
  for (const [ym, totalVal] of invByMonth.entries()) {
    ensureBucket(ym).inventoryValues = [totalVal];
  }

  const periods = Array.from(monthBuckets.keys()).sort();
  const totalPeriods = periods.length;
  const hasEnoughHistoryForComparison = totalPeriods >= 2;
  const hasEnoughHistoryForStats = totalPeriods >= 4;

  const revSeries = periods.map((p) => monthBuckets.get(p)!.revenue);
  const opexSeries = periods.map((p) => monthBuckets.get(p)!.opex);
  const marginSeries = periods.map((p) => {
    const b = monthBuckets.get(p)!;
    if (!b.hasCogs || b.revenue <= 0) return null;
    return ((b.revenue - b.cogs) / b.revenue) * 100;
  });

  const invSeries = periods.map((p) => {
    const vals = monthBuckets.get(p)!.inventoryValues;
    return vals.length > 0 ? vals[vals.length - 1] : null;
  });

  // Baseline statistics computed across prior history (or all periods when >= 4)
  const revStats = hasEnoughHistoryForStats ? computeMeanAndStdDev(revSeries) : null;
  const revIqr = hasEnoughHistoryForStats
    ? computeQuartilesAndIqr(revSeries, thresholds.iqrMultiplier)
    : null;

  const opexStats = hasEnoughHistoryForStats ? computeMeanAndStdDev(opexSeries) : null;
  const opexIqr = hasEnoughHistoryForStats
    ? computeQuartilesAndIqr(opexSeries, thresholds.iqrMultiplier)
    : null;

  const validInvValues = invSeries.filter((v): v is number => v !== null);
  const invStats = validInvValues.length >= 4 ? computeMeanAndStdDev(validInvValues) : null;
  const invIqr =
    validInvValues.length >= 4
      ? computeQuartilesAndIqr(validInvValues, thresholds.iqrMultiplier)
      : null;

  const historicalRows: HistoricalPeriodRow[] = periods.map((period, idx) => {
    const b = monthBuckets.get(period)!;
    const ma = computeTrailingMovingAverage(revSeries, idx, thresholds.movingAverageWindow);
    const gm = marginSeries[idx];
    const z =
      revStats && revStats.stdDev > 1e-6
        ? Number(((b.revenue - revStats.mean) / revStats.stdDev).toFixed(2))
        : null;
    const isOutlier =
      revIqr !== null &&
      revIqr.iqr > 1e-6 &&
      (b.revenue < revIqr.lowerFence || b.revenue > revIqr.upperFence);

    return {
      period,
      label: formatPeriodLabel(period),
      revenue: Number(b.revenue.toFixed(2)),
      revenueMovingAvg: ma !== null ? Number(ma.toFixed(2)) : null,
      grossMarginPct: gm !== null ? Number(gm.toFixed(1)) : null,
      operatingExpenses: Number(b.opex.toFixed(2)),
      cogs: Number(b.cogs.toFixed(2)),
      netProfit: Number((b.revenue - b.cogs - b.opex - b.marketing).toFixed(2)),
      inventoryValue: invSeries[idx] !== null ? Number(invSeries[idx]!.toFixed(2)) : null,
      revenueZScore: z,
      isRevenueIqrOutlier: isOutlier,
    };
  });

  const alerts: PerformanceAlert[] = [];

  if (hasEnoughHistoryForComparison) {
    const latestIdx = periods.length - 1;
    const prevIdx = latestIdx - 1;
    const latestRow = historicalRows[latestIdx];
    const prevRow = historicalRows[prevIdx];
    const periodLabel = `${latestRow.label} vs ${prevRow.label}`;

    // 1. Revenue increase / decrease & statistical outlier check
    const revPct =
      prevRow.revenue > 0
        ? ((latestRow.revenue - prevRow.revenue) / prevRow.revenue) * 100
        : null;
    const priorRevWindow =
      latestIdx >= 1
        ? computeTrailingMovingAverage(revSeries, prevIdx, thresholds.movingAverageWindow)
        : null;

    // Exclude latest point from baseline mean/std so an extreme spike doesn't mask itself
    const baselineRevStats =
      revSeries.length >= 4 ? computeMeanAndStdDev(revSeries.slice(0, latestIdx)) : null;
    const baselineRevIqr =
      revSeries.length >= 5
        ? computeQuartilesAndIqr(revSeries.slice(0, latestIdx), thresholds.iqrMultiplier)
        : revIqr;

    const latestRevZ =
      baselineRevStats && baselineRevStats.stdDev > 1e-6
        ? (latestRow.revenue - baselineRevStats.mean) / baselineRevStats.stdDev
        : latestRow.revenueZScore;
    const revOutsideIqr =
      baselineRevIqr !== null &&
      baselineRevIqr.iqr > 1e-6 &&
      (latestRow.revenue < baselineRevIqr.lowerFence ||
        latestRow.revenue > baselineRevIqr.upperFence);

    const revAbsPct = revPct !== null ? Math.abs(revPct) : 0;
    const revZTriggered =
      latestRevZ !== null &&
      Math.abs(latestRevZ) >= thresholds.zScoreThreshold &&
      revAbsPct >= 5;

    if (
      (revPct !== null && revAbsPct >= thresholds.revenueChangePct) ||
      revZTriggered ||
      (revOutsideIqr && revAbsPct >= 5)
    ) {
      const isDrop = (revPct ?? 0) < 0 || (latestRevZ ?? 0) < 0;
      const revZText = revZTriggered
        ? ` (Z = ${isDrop ? '' : '+'}${latestRevZ!.toFixed(2)}σ)`
        : '';
      alerts.push({
        id: `alert-rev-${latestRow.period}`,
        category: 'revenue',
        metricName: alertCopy.monthlyRevenueTitle,
        observedValue: formatCurrency(latestRow.revenue, currency),
        comparisonValue: `${formatCurrency(prevRow.revenue, currency)} (${alertCopy.priorSuffix})${
          priorRevWindow !== null ? ` / ${formatCurrency(priorRevWindow, currency)} (${alertCopy.maSuffix})` : ''
        }`,
        timePeriod: periodLabel,
        reason: alertCopy.revenueReason(
          isDrop,
          Math.abs(revPct ?? 0),
          revPct ?? 0,
          prevRow.label,
          revZText
        ),
        severity: isDrop ? (revAbsPct >= thresholds.revenueChangePct * 1.5 ? 'critical' : 'warning') : 'positive',
        supportingData: {
          method: [
            alertCopy.methodPeriodPct,
            revZTriggered ? alertCopy.methodZScore : null,
            revOutsideIqr ? alertCopy.methodIqrFence : null,
            priorRevWindow !== null ? `${thresholds.movingAverageWindow}-${alertCopy.methodPeriodMaSuffix}` : null,
          ]
            .filter(Boolean)
            .join(' + '),
          zScore: latestRevZ !== null ? Number(latestRevZ.toFixed(2)) : null,
          iqrBounds: baselineRevIqr
            ? `[${formatCurrency(baselineRevIqr.lowerFence, currency)}, ${formatCurrency(baselineRevIqr.upperFence, currency)}]`
            : null,
          movingAverage: priorRevWindow !== null ? formatCurrency(priorRevWindow, currency) : null,
          pctChange: revPct !== null ? Number(revPct.toFixed(1)) : null,
          sampleCount: totalPeriods,
          dataNote: alertCopy.noteRevenue,
        },
      });
    }

    // 2. Declining profit margins check
    if (latestRow.grossMarginPct !== null && prevRow.grossMarginPct !== null) {
      const marginDiffPts = latestRow.grossMarginPct - prevRow.grossMarginPct;
      if (marginDiffPts <= -thresholds.marginDropPts) {
        alerts.push({
          id: `alert-margin-${latestRow.period}`,
          category: 'margin',
          metricName: alertCopy.grossProfitMarginTitle,
          observedValue: `${latestRow.grossMarginPct.toFixed(1)}%`,
          comparisonValue: `${prevRow.grossMarginPct.toFixed(1)}%`,
          timePeriod: periodLabel,
          reason: alertCopy.marginReason(Math.abs(marginDiffPts), thresholds.marginDropPts),
          severity:
            Math.abs(marginDiffPts) >= thresholds.marginDropPts * 2 ? 'critical' : 'warning',
          supportingData: {
            method: alertCopy.methodPctDelta,
            zScore: null,
            iqrBounds: null,
            movingAverage: null,
            pctChange: Number(marginDiffPts.toFixed(1)),
            sampleCount: totalPeriods,
            dataNote: alertCopy.marginNote(
              formatCurrency(latestRow.revenue, currency),
              formatCurrency(latestRow.cogs, currency)
            ),
          },
        });
      }
    }

    // 3. Unusual expense changes check
    const opexPct =
      prevRow.operatingExpenses > 0
        ? ((latestRow.operatingExpenses - prevRow.operatingExpenses) /
            prevRow.operatingExpenses) *
          100
        : null;
    const baselineOpexStats =
      opexSeries.length >= 4 ? computeMeanAndStdDev(opexSeries.slice(0, latestIdx)) : opexStats;
    const baselineOpexIqr =
      opexSeries.length >= 5
        ? computeQuartilesAndIqr(opexSeries.slice(0, latestIdx), thresholds.iqrMultiplier)
        : opexIqr;

    const opexZ =
      baselineOpexStats && baselineOpexStats.stdDev > 1e-6
        ? (latestRow.operatingExpenses - baselineOpexStats.mean) / baselineOpexStats.stdDev
        : null;
    const opexOutlier =
      baselineOpexIqr !== null &&
      baselineOpexIqr.iqr > 1e-6 &&
      latestRow.operatingExpenses > baselineOpexIqr.upperFence;

    if (
      (opexPct !== null && opexPct >= thresholds.expenseSpikePct) ||
      (opexZ !== null && opexZ >= thresholds.zScoreThreshold && (opexPct ?? 0) >= 5) ||
      (opexOutlier && (opexPct ?? 0) >= 5)
    ) {
      const opexZText =
        opexZ !== null && opexZ >= thresholds.zScoreThreshold
          ? ` (Z = +${opexZ.toFixed(2)}σ)`
          : '';
      alerts.push({
        id: `alert-opex-${latestRow.period}`,
        category: 'expense',
        metricName: alertCopy.operatingExpensesTitle,
        observedValue: formatCurrency(latestRow.operatingExpenses, currency),
        comparisonValue: formatCurrency(prevRow.operatingExpenses, currency),
        timePeriod: periodLabel,
        reason: alertCopy.opexReason(opexPct ?? 0, prevRow.label, opexZText),
        severity:
          (opexPct ?? 0) >= thresholds.expenseSpikePct * 1.8 ? 'critical' : 'warning',
        supportingData: {
          method: [
            alertCopy.methodPeriodPct,
            opexZ !== null && opexZ >= thresholds.zScoreThreshold ? alertCopy.methodZScore : null,
            opexOutlier ? alertCopy.methodIqrUpperFence : null,
          ]
            .filter(Boolean)
            .join(' + '),
          zScore: opexZ !== null ? Number(opexZ.toFixed(2)) : null,
          iqrBounds: baselineOpexIqr
            ? `${alertCopy.upperFenceLabel} ${formatCurrency(baselineOpexIqr.upperFence, currency)}`
            : null,
          movingAverage: null,
          pctChange: opexPct !== null ? Number(opexPct.toFixed(1)) : null,
          sampleCount: totalPeriods,
          dataNote: alertCopy.noteOpex,
        },
      });
    }

    // 4. Unusual inventory changes check
    if (latestRow.inventoryValue !== null && prevRow.inventoryValue !== null && prevRow.inventoryValue > 0) {
      const invPct =
        ((latestRow.inventoryValue - prevRow.inventoryValue) / prevRow.inventoryValue) * 100;
      const baselineInvStats =
        validInvValues.length >= 4
          ? computeMeanAndStdDev(validInvValues.slice(0, validInvValues.length - 1))
          : invStats;
      const invZ =
        baselineInvStats && baselineInvStats.stdDev > 1e-6
          ? (latestRow.inventoryValue - baselineInvStats.mean) / baselineInvStats.stdDev
          : null;
      const invOutlier =
        invIqr !== null &&
        invIqr.iqr > 1e-6 &&
        (latestRow.inventoryValue < invIqr.lowerFence ||
          latestRow.inventoryValue > invIqr.upperFence);

      if (
        Math.abs(invPct) >= thresholds.inventoryChangePct ||
        (invZ !== null && Math.abs(invZ) >= thresholds.zScoreThreshold && Math.abs(invPct) >= 5) ||
        (invOutlier && Math.abs(invPct) >= 5)
      ) {
        alerts.push({
          id: `alert-inv-${latestRow.period}`,
          category: 'inventory',
          metricName: alertCopy.inventoryValueTitle,
          observedValue: formatCurrency(latestRow.inventoryValue, currency),
          comparisonValue: formatCurrency(prevRow.inventoryValue, currency),
          timePeriod: periodLabel,
          reason: alertCopy.inventoryReason(invPct >= 0, Math.abs(invPct), prevRow.label),
          severity: Math.abs(invPct) >= thresholds.inventoryChangePct * 1.5 ? 'critical' : 'warning',
          supportingData: {
            method: invOutlier
              ? `${alertCopy.methodPeriodPct} + ${alertCopy.methodIqrFence}`
              : alertCopy.methodPeriodPct,
            zScore: invZ !== null ? Number(invZ.toFixed(2)) : null,
            iqrBounds: invIqr
              ? `[${formatCurrency(invIqr.lowerFence, currency)}, ${formatCurrency(invIqr.upperFence, currency)}]`
              : null,
            movingAverage: null,
            pctChange: Number(invPct.toFixed(1)),
            sampleCount: validInvValues.length,
            dataNote: alertCopy.noteInventory,
          },
        });
      }
    }
  }

  // 5. Product trends: low-performing & declining sales products
  const productTrends: ProductTrendRow[] = [];
  if (salesRecords.length > 0 && periods.length > 0) {
    const latestPeriod = periods[periods.length - 1];
    const priorPeriod = periods.length >= 2 ? periods[periods.length - 2] : null;

    const prodMap = new Map<
      string,
      {
        category: string;
        latestRev: number;
        priorRev: number;
        totalRev: number;
        totalCogs: number;
        units: number;
      }
    >();

    for (const r of salesRecords) {
      const name = r.product_name?.trim();
      if (!name) continue;
      if (!prodMap.has(name)) {
        prodMap.set(name, {
          category: r.category?.trim() || 'General',
          latestRev: 0,
          priorRev: 0,
          totalRev: 0,
          totalCogs: 0,
          units: 0,
        });
      }
      const p = prodMap.get(name)!;
      const rev = r.revenue ?? 0;
      const ym = r.record_date.slice(0, 7);
      if (ym === latestPeriod) p.latestRev += rev;
      if (priorPeriod && ym === priorPeriod) p.priorRev += rev;
      p.totalRev += rev;
      p.totalCogs += r.cogs ?? 0;
      p.units += r.quantity ?? 0;
    }

    for (const [productName, p] of prodMap.entries()) {
      const marginPct = p.totalRev > 0 ? ((p.totalRev - p.totalCogs) / p.totalRev) * 100 : 0;
      const changePct =
        priorPeriod && p.priorRev > 0 ? ((p.latestRev - p.priorRev) / p.priorRev) * 100 : null;

      const isDeclining =
        changePct !== null && changePct <= -thresholds.productDeclinePct;
      const isLowMargin = p.totalCogs > 0 && marginPct < thresholds.lowProductMarginPct;

      const status: ProductTrendRow['status'] = isDeclining
        ? 'declining'
        : isLowMargin
          ? 'low_margin'
          : 'healthy';

      productTrends.push({
        productName,
        category: p.category,
        latestRevenue: Number(p.latestRev.toFixed(2)),
        priorRevenue: Number(p.priorRev.toFixed(2)),
        changePct: changePct !== null ? Number(changePct.toFixed(1)) : null,
        totalRevenue: Number(p.totalRev.toFixed(2)),
        grossMarginPct: Number(marginPct.toFixed(1)),
        unitsSold: p.units,
        status,
      });

      if (isDeclining && priorPeriod) {
        alerts.push({
          id: `alert-prod-decl-${productName}`,
          category: 'product',
          metricName: `${alertCopy.productSalesPrefix}: ${productName}`,
          observedValue: formatCurrency(p.latestRev, currency),
          comparisonValue: formatCurrency(p.priorRev, currency),
          timePeriod: `${formatMonthLabel(latestPeriod)} vs ${formatMonthLabel(priorPeriod)}`,
          reason: alertCopy.productDeclineReason(productName, Math.abs(changePct!)),
          severity: 'warning',
          supportingData: {
            method: alertCopy.methodProductChange,
            zScore: null,
            iqrBounds: null,
            movingAverage: null,
            pctChange: Number(changePct!.toFixed(1)),
            sampleCount: periods.length,
            dataNote: alertCopy.productDeclineNote(p.category, p.units),
          },
        });
      } else if (isLowMargin) {
        alerts.push({
          id: `alert-prod-low-${productName}`,
          category: 'product',
          metricName: `${alertCopy.productMarginPrefix}: ${productName}`,
          observedValue: `${marginPct.toFixed(1)}%`,
          comparisonValue: `${thresholds.lowProductMarginPct.toFixed(1)}% ${alertCopy.thresholdSuffix}`,
          timePeriod: periods.length > 1 ? `${periods[0]} → ${latestPeriod}` : latestPeriod,
          reason: alertCopy.productLowMarginReason(productName, marginPct, thresholds.lowProductMarginPct),
          severity: 'warning',
          supportingData: {
            method: alertCopy.methodProductFloor,
            zScore: null,
            iqrBounds: null,
            movingAverage: null,
            pctChange: null,
            sampleCount: p.units,
            dataNote: alertCopy.productLowMarginNote(
              formatCurrency(p.totalRev, currency),
              formatCurrency(p.totalCogs, currency)
            ),
          },
        });
      }
    }

    productTrends.sort((a, b) => (a.changePct ?? 0) - (b.changePct ?? 0));
  }

  // 6. Important KPI changes highlights
  const keyIds = [
    'revenue',
    'gross_profit',
    'ebitda',
    'net_profit',
    'gross_profit_margin',
    'average_order_value',
  ];
  const kpiHighlights: KpiChangeHighlight[] = computedMetrics
    .filter((m) => keyIds.includes(m.id) && m.status === 'computed')
    .map((m) => ({
      metricId: m.id,
      metricName: getLocalizedMetricName(m.id, m.name, language),
      currentFormatted: formatMetricValue(m.value, m.unit, currency),
      previousFormatted:
        m.previousValue !== null
          ? formatMetricValue(m.previousValue, m.unit, currency)
          : 'N/A',
      deltaPct: m.deltaPct,
      isSignificant:
        m.deltaPct !== null && Math.abs(m.deltaPct) >= thresholds.revenueChangePct,
    }));

  for (const h of kpiHighlights) {
    if (h.isSignificant && h.deltaPct !== null && h.metricId !== 'revenue') {
      alerts.push({
        id: `alert-kpi-${h.metricId}`,
        category: 'kpi',
        metricName: h.metricName,
        observedValue: h.currentFormatted,
        comparisonValue: h.previousFormatted,
        timePeriod: alertCopy.currentVsPriorPeriod,
        reason: alertCopy.kpiReason(h.metricName, formatDeltaPercent(h.deltaPct)),
        severity: h.deltaPct >= 0 ? 'positive' : 'warning',
        supportingData: {
          method: alertCopy.methodKpiDelta,
          zScore: null,
          iqrBounds: null,
          movingAverage: null,
          pctChange: Number(h.deltaPct.toFixed(1)),
          sampleCount: totalPeriods,
          dataNote: alertCopy.noteKpi,
        },
      });
    }
  }

  const inventorySeries = historicalRows
    .filter((r) => r.inventoryValue !== null)
    .map((r) => ({
      label: r.label,
      period: r.period,
      inventoryValue: r.inventoryValue!,
    }));

  // Sort alerts: critical -> warning -> positive -> info
  const order: Record<PerformanceAlert['severity'], number> = {
    critical: 0,
    warning: 1,
    positive: 2,
    info: 3,
  };
  alerts.sort((a, b) => order[a.severity] - order[b.severity]);

  return {
    hasEnoughHistoryForComparison,
    hasEnoughHistoryForStats,
    totalPeriods,
    alerts,
    historicalRows,
    productTrends,
    kpiHighlights,
    inventorySeries,
  };
}
