import type { FinancialInputs, MetricResult } from '@/types/bi';
import { buildComputedResult, buildUnavailableResult, missingFromInputs } from './helpers';

/** 11. Current Ratio = Current Assets / Current Liabilities */
export function calculateCurrentRatio(inputs: FinancialInputs): MetricResult {
  const missing = missingFromInputs(inputs, ['currentAssets', 'currentLiabilities']);
  if (missing.length > 0) {
    return buildUnavailableResult('current_ratio', inputs, missing, `Missing required fields: ${missing.join(', ')}`);
  }
  if (inputs.currentLiabilities! <= 0) {
    return buildUnavailableResult(
      'current_ratio',
      inputs,
      [],
      'Cannot compute Current Ratio: Current Liabilities must be greater than 0.'
    );
  }
  const ratio = inputs.currentAssets! / inputs.currentLiabilities!;
  return buildComputedResult(
    'current_ratio',
    inputs,
    ratio,
    `Current Assets (${inputs.currentAssets!.toFixed(2)}) / Current Liabilities (${inputs.currentLiabilities!.toFixed(2)}) = ${ratio.toFixed(2)}x`
  );
}

/** 12. Quick Ratio = (Cash + Accounts Receivable + Short-Term Investments) / Current Liabilities */
export function calculateQuickRatio(inputs: FinancialInputs): MetricResult {
  const missing = missingFromInputs(inputs, [
    'cashAndEquivalents',
    'accountsReceivable',
    'shortTermInvestments',
    'currentLiabilities',
  ]);
  if (missing.length > 0) {
    return buildUnavailableResult('quick_ratio', inputs, missing, `Missing required fields: ${missing.join(', ')}`);
  }
  if (inputs.currentLiabilities! <= 0) {
    return buildUnavailableResult(
      'quick_ratio',
      inputs,
      [],
      'Cannot compute Quick Ratio: Current Liabilities must be greater than 0.'
    );
  }
  const quickAssets =
    inputs.cashAndEquivalents! + inputs.accountsReceivable! + inputs.shortTermInvestments!;
  const ratio = quickAssets / inputs.currentLiabilities!;
  return buildComputedResult(
    'quick_ratio',
    inputs,
    ratio,
    `(Cash ${inputs.cashAndEquivalents!.toFixed(2)} + AR ${inputs.accountsReceivable!.toFixed(2)} + ST Inv ${inputs.shortTermInvestments!.toFixed(2)}) / Current Liabilities (${inputs.currentLiabilities!.toFixed(2)}) = ${ratio.toFixed(2)}x`
  );
}

/** 13. Working Capital = Current Assets - Current Liabilities */
export function calculateWorkingCapital(inputs: FinancialInputs): MetricResult {
  const missing = missingFromInputs(inputs, ['currentAssets', 'currentLiabilities']);
  if (missing.length > 0) {
    return buildUnavailableResult('working_capital', inputs, missing, `Missing required fields: ${missing.join(', ')}`);
  }
  const wc = inputs.currentAssets! - inputs.currentLiabilities!;
  return buildComputedResult(
    'working_capital',
    inputs,
    wc,
    `Current Assets (${inputs.currentAssets!.toFixed(2)}) - Current Liabilities (${inputs.currentLiabilities!.toFixed(2)}) = ${wc.toFixed(2)}`
  );
}

/** 14. Debt-to-Equity Ratio = Total Debt / Total Equity */
export function calculateDebtToEquityRatio(inputs: FinancialInputs): MetricResult {
  const missing = missingFromInputs(inputs, ['totalDebt', 'closingTotalEquityPoint']);
  if (missing.length > 0) {
    return buildUnavailableResult('debt_to_equity_ratio', inputs, missing, `Missing required fields: ${missing.join(', ')}`);
  }
  if (inputs.closingTotalEquityPoint! === 0) {
    return buildUnavailableResult(
      'debt_to_equity_ratio',
      inputs,
      [],
      'Cannot divide by zero: Total Equity is 0.'
    );
  }
  const ratio = inputs.totalDebt! / inputs.closingTotalEquityPoint!;
  const caveat =
    inputs.closingTotalEquityPoint! < 0
      ? 'Warning: Total Equity is negative, making the Debt-to-Equity ratio negative.'
      : undefined;
  return buildComputedResult(
    'debt_to_equity_ratio',
    inputs,
    ratio,
    `Total Debt (${inputs.totalDebt!.toFixed(2)}) / Total Equity (${inputs.closingTotalEquityPoint!.toFixed(2)}) = ${ratio.toFixed(2)}x`,
    caveat
  );
}

/** 15. Interest Coverage Ratio = EBIT / Interest Expense */
export function calculateInterestCoverageRatio(inputs: FinancialInputs): MetricResult {
  const missing = missingFromInputs(inputs, ['ebit', 'interestExpense']);
  if (missing.length > 0) {
    return buildUnavailableResult('interest_coverage_ratio', inputs, missing, `Missing required fields: ${missing.join(', ')}`);
  }
  if (inputs.interestExpense! <= 0) {
    return buildUnavailableResult(
      'interest_coverage_ratio',
      inputs,
      [],
      'Cannot compute Interest Coverage: Interest Expense must be greater than 0.'
    );
  }
  const ratio = inputs.ebit! / inputs.interestExpense!;
  return buildComputedResult(
    'interest_coverage_ratio',
    inputs,
    ratio,
    `EBIT (${inputs.ebit!.toFixed(2)}) / Interest Expense (${inputs.interestExpense!.toFixed(2)}) = ${ratio.toFixed(2)}x`
  );
}
