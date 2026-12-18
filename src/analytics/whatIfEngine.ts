import { z } from 'zod';
import { safeAverageBalance } from '@/analytics/calculators/helpers';
import type {
  FinancialInputs,
  SavedScenario,
  WhatIfAssumptions,
  WhatIfComparisonRow,
} from '@/types/bi';

export const DEFAULT_WHAT_IF_ASSUMPTIONS: WhatIfAssumptions = {
  priceChangePct: 0,
  volumeChangePct: 0,
  cogsChangePct: 0,
  opexChangePct: 0,
  marketingChangePct: 0,
  inventoryChangePct: 0,
};

export const whatIfAssumptionsSchema = z.object({
  priceChangePct: z
    .number({ message: 'Selling price change must be a valid number.' })
    .finite('Selling price change must be finite.')
    .min(-95, 'Selling price cannot drop below -95%.')
    .max(200, 'Selling price change cannot exceed +200%.'),
  volumeChangePct: z
    .number({ message: 'Sales volume change must be a valid number.' })
    .finite('Sales volume change must be finite.')
    .min(-100, 'Sales volume cannot drop below -100%.')
    .max(300, 'Sales volume change cannot exceed +300%.'),
  cogsChangePct: z
    .number({ message: 'Product cost (COGS) change must be a valid number.' })
    .finite('Product cost change must be finite.')
    .min(-95, 'Product cost change cannot drop below -95%.')
    .max(200, 'Product cost change cannot exceed +200%.'),
  opexChangePct: z
    .number({ message: 'Operating expense change must be a valid number.' })
    .finite('Operating expense change must be finite.')
    .min(-95, 'Operating expense reduction cannot exceed 95%.')
    .max(200, 'Operating expense change cannot exceed +200%.'),
  marketingChangePct: z
    .number({ message: 'Marketing spend change must be a valid number.' })
    .finite('Marketing spend change must be finite.')
    .min(-100, 'Marketing spend cannot drop below -100%.')
    .max(300, 'Marketing spend change cannot exceed +300%.'),
  inventoryChangePct: z
    .number({ message: 'Inventory adjustment must be a valid number.' })
    .finite('Inventory adjustment must be finite.')
    .min(-95, 'Inventory cannot drop below -95%.')
    .max(300, 'Inventory adjustment cannot exceed +300%.'),
});

export type WhatIfValidationErrors = Partial<Record<keyof WhatIfAssumptions, string>>;

export function validateWhatIfAssumptions(assumptions: WhatIfAssumptions): {
  valid: boolean;
  errors: WhatIfValidationErrors;
} {
  const parsed = whatIfAssumptionsSchema.safeParse(assumptions);
  if (parsed.success) {
    return { valid: true, errors: {} };
  }
  const errors: WhatIfValidationErrors = {};
  for (const issue of parsed.error.issues) {
    const key = issue.path[0] as keyof WhatIfAssumptions | undefined;
    if (key) {
      errors[key] = issue.message;
    }
  }
  return { valid: false, errors };
}

export interface WhatIfSimulationOutput {
  isValid: boolean;
  validationErrors: WhatIfValidationErrors;
  hasRequiredInputs: boolean;
  missingReason?: string;
  isHypothetical: true;
  disclaimer: string;
  rows: WhatIfComparisonRow[];
  projectedRevenue: number | null;
  projectedGrossProfit: number | null;
  projectedOperatingProfit: number | null;
  projectedEbitda: number | null;
  projectedGrossMarginPct: number | null;
  projectedBreakEvenUnits: number | null;
  projectedNetProfit: number | null;
}

function makeRow(
  id: string,
  metric: string,
  unit: WhatIfComparisonRow['unit'],
  baseline: number | null,
  projected: number | null,
  formula: string,
  unavailableReason?: string
): WhatIfComparisonRow {
  if (baseline === null || projected === null || !Number.isFinite(baseline) || !Number.isFinite(projected)) {
    return {
      id,
      metric,
      unit,
      baseline: null,
      projected: null,
      delta: null,
      deltaPct: null,
      formula,
      unavailableReason: unavailableReason ?? 'Missing required baseline inputs.',
    };
  }
  const delta = projected - baseline;
  const deltaPct = Math.abs(baseline) > 1e-9 ? (delta / Math.abs(baseline)) * 100 : null;
  return { id, metric, unit, baseline, projected, delta, deltaPct, formula };
}

