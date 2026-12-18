import { describe, expect, it } from 'vitest';
import { createEmptyFinancialInputs } from '@/analytics/inputExtractor';
import {
  buildAutoWhatIfScenarios,
  DEFAULT_WHAT_IF_ASSUMPTIONS,
  deriveRecommendedWhatIfAssumptions,
  runWhatIfSimulationFromInputs,
  validateWhatIfAssumptions,
} from '@/analytics/whatIfEngine';
import type { FinancialInputs } from '@/types/bi';

function sampleInputs(): FinancialInputs {
  return {
    ...createEmptyFinancialInputs('2026-01-01 → 2026-12-31'),
    revenue: 100000,
    cogs: 40000,
    operatingExpenses: 25000,
    marketingSpend: 5000,
    depreciation: 3000,
    amortization: 1000,
    ebit: 35000,
    interestExpense: 2000,
    taxExpense: 5000,
    netIncome: 28000,
    fixedCosts: 15000,
    sellingPricePerUnit: 50,
    variableCostPerUnit: 20,
    openingInventory: 18000,
    closingInventory: 22000,
  };
}

describe('Stage 9: What-If Validation & Pure Calculations', () => {
  it('validates scenario assumptions strictly and rejects invalid ranges or NaN', () => {
    expect(validateWhatIfAssumptions(DEFAULT_WHAT_IF_ASSUMPTIONS).valid).toBe(true);

    const invalid = validateWhatIfAssumptions({
      priceChangePct: -99,
      volumeChangePct: 500,
      cogsChangePct: Number.NaN,
      opexChangePct: -100,
      marketingChangePct: 0,
      inventoryChangePct: 0,
    });
    expect(invalid.valid).toBe(false);
    expect(invalid.errors.priceChangePct).toBeDefined();
    expect(invalid.errors.volumeChangePct).toBeDefined();
    expect(invalid.errors.cogsChangePct).toBeDefined();
    expect(invalid.errors.opexChangePct).toBeDefined();
  });

  it('computes projected revenue, gross profit, EBIT, EBITDA, margins, break-even, and inventory without mutating original inputs', () => {
    const baseline = sampleInputs();
    const snapshotBefore = JSON.stringify(baseline);

    const result = runWhatIfSimulationFromInputs(baseline, {
      priceChangePct: 10, // Price: 50 -> 55
      volumeChangePct: 20, // Volume * 1.2 => Revenue = 100000 * 1.1 * 1.2 = 132000
      cogsChangePct: -5, // COGS = 40000 * 1.2 * 0.95 = 45600
      opexChangePct: -10, // OpEx = 25000 * 0.9 = 22500
      marketingChangePct: 20, // Marketing = 5000 -> 6000 (+1000)
      inventoryChangePct: -20, // Avg Inventory = 20000 * 0.8 = 16000
    });

    expect(result.isValid).toBe(true);
    expect(result.isHypothetical).toBe(true);
    expect(result.projectedRevenue).toBeCloseTo(132000, 2);
    expect(result.projectedGrossProfit).toBeCloseTo(86400, 2);
    // EBIT = 86400 - 22500 - 1000 = 62900
    expect(result.projectedOperatingProfit).toBeCloseTo(62900, 2);
    // EBITDA = 62900 + 3000 + 1000 = 66900
    expect(result.projectedEbitda).toBeCloseTo(66900, 2);
    expect(result.projectedGrossMarginPct).toBeCloseTo((86400 / 132000) * 100, 2);

    // Break-even: Fixed = 15000 * 0.9 = 13500; Price = 55, VarCost = 20 * 0.95 = 19 => Contrib = 36 => 375 units
    expect(result.projectedBreakEvenUnits).toBeCloseTo(13500 / 36, 2);

    const invTurnRow = result.rows.find((r) => r.id === 'inventory_turnover');
    expect(invTurnRow?.projected).toBeCloseTo(45600 / 16000, 3);

    // Original inputs must remain 100% unmodified
    expect(JSON.stringify(baseline)).toBe(snapshotBefore);
  });

  it('returns N/A cleanly for EBITDA, Operating Profit, Break-Even, and Inventory when required inputs are absent', () => {
    const revOnly = createEmptyFinancialInputs('2026-11-01 → 2026-11-30');
    revOnly.revenue = 50000;

    const result = runWhatIfSimulationFromInputs(revOnly, {
      ...DEFAULT_WHAT_IF_ASSUMPTIONS,
      priceChangePct: 10,
    });

    expect(result.hasRequiredInputs).toBe(true);
    expect(result.projectedRevenue).toBeCloseTo(55000, 2);
    expect(result.projectedGrossProfit).toBeNull();
    expect(result.projectedOperatingProfit).toBeNull();
    expect(result.projectedEbitda).toBeNull();
    expect(result.projectedBreakEvenUnits).toBeNull();

    const ebitdaRow = result.rows.find((r) => r.id === 'ebitda');
    expect(ebitdaRow?.projected).toBeNull();
    expect(ebitdaRow?.unavailableReason).toContain('Depreciation & Amortization');
  });

  it('guards break-even calculation when price drop makes contribution margin <= 0', () => {
    const baseline = sampleInputs();
    const result = runWhatIfSimulationFromInputs(baseline, {
      ...DEFAULT_WHAT_IF_ASSUMPTIONS,
      priceChangePct: -70, // 50 * 0.3 = 15 < variableCost 20
    });
    expect(result.projectedBreakEvenUnits).toBeNull();
    const bepRow = result.rows.find((r) => r.id === 'break_even_units');
    expect(bepRow?.unavailableReason).toContain('Contribution margin');
  });

  it('derives data-driven recommended assumptions and 3 deterministic scenarios automatically', () => {
    const baseline = sampleInputs();
    const rec = deriveRecommendedWhatIfAssumptions(baseline);
    expect(rec.priceChangePct).toBeGreaterThan(0);
    expect(rec.volumeChangePct).toBeGreaterThan(0);

    const autoScenarios = buildAutoWhatIfScenarios('ds-1', 'Retail Sheet', baseline);
    expect(autoScenarios).toHaveLength(3);
    expect(autoScenarios[0]?.name).toContain('Retail Sheet');
    expect(autoScenarios[0]?.projectedRevenue).toBeGreaterThan(baseline.revenue!);
  });
});
