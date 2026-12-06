import { describe, expect, it } from 'vitest';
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
} from '@/analytics/calculators';
import { createEmptyFinancialInputs } from '@/analytics/inputExtractor';
import { formatMetricValue } from '@/lib/formatters';
import type { FinancialInputs } from '@/types/bi';

function buildFullSampleInputs(): FinancialInputs {
  return {
    calculationPeriod: '2026-01-01 → 2026-12-31',
    revenue: 120000,
    previousPeriodRevenue: 100000,
    cogs: 48000,
    operatingExpenses: 32000,
    marketingSpend: 6000,
    depreciation: 4000,
    amortization: 1000,
    ebit: 40000,
    interestExpense: 5000,
    taxExpense: 7000,
    netIncome: 28000,
    investmentGain: 15000,
    investmentCost: 10000,
    currentAssets: 60000,
    currentLiabilities: 30000,
    cashAndEquivalents: 20000,
    accountsReceivable: 15000,
    shortTermInvestments: 5000,
    accountsPayable: 12000,
    totalDebt: 45000,
    openingInventory: 18000,
    closingInventory: 22000,
    openingTotalAssets: 90000,
    closingTotalAssets: 110000,
    openingTotalEquity: 50000,
    closingTotalEquity: 60000,
    closingTotalEquityPoint: 60000,
    totalOrders: 1500,
    unitsSold: 3000,
    fixedCosts: 24000,
    sellingPricePerUnit: 40,
    variableCostPerUnit: 16,
    periodDays: 365,
    customersAtStart: 200,
    customersAtEnd: 240,
    newCustomersAcquired: 60,
    activeCustomers: 240,
    averagePurchaseValue: 80,
    purchaseFrequencyPerYear: 4,
  };
}

describe('Stage 5: All 25 Business Metrics — Valid Calculations', () => {
  const full = buildFullSampleInputs();

  it('Category 1: Financial Performance (1–5)', () => {
    expect(calculateRevenue(full).value).toBe(120000);
    expect(calculateCogs(full).value).toBe(48000);
    expect(calculateGrossProfit(full).value).toBe(72000);
    const ebitda = calculateEbitda(full);
    expect(ebitda.value).toBe(45000); // 40000 + 4000 + 1000
    expect(ebitda.caveats).toContain('NOT cash flow');
    expect(calculateNetProfit(full).value).toBe(28000);
  });

  it('Category 2: Profitability (6–10)', () => {
    expect(calculateGrossProfitMargin(full).value).toBeCloseTo(60, 4);
    expect(calculateEbitdaMargin(full).value).toBeCloseTo(37.5, 4);
    expect(calculateOperatingProfitMargin(full).value).toBeCloseTo(33.3333, 3);
    expect(calculateNetProfitMargin(full).value).toBeCloseTo(23.3333, 3);
    expect(calculateRoi(full).value).toBeCloseTo(50, 4);
  });

  it('Category 3: Liquidity & Financial Health (11–15)', () => {
    expect(calculateCurrentRatio(full).value).toBeCloseTo(2.0, 4);
    expect(calculateQuickRatio(full).value).toBeCloseTo(40000 / 30000, 4);
    expect(calculateWorkingCapital(full).value).toBe(30000);
    expect(calculateDebtToEquityRatio(full).value).toBeCloseTo(0.75, 4);
    expect(calculateInterestCoverageRatio(full).value).toBeCloseTo(8.0, 4);
  });

  it('Category 4: Operational & Sales (16–20)', () => {
    expect(calculateSalesGrowthRate(full).value).toBeCloseTo(20, 4);
    expect(calculateAverageOrderValue(full).value).toBeCloseTo(80, 4);
    // Avg Inventory = (18000 + 22000) / 2 = 20000 => 48000 / 20000 = 2.4
    expect(calculateInventoryTurnover(full).value).toBeCloseTo(2.4, 4);
    // ((240 - 60) / 200) * 100 = 90%
    expect(calculateCustomerRetentionRate(full).value).toBeCloseTo(90, 4);

    const clvDefault = calculateCustomerLifetimeValue(full);
    expect(clvDefault.valueKind).toBe('estimate');
    expect(clvDefault.value).toBeCloseTo(80 * 4 * 3, 4); // 960

    const clvCustom = calculateCustomerLifetimeValue(full, {
      customerLifespanYears: 5,
      grossMarginWeightPct: 60,
    });
    expect(clvCustom.value).toBeCloseTo(80 * 4 * 5 * 0.6, 4); // 960
    expect(clvCustom.assumptionsUsed).toContain('5 years');
  });

  it('Category 5: Advanced Business Analytics (21–25) using Opening/Closing Averages', () => {
    // 24000 / (40 - 16) = 1000 units
    const bep = calculateBreakEvenPoint(full);
    expect(bep.value).toBeCloseTo(1000, 4);
    expect(bep.valueKind).toBe('estimate');

    // DIO = (20000 / 48000)*365 = 152.0833, DSO = (15000/120000)*365 = 45.625, DPO = (12000/48000)*365 = 91.25
    // CCC = 106.4583
    expect(calculateCashConversionCycle(full).value).toBeCloseTo(106.4583, 3);

    // Avg Assets = (90000 + 110000) / 2 = 100000 => ROA = 28%
    expect(calculateReturnOnAssets(full).value).toBeCloseTo(28, 4);
    // Avg Equity = (50000 + 60000) / 2 = 55000 => ROE = 28000/55000*100 = 50.909%
    expect(calculateReturnOnEquity(full).value).toBeCloseTo(50.9091, 3);
    // Asset Turnover = 120000 / 100000 = 1.2x
    expect(calculateAssetTurnoverRatio(full).value).toBeCloseTo(1.2, 4);
  });
});

