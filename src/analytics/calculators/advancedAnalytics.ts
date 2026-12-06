import type { FinancialInputs, MetricResult } from '@/types/bi';
import {
  buildComputedResult,
  buildUnavailableResult,
  missingFromInputs,
  safeAverageBalance,
} from './helpers';

/** 21. Break-Even Point (Units) = Fixed Costs / (Selling Price per Unit - Variable Cost per Unit) */
export function calculateBreakEvenPoint(inputs: FinancialInputs): MetricResult {
  const missing = missingFromInputs(inputs, [
    'fixedCosts',
    'sellingPricePerUnit',
    'variableCostPerUnit',
  ]);
  if (missing.length > 0) {
    return buildUnavailableResult('break_even_point', inputs, missing, `Missing required fields: ${missing.join(', ')}`);
  }
  const contributionMarginPerUnit = inputs.sellingPricePerUnit! - inputs.variableCostPerUnit!;
  if (contributionMarginPerUnit <= 0) {
    return buildUnavailableResult(
      'break_even_point',
      inputs,
      [],
      'Cannot compute Break-Even Units: Contribution Margin per Unit (Selling Price - Variable Cost) must be greater than 0.'
    );
  }
  if (inputs.fixedCosts! < 0) {
    return buildUnavailableResult(
      'break_even_point',
      inputs,
      [],
      'Invalid input: Fixed Costs cannot be negative.'
    );
  }
  const units = inputs.fixedCosts! / contributionMarginPerUnit;
  return buildComputedResult(
    'break_even_point',
    inputs,
    units,
    `Fixed Costs (${inputs.fixedCosts!.toFixed(2)}) / Unit Contribution (${contributionMarginPerUnit.toFixed(2)}) = ${units.toFixed(1)} units`,
    'Assumes constant unit selling price, variable cost, and fixed cost structure.'
  );
}

/**
 * 22. Cash Conversion Cycle (Days) = DIO + DSO - DPO
 * DIO = (Avg Inventory / COGS) * Period Days
 * DSO = (Accounts Receivable / Revenue) * Period Days
 * DPO = (Accounts Payable / COGS) * Period Days
 */
export function calculateCashConversionCycle(inputs: FinancialInputs): MetricResult {
  const missing = missingFromInputs(inputs, [
    'openingInventory',
    'closingInventory',
    'cogs',
    'accountsReceivable',
    'revenue',
    'accountsPayable',
    'periodDays',
  ]);
  if (missing.length > 0) {
    return buildUnavailableResult('cash_conversion_cycle', inputs, missing, `Missing required fields: ${missing.join(', ')}`);
  }
  if (inputs.cogs! <= 0 || inputs.revenue! <= 0 || inputs.periodDays! <= 0) {
    return buildUnavailableResult(
      'cash_conversion_cycle',
      inputs,
      [],
      'Cannot compute Cash Conversion Cycle: COGS, Revenue, and Period Days must all be greater than 0.'
    );
  }

  const avgInventory = safeAverageBalance(inputs.openingInventory, inputs.closingInventory)!;
  const dio = (avgInventory / inputs.cogs!) * inputs.periodDays!;
  const dso = (inputs.accountsReceivable! / inputs.revenue!) * inputs.periodDays!;
  const dpo = (inputs.accountsPayable! / inputs.cogs!) * inputs.periodDays!;
  const ccc = dio + dso - dpo;

  return buildComputedResult(
    'cash_conversion_cycle',
    inputs,
    ccc,
    `DIO (${dio.toFixed(1)}d) + DSO (${dso.toFixed(1)}d) - DPO (${dpo.toFixed(1)}d) = ${ccc.toFixed(1)} days`
  );
}

/** 23. Return on Assets (ROA) = (Net Income / Average Total Assets) * 100 */
export function calculateReturnOnAssets(inputs: FinancialInputs): MetricResult {
  const missing = missingFromInputs(inputs, [
    'netIncome',
    'openingTotalAssets',
    'closingTotalAssets',
  ]);
  if (missing.length > 0) {
    return buildUnavailableResult('return_on_assets', inputs, missing, `Missing required fields: ${missing.join(', ')}`);
  }
  const avgAssets = safeAverageBalance(inputs.openingTotalAssets, inputs.closingTotalAssets);
  if (avgAssets === null || avgAssets <= 0) {
    return buildUnavailableResult(
      'return_on_assets',
      inputs,
      [],
      'Cannot compute ROA: Average Total Assets must be greater than 0.'
    );
  }
  const roa = (inputs.netIncome! / avgAssets) * 100;
  return buildComputedResult(
    'return_on_assets',
    inputs,
    roa,
    `(Net Income ${inputs.netIncome!.toFixed(2)} / Avg Assets ${avgAssets.toFixed(2)}) * 100 = ${roa.toFixed(2)}%`
  );
}

/** 24. Return on Equity (ROE) = (Net Income / Average Total Equity) * 100 */
export function calculateReturnOnEquity(inputs: FinancialInputs): MetricResult {
  const missing = missingFromInputs(inputs, [
    'netIncome',
    'openingTotalEquity',
    'closingTotalEquity',
  ]);
  if (missing.length > 0) {
    return buildUnavailableResult('return_on_equity', inputs, missing, `Missing required fields: ${missing.join(', ')}`);
  }
  const avgEquity = safeAverageBalance(inputs.openingTotalEquity, inputs.closingTotalEquity);
  if (avgEquity === null || avgEquity === 0) {
    return buildUnavailableResult(
      'return_on_equity',
      inputs,
      [],
      'Cannot divide by zero: Average Total Equity is 0.'
    );
  }
  const roe = (inputs.netIncome! / avgEquity) * 100;
  const caveat =
    avgEquity < 0
      ? 'Warning: Average Total Equity is negative; interpret ROE carefully.'
      : undefined;
  return buildComputedResult(
    'return_on_equity',
    inputs,
    roe,
    `(Net Income ${inputs.netIncome!.toFixed(2)} / Avg Equity ${avgEquity.toFixed(2)}) * 100 = ${roe.toFixed(2)}%`,
    caveat
  );
}

/** 25. Asset Turnover Ratio = Revenue / Average Total Assets */
export function calculateAssetTurnoverRatio(inputs: FinancialInputs): MetricResult {
  const missing = missingFromInputs(inputs, [
    'revenue',
    'openingTotalAssets',
    'closingTotalAssets',
  ]);
  if (missing.length > 0) {
    return buildUnavailableResult('asset_turnover_ratio', inputs, missing, `Missing required fields: ${missing.join(', ')}`);
  }
  const avgAssets = safeAverageBalance(inputs.openingTotalAssets, inputs.closingTotalAssets);
  if (avgAssets === null || avgAssets <= 0) {
    return buildUnavailableResult(
      'asset_turnover_ratio',
      inputs,
      [],
      'Cannot compute Asset Turnover: Average Total Assets must be greater than 0.'
    );
  }
  const ratio = inputs.revenue! / avgAssets;
  return buildComputedResult(
    'asset_turnover_ratio',
    inputs,
    ratio,
    `Revenue (${inputs.revenue!.toFixed(2)}) / Avg Assets (${avgAssets.toFixed(2)}) = ${ratio.toFixed(2)}x`
  );
}