/**
 * Pure What-If scenario simulation engine.
 * Never mutates FinancialInputs or uploaded dataset records, and strictly returns N/A
 * for metrics whose required inputs (COGS, OpEx, D&A, Break-Even, Inventory) do not exist.
 */
export function runWhatIfSimulationFromInputs(
  inputs: FinancialInputs,
  assumptions: WhatIfAssumptions
): WhatIfSimulationOutput {
  const disclaimer =
    'HYPOTHETICAL SCENARIO: Simulated outputs are mathematical projections based on your assumptions, not guaranteed results. Original records remain unmodified.';

  const validation = validateWhatIfAssumptions(assumptions);
  if (!validation.valid) {
    return {
      isValid: false,
      validationErrors: validation.errors,
      hasRequiredInputs: true,
      isHypothetical: true,
      disclaimer,
      rows: [],
      projectedRevenue: null,
      projectedGrossProfit: null,
      projectedOperatingProfit: null,
      projectedEbitda: null,
      projectedGrossMarginPct: null,
      projectedBreakEvenUnits: null,
      projectedNetProfit: null,
    };
  }

  if (inputs.revenue === null || !Number.isFinite(inputs.revenue)) {
    return {
      isValid: true,
      validationErrors: {},
      hasRequiredInputs: false,
      missingReason: 'Baseline Revenue is required to run What-If simulations.',
      isHypothetical: true,
      disclaimer,
      rows: [],
      projectedRevenue: null,
      projectedGrossProfit: null,
      projectedOperatingProfit: null,
      projectedEbitda: null,
      projectedGrossMarginPct: null,
      projectedBreakEvenUnits: null,
      projectedNetProfit: null,
    };
  }

  const priceFactor = 1 + assumptions.priceChangePct / 100;
  const volumeFactor = 1 + assumptions.volumeChangePct / 100;
  const cogsUnitFactor = 1 + assumptions.cogsChangePct / 100;
  const opexFactor = 1 + assumptions.opexChangePct / 100;
  const mktFactor = 1 + assumptions.marketingChangePct / 100;
  const invFactor = 1 + assumptions.inventoryChangePct / 100;

  // 1. Projected Revenue
  const baseRevenue = inputs.revenue;
  const projRevenue = baseRevenue * priceFactor * volumeFactor;

  // 2. Projected COGS & Gross Profit (only when COGS exists)
  const hasCogs = inputs.cogs !== null && Number.isFinite(inputs.cogs);
  const baseCogs = hasCogs ? inputs.cogs! : null;
  const projCogs = baseCogs !== null ? baseCogs * volumeFactor * cogsUnitFactor : null;

  const baseGrossProfit = baseCogs !== null ? baseRevenue - baseCogs : null;
  const projGrossProfit = projCogs !== null ? projRevenue - projCogs : null;

  const baseGrossMargin =
    baseGrossProfit !== null && Math.abs(baseRevenue) > 1e-9
      ? (baseGrossProfit / baseRevenue) * 100
      : null;
  const projGrossMargin =
    projGrossProfit !== null && Math.abs(projRevenue) > 1e-9
      ? (projGrossProfit / projRevenue) * 100
      : null;

  // 3. Operating Profit (EBIT) & Marketing Spend — strictly computed from actual baseline fields
  const hasOpex =
    inputs.operatingExpenses !== null && Number.isFinite(inputs.operatingExpenses);
  const baseOpex = hasOpex ? inputs.operatingExpenses! : null;
  const projOpex = baseOpex !== null ? baseOpex * opexFactor : null;

  const hasMarketing =
    inputs.marketingSpend !== null && Number.isFinite(inputs.marketingSpend);
  const baseMarketing = hasMarketing ? inputs.marketingSpend! : null;
  const projMarketing = baseMarketing !== null ? baseMarketing * mktFactor : null;
  const marketingDelta =
    baseMarketing !== null && projMarketing !== null ? projMarketing - baseMarketing : 0;

  const baseOperatingProfit =
    baseGrossProfit !== null && baseOpex !== null
      ? baseGrossProfit - baseOpex
      : null;
  const projOperatingProfit =
    projGrossProfit !== null && projOpex !== null
      ? projGrossProfit - projOpex - marketingDelta
      : null;

  const baseOperatingMargin =
    baseOperatingProfit !== null && Math.abs(baseRevenue) > 1e-9
      ? (baseOperatingProfit / baseRevenue) * 100
      : null;
  const projOperatingMargin =
    projOperatingProfit !== null && Math.abs(projRevenue) > 1e-9
      ? (projOperatingProfit / projRevenue) * 100
      : null;

  // 4. Projected EBITDA — strictly requires explicit Depreciation & Amortization
  const hasDa =
    inputs.depreciation !== null &&
    inputs.amortization !== null &&
    Number.isFinite(inputs.depreciation) &&
    Number.isFinite(inputs.amortization);
  const baseEbitda =
    baseOperatingProfit !== null && hasDa
      ? baseOperatingProfit + inputs.depreciation! + inputs.amortization!
      : null;
  const projEbitda =
    projOperatingProfit !== null && hasDa
      ? projOperatingProfit + inputs.depreciation! + inputs.amortization!
      : null;

  // 5. Net Profit (strictly from baseline netIncome or EBIT - Interest - Taxes)
  const hasInterestAndTax =
    inputs.interestExpense !== null &&
    inputs.taxExpense !== null &&
    Number.isFinite(inputs.interestExpense) &&
    Number.isFinite(inputs.taxExpense);

  const baseNetProfit =
    inputs.netIncome !== null
      ? inputs.netIncome
      : baseOperatingProfit !== null && hasInterestAndTax
        ? baseOperatingProfit - inputs.interestExpense! - inputs.taxExpense!
        : null;

  const projNetProfit =
    baseNetProfit !== null && baseOperatingProfit !== null && projOperatingProfit !== null
      ? baseNetProfit + (projOperatingProfit - baseOperatingProfit)
      : null;

  // 6. Break-Even Point (Units) — requires Fixed Costs, Selling Price/Unit, Variable Cost/Unit
  const hasBreakEvenInputs =
    inputs.fixedCosts !== null &&
    inputs.sellingPricePerUnit !== null &&
    inputs.variableCostPerUnit !== null;

  let baseBreakEven: number | null = null;
  let projBreakEven: number | null = null;
  let breakEvenUnavailable: string | undefined;

  if (!hasBreakEvenInputs) {
    breakEvenUnavailable =
      'Requires fixedCosts, sellingPricePerUnit, and variableCostPerUnit.';
  } else {
    const baseContrib = inputs.sellingPricePerUnit! - inputs.variableCostPerUnit!;
    const projPriceUnit = inputs.sellingPricePerUnit! * priceFactor;
    const projVarUnit = inputs.variableCostPerUnit! * cogsUnitFactor;
    const projContrib = projPriceUnit - projVarUnit;
    const projFixed = inputs.fixedCosts! * opexFactor;

    if (baseContrib <= 0 || projContrib <= 0) {
      breakEvenUnavailable =
        'Contribution margin per unit is <= 0 under these price/cost assumptions.';
    } else {
      baseBreakEven = inputs.fixedCosts! / baseContrib;
      projBreakEven = projFixed / projContrib;
    }
  }

  // 7. Inventory Valuation & Turnover Impact
  const baseAvgInventory = safeAverageBalance(
    inputs.openingInventory,
    inputs.closingInventory
  );
  const invSnapshot = baseAvgInventory ?? inputs.openingInventory ?? inputs.closingInventory;
  const projInventory =
    invSnapshot !== null && Number.isFinite(invSnapshot) ? invSnapshot * invFactor : null;

  const baseInvTurnover =
    invSnapshot !== null && invSnapshot > 0 && baseCogs !== null
      ? baseCogs / invSnapshot
      : null;
  const projInvTurnover =
    projInventory !== null && projInventory > 0 && projCogs !== null
      ? projCogs / projInventory
      : null;

  const rows: WhatIfComparisonRow[] = [
    makeRow(
      'revenue',
      'Projected Revenue',
      'currency',
      baseRevenue,
      projRevenue,
      'Base Revenue × (1 + Price%) × (1 + Volume%)'
    ),
    makeRow(
      'cogs',
      'Projected COGS',
      'currency',
      baseCogs,
      projCogs,
      'Base COGS × (1 + Volume%) × (1 + Unit Cost%)',
      'Requires baseline COGS.'
    ),
    makeRow(
      'gross_profit',
      'Projected Gross Profit',
      'currency',
      baseGrossProfit,
      projGrossProfit,
      'Projected Revenue - Projected COGS',
      'Requires baseline COGS.'
    ),
    makeRow(
      'gross_margin',
      'Projected Gross Margin',
      'percent',
      baseGrossMargin,
      projGrossMargin,
      '(Projected Gross Profit / Projected Revenue) × 100',
      'Requires baseline COGS and non-zero Revenue.'
    ),
    makeRow(
      'operating_expenses',
      'Adjusted Operating Expenses',
      'currency',
      baseOpex,
      projOpex,
      'Base Operating Expenses × (1 + OpEx%)',
      'Requires baseline Operating Expenses.'
    ),
    makeRow(
      'marketing_spend',
      'Adjusted Marketing Expenses',
      'currency',
      baseMarketing,
      projMarketing,
      'Base Marketing Spend × (1 + Marketing%)',
      'Requires baseline Marketing Spend.'
    ),
    makeRow(
      'operating_profit',
      'Projected Operating Profit (EBIT)',
      'currency',
      baseOperatingProfit,
      projOperatingProfit,
      'Projected Gross Profit - Adjusted OpEx - Δ Marketing Spend',
      'Requires baseline COGS and Operating Expenses.'
    ),
    makeRow(
      'operating_margin',
      'Projected Operating Margin',
      'percent',
      baseOperatingMargin,
      projOperatingMargin,
      '(Projected EBIT / Projected Revenue) × 100',
      'Requires baseline COGS and Operating Expenses.'
    ),
    makeRow(
      'ebitda',
      'Projected EBITDA',
      'currency',
      baseEbitda,
      projEbitda,
      'Projected EBIT + Depreciation + Amortization',
      'Requires explicit Depreciation & Amortization in baseline inputs.'
    ),
    makeRow(
      'net_profit',
      'Projected Net Profit',
      'currency',
      baseNetProfit,
      projNetProfit,
      'Baseline Net Profit + Δ Operating Profit',
      'Requires Net Income or EBIT, Interest, and Taxes.'
    ),
    makeRow(
      'break_even_units',
      'Break-Even Point',
      'units',
      baseBreakEven,
      projBreakEven,
      'Adjusted Fixed Costs / (Adjusted Price/Unit - Adjusted Variable Cost/Unit)',
      breakEvenUnavailable
    ),
    makeRow(
      'inventory_value',
      'Adjusted Inventory Level',
      'currency',
      invSnapshot,
      projInventory,
      'Baseline Inventory × (1 + Inventory Adjustment%)',
      'Requires Balance Sheet or Inventory Records.'
    ),
    makeRow(
      'inventory_turnover',
      'Projected Inventory Turnover',
      'ratio',
      baseInvTurnover,
      projInvTurnover,
      'Projected COGS / Adjusted Inventory Level',
      'Requires baseline COGS and Inventory.'
    ),
  ];

  return {
    isValid: true,
    validationErrors: {},
    hasRequiredInputs: true,
    isHypothetical: true,
    disclaimer,
    rows,
    projectedRevenue: projRevenue,
    projectedGrossProfit: projGrossProfit,
    projectedOperatingProfit: projOperatingProfit,
    projectedEbitda: projEbitda,
    projectedGrossMarginPct: projGrossMargin,
    projectedBreakEvenUnits: projBreakEven,
    projectedNetProfit: projNetProfit,
  };
}

