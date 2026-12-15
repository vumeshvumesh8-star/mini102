import { formatMonthLabel } from '@/lib/formatters';
import type {
  AnomalyItem,
  DatasetInfo,
  DateRangeFilter,
  ForecastPoint,
  TimeSeriesPoint,
} from '@/types/bi';
import { filterSalesRecordsByDateRange } from './inputExtractor';

export type ForecastTarget =
  | 'revenue'
  | 'sales_units'
  | 'gross_profit'
  | 'net_profit'
  | 'product_sales';

export type ForecastModelId =
  | 'auto'
  | 'ols_linear'
  | 'holt_linear'
  | 'moving_average'
  | 'naive_last';

export interface MonthlyTargetPoint {
  period: string;
  label: string;
  value: number;
}

export interface ModelAccuracySummary {
  modelId: Exclude<ForecastModelId, 'auto'>;
  modelName: string;
  mae: number;
  rmse: number;
  isBaseline: boolean;
  isSelected: boolean;
}

export interface BacktestComparisonRow {
  period: string;
  label: string;
  actual: number;
  predicted: number;
  baselinePredicted: number;
  error: number;
}

export interface FutureForecastRow {
  period: string;
  label: string;
  predicted: number;
  lowerBound: number | null;
  upperBound: number | null;
}

export interface Stage8ForecastPoint {
  period: string;
  label: string;
  actual: number | null;
  predicted: number | null;
  baselinePredicted: number | null;
  lowerBound: number | null;
  upperBound: number | null;
}

export interface Stage8ForecastReport {
  isReady: boolean;
  blockedReason?: string;
  target: ForecastTarget;
  targetLabel: string;
  unit: 'currency' | 'number';
  isDemoData: boolean;
  estimateDisclaimer: string;
  modelUsed: Exclude<ForecastModelId, 'auto'> | null;
  modelLabel: string;
  baselineLabel: string;
  dataPeriodUsed: string;
  trainPeriodRange: string;
  testPeriodRange: string;
  trainCount: number;
  testCount: number;
  missingPeriods: string[];
  limitations: string[];
  accuracy: {
    modelMae: number;
    modelRmse: number;
    baselineMae: number;
    baselineRmse: number;
    beatsBaseline: boolean;
    rSquared: number | null;
  } | null;
  modelComparisons: ModelAccuracySummary[];
  backtestRows: BacktestComparisonRow[];
  futureRows: FutureForecastRow[];
  chartPoints: Stage8ForecastPoint[];
}

