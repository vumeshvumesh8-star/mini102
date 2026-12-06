import type { FinancialInputs, MetricResult } from '@/types/bi';
import { calculateEbitda, calculateNetProfit } from './financialPerformance';
import {
  buildComputedResult,
  buildUnavailableResult,
  isFiniteNumber,
  missingFromInputs,
} from './helpers';

/** 6. Gross Profit Margin = (Gross Profit / Revenue) * 100 */
export function calculateGrossProfitMargin(inputs: FinancialInputs): MetricResult {
  const missing = missingFromInputs(inputs, ['revenue', 'cogs']);
  if (missing.length > 0) {
    return buildUnavailableResult('gross_profit_margin', inputs, missing, `Missing required fields: ${missing.join(', ')}`);
  }
  if (inputs.revenue! === 0) {
    return buildUnavailableResult('gross_profit_margin', inputs, [], 'Cannot divide by zero: Revenue is 0.');
  }
  const gp = inputs.revenue! - inputs.cogs!;
  const margin = (gp / inputs.revenue!) * 100;
  return buildComputedResult(
    'gross_profit_margin',
    inputs,
    margin,
    `(Gross Profit ${gp.toFixed(2)} / Revenue ${inputs.revenue!.toFixed(2)}) * 100 = ${margin.toFixed(2)}%`
  );
}

/** 7. EBITDA Margin = (EBITDA / Revenue) * 100 */
export function calculateEbitdaMargin(inputs: FinancialInputs): MetricResult {
  const ebitdaRes = calculateEbitda(inputs);
  if (!isFiniteNumber(inputs.revenue)) {
    return buildUnavailableResult(
      'ebitda_margin',
      inputs,
      [...ebitdaRes.missingFields, 'revenue'],
      'Missing required field: revenue'
    );
  }
  if (ebitdaRes.status !== 'computed' || !isFiniteNumber(ebitdaRes.value)) {
    return buildUnavailableResult(
      'ebitda_margin',
      inputs,
      ebitdaRes.missingFields,
      ebitdaRes.unavailableReason ?? 'EBITDA unavailable.'
    );
  }
  if (inputs.revenue === 0) {
    return buildUnavailableResult('ebitda_margin', inputs, [], 'Cannot divide by zero: Revenue is 0.');
  }
  const margin = (ebitdaRes.value / inputs.revenue) * 100;
  return buildComputedResult(
    'ebitda_margin',
    inputs,
    margin,
    `(EBITDA ${ebitdaRes.value.toFixed(2)} / Revenue ${inputs.revenue.toFixed(2)}) * 100 = ${margin.toFixed(2)}%`,
    ebitdaRes.assumptionsUsed
  );
}

/** 8. Operating Profit Margin = (EBIT / Revenue) * 100 */
export function calculateOperatingProfitMargin(inputs: FinancialInputs): MetricResult {
  const missing = missingFromInputs(inputs, ['ebit', 'revenue']);
  if (missing.length > 0) {
    return buildUnavailableResult('operating_profit_margin', inputs, missing, `Missing required fields: ${missing.join(', ')}`);
  }
  if (inputs.revenue! === 0) {
    return buildUnavailableResult('operating_profit_margin', inputs, [], 'Cannot divide by zero: Revenue is 0.');
  }
  const margin = (inputs.ebit! / inputs.revenue!) * 100;
  return buildComputedResult(
    'operating_profit_margin',
    inputs,
    margin,
    `(EBIT ${inputs.ebit!.toFixed(2)} / Revenue ${inputs.revenue!.toFixed(2)}) * 100 = ${margin.toFixed(2)}%`
  );
}

/** 9. Net Profit Margin = (Net Profit / Revenue) * 100 */
export function calculateNetProfitMargin(inputs: FinancialInputs): MetricResult {
  const netRes = calculateNetProfit(inputs);
  if (!isFiniteNumber(inputs.revenue)) {
    return buildUnavailableResult(
      'net_profit_margin',
      inputs,
      [...netRes.missingFields, 'revenue'],
      'Missing required field: revenue'
    );
  }
  if (netRes.status !== 'computed' || !isFiniteNumber(netRes.value)) {
    return buildUnavailableResult(
      'net_profit_margin',
      inputs,
      netRes.missingFields,
      netRes.unavailableReason ?? 'Net Profit unavailable.'
    );
  }
  if (inputs.revenue === 0) {
    return buildUnavailableResult('net_profit_margin', inputs, [], 'Cannot divide by zero: Revenue is 0.');
  }
  const margin = (netRes.value / inputs.revenue) * 100;
  return buildComputedResult(
    'net_profit_margin',
    inputs,
    margin,
    `(Net Profit ${netRes.value.toFixed(2)} / Revenue ${inputs.revenue.toFixed(2)}) * 100 = ${margin.toFixed(2)}%`
  );
}

/** 10. Return on Investment (ROI) = ((Investment Gain - Investment Cost) / Investment Cost) * 100 */
export function calculateRoi(inputs: FinancialInputs): MetricResult {
  const missing = missingFromInputs(inputs, ['investmentGain', 'investmentCost']);
  if (missing.length > 0) {
    return buildUnavailableResult('roi', inputs, missing, `Missing required fields: ${missing.join(', ')}`);
  }
  if (inputs.investmentCost! <= 0) {
    return buildUnavailableResult(
      'roi',
      inputs,
      [],
      'Invalid denominator: Investment Cost must be greater than 0.'
    );
  }
  const roi = ((inputs.investmentGain! - inputs.investmentCost!) / inputs.investmentCost!) * 100;
  return buildComputedResult(
    'roi',
    inputs,
    roi,
    `((Gain ${inputs.investmentGain!.toFixed(2)} - Cost ${inputs.investmentCost!.toFixed(2)}) / Cost ${inputs.investmentCost!.toFixed(2)}) * 100 = ${roi.toFixed(2)}%`
  );
}