/**
 * Derives realistic data-grounded What-If scenario levers from an uploaded dataset's
 * baseline margin and cost profile so projections populate automatically on upload.
 */
export function deriveRecommendedWhatIfAssumptions(inputs: FinancialInputs): WhatIfAssumptions {
  const revenue = inputs.revenue;
  if (revenue === null || revenue <= 0) {
    return { ...DEFAULT_WHAT_IF_ASSUMPTIONS };
  }

  const hasCogs = inputs.cogs !== null && inputs.cogs >= 0;
  const hasOpex = inputs.operatingExpenses !== null && inputs.operatingExpenses > 0;
  const hasInventory = inputs.closingInventory !== null && inputs.closingInventory > 0;
  const grossMarginPct = hasCogs ? ((revenue - inputs.cogs!) / revenue) * 100 : null;

  if (grossMarginPct !== null && grossMarginPct < 40) {
    return {
      priceChangePct: 5,
      volumeChangePct: 8,
      cogsChangePct: hasCogs ? -4 : 0,
      opexChangePct: hasOpex ? -5 : 0,
      marketingChangePct: 0,
      inventoryChangePct: hasInventory ? -5 : 0,
    };
  }

  return {
    priceChangePct: 5,
    volumeChangePct: 12,
    cogsChangePct: hasCogs ? -2 : 0,
    opexChangePct: hasOpex ? -3 : 0,
    marketingChangePct: hasOpex ? 5 : 0,
    inventoryChangePct: hasInventory ? 5 : 0,
  };
}

