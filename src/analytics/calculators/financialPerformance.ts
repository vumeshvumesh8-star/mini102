import type { FinancialInputs, MetricResult } from '@/types/bi';
import {
  buildComputedResult,
  buildUnavailableResult,
  isFiniteNumber,
  missingFromInputs,
} from './helpers';

/** 1. Revenue = SUM(Revenue) */
export function calculateRevenue(inputs: FinancialInputs): MetricResult {
  const missing = missingFromInputs(inputs, ['revenue']);
  if (missing.length > 0) {
    return buildUnavailableResult('revenue', inputs, missing, `Missing required field: ${missing.join(', ')}`);
  }
  return buildComputedResult('revenue', inputs, inputs.revenue!, `Recognized Revenue = ${inputs.revenue!.toFixed(2)}`);
}

/** 2. Cost of Goods Sold (COGS) = SUM(COGS) */
export function calculateCogs(inputs: FinancialInputs): MetricResult {
  const missing = missingFromInputs(inputs, ['cogs']);
  if (missing.length > 0) {
    return buildUnavailableResult('cogs', inputs, missing, `Missing required field: ${missing.join(', ')}`);
  }
  return buildComputedResult('cogs', inputs, inputs.cogs!, `Direct COGS = ${inputs.cogs!.toFixed(2)}`);
}

/** 3. Gross Profit = Revenue - COGS */
export function calculateGrossProfit(inputs: FinancialInputs): MetricResult {
  const missing = missingFromInputs(inputs, ['revenue', 'cogs']);
  if (missing.length > 0) {
    return buildUnavailableResult('gross_profit', inputs, missing, `Missing required fields: ${missing.join(', ')}`);
  }
  const gp = inputs.revenue! - inputs.cogs!;
  return buildComputedResult(
    'gross_profit',
    inputs,
    gp,
    `Revenue (${inputs.revenue!.toFixed(2)}) - COGS (${inputs.cogs!.toFixed(2)}) = ${gp.toFixed(2)}`
  );
}

/**
 * 4. EBITDA = EBIT + Depreciation + Amortization
 * Never treats EBITDA as cash flow; requires explicit EBIT (or Revenue - COGS - OpEx) + D&A.
 */
export function calculateEbitda(inputs: FinancialInputs): MetricResult {
  const derivedEbit = isFiniteNumber(inputs.ebit)
    ? inputs.ebit
    : isFiniteNumber(inputs.revenue) &&
        isFiniteNumber(inputs.cogs) &&
        isFiniteNumber(inputs.operatingExpenses)
      ? inputs.revenue - inputs.cogs - inputs.operatingExpenses
      : null;

  const missing: string[] = [];
  if (!isFiniteNumber(derivedEbit)) missing.push('ebit');
  if (!isFiniteNumber(inputs.depreciation)) missing.push('depreciation');
  if (!isFiniteNumber(inputs.amortization)) missing.push('amortization');

  if (missing.length > 0) {
    return buildUnavailableResult(
      'ebitda',
      inputs,
      missing,
      `Missing required fields for EBITDA (EBIT + Depreciation + Amortization): ${missing.join(', ')}`
    );
  }

  const ebitda = derivedEbit! + inputs.depreciation! + inputs.amortization!;
  return buildComputedResult(
    'ebitda',
    inputs,
    ebitda,
    `EBIT (${derivedEbit!.toFixed(2)}) + Depreciation (${inputs.depreciation!.toFixed(2)}) + Amortization (${inputs.amortization!.toFixed(2)}) = ${ebitda.toFixed(2)}`,
    'Operating profitability metric only; excludes cash flow timing, taxes, interest, and capex.'
  );
}

/** 5. Net Profit = Reported Net Income OR (EBIT - Interest Expense - Tax Expense) */
export function calculateNetProfit(inputs: FinancialInputs): MetricResult {
  if (isFiniteNumber(inputs.netIncome)) {
    return buildComputedResult(
      'net_profit',
      inputs,
      inputs.netIncome,
      `Reported Net Income = ${inputs.netIncome.toFixed(2)}`
    );
  }

  const missing = missingFromInputs(inputs, ['ebit', 'interestExpense', 'taxExpense']);
  if (missing.length > 0) {
    return buildUnavailableResult(
      'net_profit',
      inputs,
      missing,
      `Requires netIncome or all of (ebit, interestExpense, taxExpense). Missing: ${missing.join(', ')}`
    );
  }

  const net = inputs.ebit! - inputs.interestExpense! - inputs.taxExpense!;
  return buildComputedResult(
    'net_profit',
    inputs,
    net,
    `EBIT (${inputs.ebit!.toFixed(2)}) - Interest (${inputs.interestExpense!.toFixed(2)}) - Taxes (${inputs.taxExpense!.toFixed(2)}) = ${net.toFixed(2)}`
  );
}