describe('Stage 5: Missing Data, Zero Denominators, Negative & Unusual Inputs', () => {
  it('never invents missing values and displays N/A when inputs are missing', () => {
    const empty = createEmptyFinancialInputs('2026-11-01 → 2026-11-30');
    const results = [
      calculateRevenue(empty),
      calculateCogs(empty),
      calculateGrossProfit(empty),
      calculateEbitda(empty),
      calculateNetProfit(empty),
      calculateGrossProfitMargin(empty),
      calculateEbitdaMargin(empty),
      calculateOperatingProfitMargin(empty),
      calculateNetProfitMargin(empty),
      calculateRoi(empty),
      calculateCurrentRatio(empty),
      calculateQuickRatio(empty),
      calculateWorkingCapital(empty),
      calculateDebtToEquityRatio(empty),
      calculateInterestCoverageRatio(empty),
      calculateSalesGrowthRate(empty),
      calculateAverageOrderValue(empty),
      calculateInventoryTurnover(empty),
      calculateCustomerRetentionRate(empty),
      calculateCustomerLifetimeValue(empty),
      calculateBreakEvenPoint(empty),
      calculateCashConversionCycle(empty),
      calculateReturnOnAssets(empty),
      calculateReturnOnEquity(empty),
      calculateAssetTurnoverRatio(empty),
    ];

    for (const res of results) {
      expect(res.status).toBe('unavailable');
      expect(res.value).toBeNull();
      expect(res.missingFields.length).toBeGreaterThan(0);
      expect(formatMetricValue(res.value, res.unit, 'USD')).toBe('N/A');
    }
  });

  it('handles zero denominators safely across every ratio without Infinity or NaN', () => {
    const zeroed = buildFullSampleInputs();
    zeroed.revenue = 0;
    zeroed.cogs = 0;
    zeroed.investmentCost = 0;
    zeroed.currentLiabilities = 0;
    zeroed.closingTotalEquityPoint = 0;
    zeroed.interestExpense = 0;
    zeroed.previousPeriodRevenue = 0;
    zeroed.totalOrders = 0;
    zeroed.openingInventory = 0;
    zeroed.closingInventory = 0;
    zeroed.customersAtStart = 0;
    zeroed.variableCostPerUnit = 40; // Selling Price == Variable Cost => Contribution Margin = 0
    zeroed.openingTotalAssets = 0;
    zeroed.closingTotalAssets = 0;
    zeroed.openingTotalEquity = 0;
    zeroed.closingTotalEquity = 0;

    const zeroRatioChecks = [
      calculateGrossProfitMargin(zeroed),
      calculateEbitdaMargin(zeroed),
      calculateOperatingProfitMargin(zeroed),
      calculateNetProfitMargin(zeroed),
      calculateRoi(zeroed),
      calculateCurrentRatio(zeroed),
      calculateQuickRatio(zeroed),
      calculateDebtToEquityRatio(zeroed),
      calculateInterestCoverageRatio(zeroed),
      calculateSalesGrowthRate(zeroed),
      calculateAverageOrderValue(zeroed),
      calculateInventoryTurnover(zeroed),
      calculateCustomerRetentionRate(zeroed),
      calculateBreakEvenPoint(zeroed),
      calculateCashConversionCycle(zeroed),
      calculateReturnOnAssets(zeroed),
      calculateReturnOnEquity(zeroed),
      calculateAssetTurnoverRatio(zeroed),
    ];

    for (const res of zeroRatioChecks) {
      expect(res.status).toBe('unavailable');
      expect(res.value).toBeNull();
    }
  });

  it('handles negative values and unusual inputs accurately', () => {
    const stressed = buildFullSampleInputs();
    stressed.revenue = 50000;
    stressed.previousPeriodRevenue = 80000;
    stressed.cogs = 60000; // Negative Gross Profit (-10,000)
    stressed.ebit = -25000;
    stressed.netIncome = -35000;
    stressed.currentAssets = 15000;
    stressed.currentLiabilities = 40000; // Negative Working Capital (-25,000)
    stressed.closingTotalEquityPoint = -10000; // Negative Equity
    stressed.openingTotalEquity = -12000;
    stressed.closingTotalEquity = -8000;
    stressed.sellingPricePerUnit = 15;
    stressed.variableCostPerUnit = 20; // Selling below variable cost -> Break-even impossible

    expect(calculateGrossProfit(stressed).value).toBe(-10000);
    expect(calculateGrossProfitMargin(stressed).value).toBeCloseTo(-20, 4);
    expect(calculateWorkingCapital(stressed).value).toBe(-25000);
    expect(calculateSalesGrowthRate(stressed).value).toBeCloseTo(-37.5, 4);

    const dte = calculateDebtToEquityRatio(stressed);
    expect(dte.status).toBe('computed');
    expect(dte.value).toBeCloseTo(-4.5, 4);
    expect(dte.assumptionsUsed).toContain('negative');

    const bep = calculateBreakEvenPoint(stressed);
    expect(bep.status).toBe('unavailable');
    expect(bep.unavailableReason).toContain('Contribution Margin');

    const badClv = calculateCustomerLifetimeValue(stressed, {
      customerLifespanYears: 0,
      grossMarginWeightPct: 100,
    });
    expect(badClv.status).toBe('unavailable');
  });

  it('derives Net Profit from EBIT - Interest - Taxes when netIncome is omitted, but never invents missing interest/taxes', () => {
    const derived = buildFullSampleInputs();
    derived.netIncome = null;
    expect(calculateNetProfit(derived).value).toBe(28000); // 40000 - 5000 - 7000

    derived.taxExpense = null;
    const missingTax = calculateNetProfit(derived);
    expect(missingTax.status).toBe('unavailable');
    expect(missingTax.missingFields).toContain('taxExpense');
  });
});
