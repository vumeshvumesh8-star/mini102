import type { ClvAssumptions, FinancialInputs, MetricResult } from '@/types/bi';
import {
  calculateAssetTurnoverRatio,
  calculateAverageOrderValue,
  calculateBreakEvenPoint,
  calculateCashConversionCycle,
  calculateCogs,
  calculateCurrentRatio,
  calculateCustomerLifetimeValue,
  calculateCustomerRetentionRate,
  calculateDebtToEquityRatio,
  calculateEbitda,
  calculateEbitdaMargin,
  calculateGrossProfit,
  calculateGrossProfitMargin,
  calculateInterestCoverageRatio,
  calculateInventoryTurnover,
  calculateNetProfit,
  calculateNetProfitMargin,
  calculateOperatingProfitMargin,
  calculateQuickRatio,
  calculateReturnOnAssets,
  calculateReturnOnEquity,
  calculateRevenue,
  calculateRoi,
  calculateSalesGrowthRate,
  calculateWorkingCapital,
  DEFAULT_CLV_ASSUMPTIONS,
} from './calculators';

function runAll25Calculators(
  inputs: FinancialInputs,
  clvAssumptions: ClvAssumptions
): MetricResult[] {
  return [
    // Category 1: Financial Performance
    calculateRevenue(inputs),
    calculateCogs(inputs),
    calculateGrossProfit(inputs),
    calculateEbitda(inputs),
    calculateNetProfit(inputs),

    // Category 2: Profitability
    calculateGrossProfitMargin(inputs),
    calculateEbitdaMargin(inputs),
    calculateOperatingProfitMargin(inputs),
    calculateNetProfitMargin(inputs),
    calculateRoi(inputs),

    // Category 3: Liquidity & Financial Health
    calculateCurrentRatio(inputs),
    calculateQuickRatio(inputs),
    calculateWorkingCapital(inputs),
    calculateDebtToEquityRatio(inputs),
    calculateInterestCoverageRatio(inputs),

    // Category 4: Operational & Sales
    calculateSalesGrowthRate(inputs),
    calculateAverageOrderValue(inputs),
    calculateInventoryTurnover(inputs),
    calculateCustomerRetentionRate(inputs),
    calculateCustomerLifetimeValue(inputs, clvAssumptions),

    // Category 5: Advanced Business Analytics
    calculateBreakEvenPoint(inputs),
    calculateCashConversionCycle(inputs),
    calculateReturnOnAssets(inputs),
    calculateReturnOnEquity(inputs),
    calculateAssetTurnoverRatio(inputs),
  ];
}

/**
 * Computes all 25 business metrics from normalized FinancialInputs and attaches
 * period-over-period deltas when prior-period inputs exist.
 */
export function computeAll25Metrics(
  currentInputs: FinancialInputs,
  previousInputs: FinancialInputs | null = null,
  clvAssumptions: ClvAssumptions = DEFAULT_CLV_ASSUMPTIONS
): MetricResult[] {
  const currentResults = runAll25Calculators(currentInputs, clvAssumptions);
  if (!previousInputs) return currentResults;

  const previousResults = runAll25Calculators(previousInputs, clvAssumptions);
  const prevById = new Map(previousResults.map((r) => [r.id, r]));

  return currentResults.map((curr) => {
    if (curr.status !== 'computed' || curr.value === null) return curr;
    const prev = prevById.get(curr.id);
    if (!prev || prev.status !== 'computed' || prev.value === null) return curr;

    const deltaPct =
      Math.abs(prev.value) > 1e-9
        ? ((curr.value - prev.value) / Math.abs(prev.value)) * 100
        : null;

    return {
      ...curr,
      previousValue: prev.value,
      deltaPct,
    };
  });
}