/**
 * Generates three deterministic SavedScenario presets from real uploaded dataset baselines
 * so Saved Scenarios & Comparison works automatically immediately after Dashboard upload.
 */
export function buildAutoWhatIfScenarios(
  datasetId: string,
  datasetName: string,
  inputs: FinancialInputs
): SavedScenario[] {
  const recommended = deriveRecommendedWhatIfAssumptions(inputs);
  const check = runWhatIfSimulationFromInputs(inputs, recommended);
  if (!check.hasRequiredInputs) return [];

  const hasCogs = inputs.cogs !== null && inputs.cogs >= 0;
  const hasOpex = inputs.operatingExpenses !== null && inputs.operatingExpenses > 0;
  const hasInventory = inputs.closingInventory !== null && inputs.closingInventory > 0;

  const presets: Array<{ suffix: string; label: string; assumptions: WhatIfAssumptions }> = [
    {
      suffix: 'growth',
      label: `${datasetName} — Growth Push`,
      assumptions: recommended,
    },
    {
      suffix: 'efficiency',
      label: `${datasetName} — Cost Efficiency`,
      assumptions: {
        priceChangePct: 2,
        volumeChangePct: 4,
        cogsChangePct: hasCogs ? -5 : 0,
        opexChangePct: hasOpex ? -8 : 0,
        marketingChangePct: 0,
        inventoryChangePct: hasInventory ? -8 : 0,
      },
    },
    {
      suffix: 'balanced',
      label: `${datasetName} — Balanced Optimization`,
      assumptions: {
        priceChangePct: 3,
        volumeChangePct: 8,
        cogsChangePct: hasCogs ? -3 : 0,
        opexChangePct: hasOpex ? -4 : 0,
        marketingChangePct: hasOpex ? 3 : 0,
        inventoryChangePct: 0,
      },
    },
  ];

  const createdAt = new Date().toISOString();
  const out: SavedScenario[] = [];
  for (const preset of presets) {
    const sim = runWhatIfSimulationFromInputs(inputs, preset.assumptions);
    if (!sim.isValid || !sim.hasRequiredInputs) continue;
    out.push({
      id: `scen-auto-${datasetId}-${preset.suffix}`,
      datasetId,
      name: preset.label,
      assumptions: { ...preset.assumptions },
      projectedRevenue: sim.projectedRevenue,
      projectedGrossProfit: sim.projectedGrossProfit,
      projectedOperatingProfit: sim.projectedOperatingProfit,
      projectedEbitda: sim.projectedEbitda,
      projectedGrossMarginPct: sim.projectedGrossMarginPct,
      projectedBreakEvenUnits: sim.projectedBreakEvenUnits,
      projectedNetProfit: sim.projectedNetProfit,
      createdAt,
    });
  }
  return out;
}