function addMonths(ym: string, offset: number): string {
  const [y, m] = ym.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1 + offset, 1));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`;
}

function addDays(ymd: string, offset: number): string {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + offset));
  return dt.toISOString().slice(0, 10);
}

function formatDayLabel(ymd: string): string {
  const [y, m, d] = ymd.split('-').map(Number);
  if (!y || !m || !d) return ymd;
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit',
    timeZone: 'UTC',
  });
}

export function detectMissingCalendarMonths(sortedMonths: string[]): string[] {
  if (sortedMonths.length < 2) return [];
  const present = new Set(sortedMonths);
  const missing: string[] = [];
  let cursor = sortedMonths[0];
  const last = sortedMonths[sortedMonths.length - 1];
  let safety = 0;

  while (cursor < last && safety < 240) {
    cursor = addMonths(cursor, 1);
    if (!present.has(cursor)) {
      missing.push(cursor);
    }
    safety += 1;
  }
  return missing;
}

export function extractTargetMonthlySeries(
  datasets: DatasetInfo[],
  dateRange: DateRangeFilter,
  target: ForecastTarget,
  productName?: string
): {
  series: MonthlyTargetPoint[];
  missingPeriods: string[];
  unavailableReason?: string;
  unit: 'currency' | 'number';
  targetLabel: string;
} {
  const salesRaw = datasets
    .filter((d) => d.datasetType === 'sales_transactions')
    .flatMap((d) => d.records);
  const { current: salesRecords } = filterSalesRecordsByDateRange(salesRaw, dateRange);

  const incomeRows = datasets
    .filter((d) => d.datasetType === 'income_statements')
    .flatMap((d) => d.importedRows)
    .sort((a, b) => String(a.period_start ?? '').localeCompare(String(b.period_start ?? '')));

  const buckets = new Map<string, number>();

  const targetMeta: Record<ForecastTarget, { label: string; unit: 'currency' | 'number' }> = {
    revenue: { label: 'Monthly Revenue', unit: 'currency' },
    sales_units: { label: 'Monthly Sales Volume (Units)', unit: 'number' },
    gross_profit: { label: 'Monthly Gross Profit', unit: 'currency' },
    net_profit: { label: 'Monthly Net Profit', unit: 'currency' },
    product_sales: {
      label: productName ? `Product Sales: ${productName}` : 'Product-Level Sales',
      unit: 'currency',
    },
  };

  const { label: targetLabel, unit } = targetMeta[target];

  if (target === 'revenue') {
    if (incomeRows.length >= salesRecords.length && incomeRows.length > 0) {
      for (const stmt of incomeRows) {
        const ym = String(stmt.period_end ?? stmt.period_start ?? '').slice(0, 7);
        if (ym && typeof stmt.revenue === 'number') {
          buckets.set(ym, (buckets.get(ym) ?? 0) + stmt.revenue);
        }
      }
    } else {
      for (const r of salesRecords) {
        if (r.record_date && typeof r.revenue === 'number') {
          const ym = r.record_date.slice(0, 7);
          buckets.set(ym, (buckets.get(ym) ?? 0) + r.revenue);
        }
      }
    }
  } else if (target === 'sales_units') {
    let hasUnits = false;
    for (const r of salesRecords) {
      if (r.record_date && typeof r.quantity === 'number') {
        hasUnits = true;
        const ym = r.record_date.slice(0, 7);
        buckets.set(ym, (buckets.get(ym) ?? 0) + r.quantity);
      }
    }
    if (!hasUnits) {
      return {
        series: [],
        missingPeriods: [],
        unit,
        targetLabel,
        unavailableReason: 'Sales volume forecasting requires a mapped quantity/units column.',
      };
    }
  } else if (target === 'gross_profit' || target === 'net_profit') {
    if (incomeRows.length > 0) {
      for (const stmt of incomeRows) {
        const ym = String(stmt.period_end ?? stmt.period_start ?? '').slice(0, 7);
        if (!ym) continue;
        if (target === 'gross_profit') {
          const gp =
            typeof stmt.gross_profit === 'number'
              ? stmt.gross_profit
              : typeof stmt.revenue === 'number' && typeof stmt.cogs === 'number'
                ? stmt.revenue - stmt.cogs
                : null;
          if (gp !== null) buckets.set(ym, (buckets.get(ym) ?? 0) + gp);
        } else {
          if (typeof stmt.net_profit === 'number') {
            buckets.set(ym, (buckets.get(ym) ?? 0) + stmt.net_profit);
          }
        }
      }
    } else {
      // Derive strictly from sales_transactions only when required cost fields actually exist
      const hasCogs = salesRecords.some((r) => typeof r.cogs === 'number');
      const hasOpex = salesRecords.some((r) => typeof r.operating_expenses === 'number');
      if (!hasCogs || (target === 'net_profit' && !hasOpex)) {
        return {
          series: [],
          missingPeriods: [],
          unit,
          targetLabel,
          unavailableReason:
            target === 'gross_profit'
              ? 'Profit forecasting requires COGS data (from Sales Transactions or Income Statements).'
              : 'Net Profit forecasting requires Income Statements or Sales Transactions with COGS and Operating Expenses.',
        };
      }
      for (const r of salesRecords) {
        if (!r.record_date || typeof r.revenue !== 'number' || typeof r.cogs !== 'number') continue;
        const ym = r.record_date.slice(0, 7);
        const profit =
          target === 'gross_profit'
            ? r.revenue - r.cogs
            : r.revenue - r.cogs - (r.operating_expenses ?? 0) - (r.marketing_spend ?? 0);
        buckets.set(ym, (buckets.get(ym) ?? 0) + profit);
      }
    }
  } else if (target === 'product_sales') {
    if (!productName) {
      return {
        series: [],
        missingPeriods: [],
        unit,
        targetLabel,
        unavailableReason: 'Select a product from the dataset to generate product-level sales forecasts.',
      };
    }
    for (const r of salesRecords) {
      if (r.product_name?.trim() === productName && r.record_date && typeof r.revenue === 'number') {
        const ym = r.record_date.slice(0, 7);
        buckets.set(ym, (buckets.get(ym) ?? 0) + r.revenue);
      }
    }
  }

  const periods = Array.from(buckets.keys()).sort();
  const missingPeriods = detectMissingCalendarMonths(periods);
  const series: MonthlyTargetPoint[] = periods.map((period) => ({
    period,
    label: formatMonthLabel(period),
    value: Number(buckets.get(period)!.toFixed(2)),
  }));

  return { series, missingPeriods, unit, targetLabel };
}

function extractTargetDailySeries(
  datasets: DatasetInfo[],
  dateRange: DateRangeFilter,
  target: ForecastTarget,
  productName?: string
): MonthlyTargetPoint[] {
  const salesRaw = datasets
    .filter((d) => d.datasetType === 'sales_transactions')
    .flatMap((d) => d.records);
  const { current: salesRecords } = filterSalesRecordsByDateRange(salesRaw, dateRange);
  if (salesRecords.length === 0) return [];

  const buckets = new Map<string, number>();
  for (const r of salesRecords) {
    if (!r.record_date || r.record_date.length < 10) continue;
    const dayKey = r.record_date.slice(0, 10);
    let val: number | null = null;
    if (target === 'revenue' && typeof r.revenue === 'number') {
      val = r.revenue;
    } else if (target === 'sales_units' && typeof r.quantity === 'number') {
      val = r.quantity;
    } else if (target === 'gross_profit' && typeof r.revenue === 'number' && typeof r.cogs === 'number') {
      val = r.revenue - r.cogs;
    } else if (
      target === 'net_profit' &&
      typeof r.revenue === 'number' &&
      typeof r.cogs === 'number' &&
      typeof r.operating_expenses === 'number'
    ) {
      val = r.revenue - r.cogs - r.operating_expenses - (r.marketing_spend ?? 0);
    } else if (target === 'product_sales' && productName && r.product_name?.trim() === productName && typeof r.revenue === 'number') {
      val = r.revenue;
    }
    if (val !== null) {
      buckets.set(dayKey, (buckets.get(dayKey) ?? 0) + val);
    }
  }

  return Array.from(buckets.keys())
    .sort()
    .slice(-90)
    .map((day) => ({
      period: day,
      label: formatDayLabel(day),
      value: Number(buckets.get(day)!.toFixed(2)),
    }));
}

function calcMaeAndRmse(actuals: number[], preds: number[]): { mae: number; rmse: number } {
  if (actuals.length === 0) return { mae: 0, rmse: 0 };
  let absSum = 0;
  let sqSum = 0;
  for (let i = 0; i < actuals.length; i += 1) {
    const err = actuals[i] - preds[i];
    absSum += Math.abs(err);
    sqSum += err * err;
  }
  return {
    mae: Number((absSum / actuals.length).toFixed(2)),
    rmse: Number(Math.sqrt(sqSum / actuals.length).toFixed(2)),
  };
}

function runNaiveLast(train: number[], steps: number): number[] {
  const last = train[train.length - 1] ?? 0;
  return Array.from({ length: steps }, () => last);
}

function runMovingAverage(train: number[], steps: number, window = 3): number[] {
  const history = [...train];
  const out: number[] = [];
  for (let s = 0; s < steps; s += 1) {
    const slice = history.slice(-Math.min(window, history.length));
    const avg = slice.reduce((a, b) => a + b, 0) / Math.max(1, slice.length);
    out.push(avg);
    history.push(avg);
  }
  return out;
}

function fitOlsLinear(train: number[]): {
  slope: number;
  intercept: number;
  stdErr: number;
  meanX: number;
  sxx: number;
  rSquared: number;
} {
  const n = train.length;
  const xs = train.map((_, i) => i);
  const meanX = xs.reduce((a, b) => a + b, 0) / n;
  const meanY = train.reduce((a, b) => a + b, 0) / n;

  let sxy = 0;
  let sxx = 0;
  for (let i = 0; i < n; i += 1) {
    sxy += (xs[i] - meanX) * (train[i] - meanY);
    sxx += (xs[i] - meanX) ** 2;
  }

  const slope = sxx > 0 ? sxy / sxx : 0;
  const intercept = meanY - slope * meanX;
  const fitted = xs.map((x) => slope * x + intercept);
  const sse = train.reduce((acc, y, i) => acc + (y - fitted[i]) ** 2, 0);
  const sst = train.reduce((acc, y) => acc + (y - meanY) ** 2, 0);
  const stdErr = n > 2 ? Math.sqrt(sse / (n - 2)) : 0;
  const rSquared = sst > 0 ? Math.max(0, Math.min(1, 1 - sse / sst)) : 0;

  return { slope, intercept, stdErr, meanX, sxx, rSquared };
}

function runHoltLinear(
  train: number[],
  steps: number,
  alpha = 0.45,
  beta = 0.25
): { preds: number[]; residualStd: number } {
  let level = train[0];
  let trend = train.length > 1 ? train[1] - train[0] : 0;
  const residuals: number[] = [];

  for (let i = 1; i < train.length; i += 1) {
    const forecastOneStep = level + trend;
    residuals.push(train[i] - forecastOneStep);
    const nextLevel = alpha * train[i] + (1 - alpha) * (level + trend);
    const nextTrend = beta * (nextLevel - level) + (1 - beta) * trend;
    level = nextLevel;
    trend = nextTrend;
  }

  const preds: number[] = [];
  for (let h = 1; h <= steps; h += 1) {
    preds.push(level + h * trend);
  }

  const sse = residuals.reduce((acc, r) => acc + r * r, 0);
  const residualStd = residuals.length > 1 ? Math.sqrt(sse / (residuals.length - 1)) : 0;
  return { preds, residualStd };
}

const MODEL_NAMES: Record<Exclude<ForecastModelId, 'auto'>, string> = {
  ols_linear: 'OLS Linear Trend Regression',
  holt_linear: "Holt's Exponential Smoothing",
  moving_average: '3-Month Moving Average (Baseline)',
  naive_last: 'Naive Last-Period Persistence (Baseline)',
};

/**
 * Generates an explainable chronological forecast with train/test validation,
 * baseline accuracy comparison (MAE / RMSE), and prediction intervals.
 */
export function generateStage8Forecast(
  datasets: DatasetInfo[],
  dateRange: DateRangeFilter,
  target: ForecastTarget,
  horizonMonths = 6,
  requestedModel: ForecastModelId = 'auto',
  productName?: string,
  isDemoData = false
): Stage8ForecastReport {
  const monthlyResult = extractTargetMonthlySeries(datasets, dateRange, target, productName);
  const dailyFallback =
    !monthlyResult.unavailableReason && monthlyResult.series.length < 4
      ? extractTargetDailySeries(datasets, dateRange, target, productName)
      : [];
  const isDailySeries = dailyFallback.length >= 4;
  const series = isDailySeries ? dailyFallback : monthlyResult.series;
  const missingPeriods = isDailySeries ? [] : monthlyResult.missingPeriods;
  const unavailableReason = monthlyResult.unavailableReason;
  const unit = monthlyResult.unit;
  const targetLabel = isDailySeries
    ? `${monthlyResult.targetLabel.replace(/^Monthly /, 'Daily ')}`
    : monthlyResult.targetLabel;

  const estimateDisclaimer =
    'All forecast numbers are statistical estimates derived from historical patterns and are not guaranteed future results.';

  if (unavailableReason || series.length < 4) {
    return {
      isReady: false,
      blockedReason:
        unavailableReason ??
        `Insufficient historical data for ${targetLabel}: found ${series.length} monthly period(s), while at least 4 chronological periods are required to evaluate a baseline and forecast safely.`,
      target,
      targetLabel,
      unit,
      isDemoData,
      estimateDisclaimer,
      modelUsed: null,
      modelLabel: 'N/A',
      baselineLabel: 'N/A',
      dataPeriodUsed:
        series.length > 0
          ? `${series[0].period} → ${series[series.length - 1].period}`
          : 'None',
      trainPeriodRange: 'N/A',
      testPeriodRange: 'N/A',
      trainCount: 0,
      testCount: 0,
      missingPeriods,
      limitations: [
        'Forecasting is intentionally disabled on empty or inadequate datasets to prevent fabricated projections.',
      ],
      accuracy: null,
      modelComparisons: [],
      backtestRows: [],
      futureRows: [],
      chartPoints: [],
    };
  }

  const n = series.length;
  const values = series.map((s) => s.value);

  // Strict chronological train / test split (no shuffling)
  const testCount = n >= 6 ? Math.max(2, Math.floor(n * 0.25)) : 1;
  const trainCount = n - testCount;
  const trainValues = values.slice(0, trainCount);
  const testValues = values.slice(trainCount);

  const trainPeriodRange = `${series[0].period} → ${series[trainCount - 1].period}`;
  const testPeriodRange = `${series[trainCount].period} → ${series[n - 1].period}`;
  const dataPeriodUsed = `${series[0].period} → ${series[n - 1].period}`;

  // Evaluate candidate models on chronological holdout test set
  const baselineId: Exclude<ForecastModelId, 'auto'> = 'moving_average';
  const baselineTestPreds = runMovingAverage(trainValues, testCount, 3);
  const baselineAcc = calcMaeAndRmse(testValues, baselineTestPreds);

  const naiveTestPreds = runNaiveLast(trainValues, testCount);
  const naiveAcc = calcMaeAndRmse(testValues, naiveTestPreds);

  const candidates: Array<{
    id: Exclude<ForecastModelId, 'auto'>;
    preds: number[];
    mae: number;
    rmse: number;
    isBaseline: boolean;
  }> = [
    {
      id: 'moving_average',
      preds: baselineTestPreds,
      mae: baselineAcc.mae,
      rmse: baselineAcc.rmse,
      isBaseline: true,
    },
    {
      id: 'naive_last',
      preds: naiveTestPreds,
      mae: naiveAcc.mae,
      rmse: naiveAcc.rmse,
      isBaseline: true,
    },
  ];

  const canUseTrendModels = n >= 6;
  if (canUseTrendModels) {
    const ols = fitOlsLinear(trainValues);
    const olsTestPreds = Array.from(
      { length: testCount },
      (_, idx) => ols.slope * (trainCount + idx) + ols.intercept
    );
    const olsAcc = calcMaeAndRmse(testValues, olsTestPreds);
    candidates.push({
      id: 'ols_linear',
      preds: olsTestPreds,
      mae: olsAcc.mae,
      rmse: olsAcc.rmse,
      isBaseline: false,
    });

    const holt = runHoltLinear(trainValues, testCount);
    const holtAcc = calcMaeAndRmse(testValues, holt.preds);
    candidates.push({
      id: 'holt_linear',
      preds: holt.preds,
      mae: holtAcc.mae,
      rmse: holtAcc.rmse,
      isBaseline: false,
    });
  }

  // Choose model: respect explicit selection when supported; otherwise pick lowest holdout RMSE
  let selectedCandidate = candidates[0];
  if (requestedModel !== 'auto') {
    const found = candidates.find((c) => c.id === requestedModel);
    if (found) {
      selectedCandidate = found;
    }
  } else {
    selectedCandidate = [...candidates].sort((a, b) => a.rmse - b.rmse)[0];
  }

  const modelUsed = selectedCandidate.id;
  const fullOls = fitOlsLinear(values);
  const fullHolt = runHoltLinear(values, horizonMonths);

  // Backtest rows (chronological holdout comparison)
  const backtestRows: BacktestComparisonRow[] = series.slice(trainCount).map((pt, idx) => {
    const pred = Number(selectedCandidate.preds[idx].toFixed(2));
    const basePred = Number(baselineTestPreds[idx].toFixed(2));
    return {
      period: pt.period,
      label: pt.label,
      actual: pt.value,
      predicted: pred,
      baselinePredicted: basePred,
      error: Number((pt.value - pred).toFixed(2)),
    };
  });

  // Refit chosen model on full chronological history for future projections
  let futurePreds: number[] = [];
  let futureLowers: Array<number | null> = [];
  let futureUppers: Array<number | null> = [];
  let fullFitted: Array<number | null> = Array.from({ length: n }, () => null);
  let rSquared: number | null = null;

  if (modelUsed === 'ols_linear') {
    rSquared = Number(fullOls.rSquared.toFixed(3));
    fullFitted = values.map((_, i) => Number((fullOls.slope * i + fullOls.intercept).toFixed(2)));
    for (let h = 1; h <= horizonMonths; h += 1) {
      const x = n - 1 + h;
      const pred = fullOls.slope * x + fullOls.intercept;
      const margin =
        1.96 *
        fullOls.stdErr *
        Math.sqrt(1 + 1 / n + (x - fullOls.meanX) ** 2 / Math.max(1, fullOls.sxx));
      futurePreds.push(pred);
      futureLowers.push(Number((pred - margin).toFixed(2)));
      futureUppers.push(Number((pred + margin).toFixed(2)));
    }
  } else if (modelUsed === 'holt_linear') {
    futurePreds = fullHolt.preds;
    const sigma = Math.max(fullHolt.residualStd, selectedCandidate.rmse * 0.85);
    for (let h = 1; h <= horizonMonths; h += 1) {
      const margin = 1.96 * sigma * Math.sqrt(h);
      futureLowers.push(Number((futurePreds[h - 1] - margin).toFixed(2)));
      futureUppers.push(Number((futurePreds[h - 1] + margin).toFixed(2)));
    }
    // Populate holdout fitted predictions for visual historical-vs-predicted comparison
    for (let idx = 0; idx < testCount; idx += 1) {
      fullFitted[trainCount + idx] = Number(selectedCandidate.preds[idx].toFixed(2));
    }
  } else if (modelUsed === 'moving_average') {
    futurePreds = runMovingAverage(values, horizonMonths, 3);
    futureLowers = futurePreds.map(() => null);
    futureUppers = futurePreds.map(() => null);
    for (let idx = 0; idx < testCount; idx += 1) {
      fullFitted[trainCount + idx] = Number(baselineTestPreds[idx].toFixed(2));
    }
  } else {
    futurePreds = runNaiveLast(values, horizonMonths);
    futureLowers = futurePreds.map(() => null);
    futureUppers = futurePreds.map(() => null);
    for (let idx = 0; idx < testCount; idx += 1) {
      fullFitted[trainCount + idx] = Number(naiveTestPreds[idx].toFixed(2));
    }
  }

  const lastPeriod = series[series.length - 1].period;
  const futureRows: FutureForecastRow[] = futurePreds.map((pred, idx) => {
    const futurePeriod = isDailySeries ? addDays(lastPeriod, idx + 1) : addMonths(lastPeriod, idx + 1);
    return {
      period: futurePeriod,
      label: isDailySeries ? formatDayLabel(futurePeriod) : formatMonthLabel(futurePeriod),
      predicted: Number(pred.toFixed(2)),
      lowerBound: futureLowers[idx],
      upperBound: futureUppers[idx],
    };
  });

  const fullBaselineFuture = runMovingAverage(values, horizonMonths, 3);
  const chartPoints: Stage8ForecastPoint[] = [
    ...series.map((pt, idx) => ({
      period: pt.period,
      label: pt.label,
      actual: pt.value,
      predicted: fullFitted[idx],
      baselinePredicted:
        idx >= trainCount ? Number(baselineTestPreds[idx - trainCount].toFixed(2)) : null,
      lowerBound: null,
      upperBound: null,
    })),
    ...futureRows.map((fr, idx) => ({
      period: fr.period,
      label: fr.label,
      actual: null,
      predicted: fr.predicted,
      baselinePredicted: Number(fullBaselineFuture[idx].toFixed(2)),
      lowerBound: fr.lowerBound,
      upperBound: fr.upperBound,
    })),
  ];

  const periodUnitLabel = isDailySeries ? 'day(s)' : 'month(s)';
  const limitations: string[] = [
    estimateDisclaimer,
    `Evaluated via chronological split (${trainCount} training ${periodUnitLabel} → ${testCount} holdout test ${periodUnitLabel}) to prevent future data leakage.`,
  ];
  if (isDailySeries) {
    limitations.push(
      `Only ${monthlyResult.series.length} monthly period(s) were available, so ClarionBI automatically analyzed ${series.length} chronological daily periods.`
    );
  }

  if (!canUseTrendModels) {
    limitations.push(
      `Only ${n} monthly periods exist. Trend models (OLS / Holt) require >= 6 periods, so a baseline method was used without parametric prediction intervals.`
    );
  }
  if (missingPeriods.length > 0) {
    limitations.push(
      `Detected ${missingPeriods.length} missing calendar month(s) in the series (${missingPeriods.slice(0, 4).join(', ')}${missingPeriods.length > 4 ? '...' : ''}); sequential spacing may distort slope estimates.`
    );
  }
  if (requestedModel !== 'auto' && !canUseTrendModels && (requestedModel === 'ols_linear' || requestedModel === 'holt_linear')) {
    limitations.push(
      `Requested ${MODEL_NAMES[requestedModel]}, which requires >= 6 periods; fell back to ${MODEL_NAMES[modelUsed]}.`
    );
  }
  if (modelUsed === 'moving_average' || modelUsed === 'naive_last') {
    limitations.push('Baseline methods do not produce parametric 95% prediction intervals.');
  }

  return {
    isReady: true,
    target,
    targetLabel,
    unit,
    isDemoData,
    estimateDisclaimer,
    modelUsed,
    modelLabel: MODEL_NAMES[modelUsed],
    baselineLabel: MODEL_NAMES[baselineId],
    dataPeriodUsed,
    trainPeriodRange,
    testPeriodRange,
    trainCount,
    testCount,
    missingPeriods,
    limitations,
    accuracy: {
      modelMae: selectedCandidate.mae,
      modelRmse: selectedCandidate.rmse,
      baselineMae: baselineAcc.mae,
      baselineRmse: baselineAcc.rmse,
      beatsBaseline: selectedCandidate.rmse <= baselineAcc.rmse,
      rSquared,
    },
    modelComparisons: candidates.map((c) => ({
      modelId: c.id,
      modelName: MODEL_NAMES[c.id],
      mae: c.mae,
      rmse: c.rmse,
      isBaseline: c.isBaseline,
      isSelected: c.id === modelUsed,
    })),
    backtestRows,
    futureRows,
    chartPoints,
  };
}

// Keep legacy export signature intact if referenced elsewhere
export type ForecastTargetMetric = 'revenue' | 'grossProfit' | 'netProfit' | 'netCashFlow';
export interface ForecastOutput {
  isReady: boolean;
  reason?: string;
  points: ForecastPoint[];
  anomalies: AnomalyItem[];
  slopePerPeriod: number;
  rSquared: number;
}
export function computeForecast(
  series: TimeSeriesPoint[],
  target: ForecastTargetMetric,
  horizonMonths = 4
): ForecastOutput {
  if (series.length < 4) {
    return {
      isReady: false,
      reason: `At least 4 monthly periods are required (currently ${series.length}).`,
      points: [],
      anomalies: [],
      slopePerPeriod: 0,
      rSquared: 0,
    };
  }
  const vals = series.map((s) => s[target]);
  const ols = fitOlsLinear(vals);
  const lastPeriod = series[series.length - 1].period;
  const points: ForecastPoint[] = [
    ...series.map((pt, idx) => ({
      period: pt.period,
      label: pt.label,
      actual: pt[target],
      predicted: Number((ols.slope * idx + ols.intercept).toFixed(2)),
      lowerBound: null,
      upperBound: null,
    })),
    ...Array.from({ length: horizonMonths }, (_, h) => {
      const x = series.length + h;
      const pred = ols.slope * x + ols.intercept;
      const margin =
        1.96 *
        ols.stdErr *
        Math.sqrt(1 + 1 / series.length + (x - ols.meanX) ** 2 / Math.max(1, ols.sxx));
      const ym = addMonths(lastPeriod, h + 1);
      return {
        period: ym,
        label: formatMonthLabel(ym),
        actual: null,
        predicted: Number(pred.toFixed(2)),
        lowerBound: Number((pred - margin).toFixed(2)),
        upperBound: Number((pred + margin).toFixed(2)),
      };
    }),
  ];
  return {
    isReady: true,
    points,
    anomalies: [],
    slopePerPeriod: Number(ols.slope.toFixed(2)),
    rSquared: Number(ols.rSquared.toFixed(3)),
  };
}
