import type { ClvAssumptions, FinancialInputs, MetricResult } from '@/types/bi';
import {
  buildComputedResult,
  buildUnavailableResult,
  missingFromInputs,
  safeAverageBalance,
} from './helpers';

export const DEFAULT_CLV_ASSUMPTIONS: ClvAssumptions = {
  customerLifespanYears: 3,
  grossMarginWeightPct: 100,
};

/** 16. Sales Growth Rate = ((Current Sales - Previous Sales) / Previous Sales) * 100 */
export function calculateSalesGrowthRate(inputs: FinancialInputs): MetricResult {
  const missing = missingFromInputs(inputs, ['revenue', 'previousPeriodRevenue']);
  if (missing.length > 0) {
    return buildUnavailableResult('sales_growth_rate', inputs, missing, `Missing required fields: ${missing.join(', ')}`);
  }
  if (inputs.previousPeriodRevenue! <= 0) {
    return buildUnavailableResult(
      'sales_growth_rate',
      inputs,
      [],
      'Cannot compute Sales Growth: Previous Period Sales must be greater than 0.'
    );
  }
  const growth =
    ((inputs.revenue! - inputs.previousPeriodRevenue!) / inputs.previousPeriodRevenue!) * 100;
  return buildComputedResult(
    'sales_growth_rate',
    inputs,
    growth,
    `((Current ${inputs.revenue!.toFixed(2)} - Previous ${inputs.previousPeriodRevenue!.toFixed(2)}) / Previous ${inputs.previousPeriodRevenue!.toFixed(2)}) * 100 = ${growth.toFixed(2)}%`
  );
}

/** 17. Average Order Value (AOV) = Total Revenue / Number of Orders */
export function calculateAverageOrderValue(inputs: FinancialInputs): MetricResult {
  const missing = missingFromInputs(inputs, ['revenue', 'totalOrders']);
  if (missing.length > 0) {
    return buildUnavailableResult('average_order_value', inputs, missing, `Missing required fields: ${missing.join(', ')}`);
  }
  if (inputs.totalOrders! <= 0) {
    return buildUnavailableResult(
      'average_order_value',
      inputs,
      [],
      'Cannot divide by zero: Number of Orders must be greater than 0.'
    );
  }
  const aov = inputs.revenue! / inputs.totalOrders!;
  return buildComputedResult(
    'average_order_value',
    inputs,
    aov,
    `Total Revenue (${inputs.revenue!.toFixed(2)}) / Orders (${inputs.totalOrders!}) = ${aov.toFixed(2)}`
  );
}

/** 18. Inventory Turnover = COGS / Average Inventory ((Opening + Closing) / 2) */
export function calculateInventoryTurnover(inputs: FinancialInputs): MetricResult {
  const missing = missingFromInputs(inputs, ['cogs', 'openingInventory', 'closingInventory']);
  if (missing.length > 0) {
    return buildUnavailableResult('inventory_turnover', inputs, missing, `Missing required fields: ${missing.join(', ')}`);
  }
  const avgInventory = safeAverageBalance(inputs.openingInventory, inputs.closingInventory);
  if (avgInventory === null || avgInventory <= 0) {
    return buildUnavailableResult(
      'inventory_turnover',
      inputs,
      [],
      'Cannot compute Inventory Turnover: Average Inventory must be greater than 0.'
    );
  }
  const turnover = inputs.cogs! / avgInventory;
  return buildComputedResult(
    'inventory_turnover',
    inputs,
    turnover,
    `COGS (${inputs.cogs!.toFixed(2)}) / Avg Inventory (${avgInventory.toFixed(2)} from opening ${inputs.openingInventory!.toFixed(2)} & closing ${inputs.closingInventory!.toFixed(2)}) = ${turnover.toFixed(2)}x`
  );
}

/** 19. Customer Retention Rate = ((Customers at End - New Customers Acquired) / Customers at Start) * 100 */
export function calculateCustomerRetentionRate(inputs: FinancialInputs): MetricResult {
  const missing = missingFromInputs(inputs, [
    'customersAtStart',
    'customersAtEnd',
    'newCustomersAcquired',
  ]);
  if (missing.length > 0) {
    return buildUnavailableResult('customer_retention_rate', inputs, missing, `Missing required fields: ${missing.join(', ')}`);
  }
  if (inputs.customersAtStart! <= 0) {
    return buildUnavailableResult(
      'customer_retention_rate',
      inputs,
      [],
      'Cannot compute Retention Rate: Customers at Start must be greater than 0.'
    );
  }
  const retained = inputs.customersAtEnd! - inputs.newCustomersAcquired!;
  const rate = (retained / inputs.customersAtStart!) * 100;
  return buildComputedResult(
    'customer_retention_rate',
    inputs,
    rate,
    `((End ${inputs.customersAtEnd!} - New ${inputs.newCustomersAcquired!}) / Start ${inputs.customersAtStart!}) * 100 = ${rate.toFixed(2)}%`
  );
}

/**
 * 20. Customer Lifetime Value (CLV) [ESTIMATE]
 * CLV = Average Purchase Value * Purchase Frequency/Yr * Customer Lifespan (Yrs) * (Gross Margin Weight % / 100)
 */
export function calculateCustomerLifetimeValue(
  inputs: FinancialInputs,
  assumptions: ClvAssumptions = DEFAULT_CLV_ASSUMPTIONS
): MetricResult {
  const missing = missingFromInputs(inputs, ['averagePurchaseValue', 'purchaseFrequencyPerYear']);
  if (missing.length > 0) {
    return buildUnavailableResult('customer_lifetime_value', inputs, missing, `Missing required fields: ${missing.join(', ')}`);
  }
  if (assumptions.customerLifespanYears <= 0 || assumptions.grossMarginWeightPct <= 0) {
    return buildUnavailableResult(
      'customer_lifetime_value',
      inputs,
      [],
      'CLV assumptions (Customer Lifespan and Margin Weight %) must be positive.'
    );
  }
  const marginFactor = assumptions.grossMarginWeightPct / 100;
  const clv =
    inputs.averagePurchaseValue! *
    inputs.purchaseFrequencyPerYear! *
    assumptions.customerLifespanYears *
    marginFactor;

  return buildComputedResult(
    'customer_lifetime_value',
    inputs,
    clv,
    `Avg Purchase (${inputs.averagePurchaseValue!.toFixed(2)}) × Freq (${inputs.purchaseFrequencyPerYear!.toFixed(2)}/yr) × Lifespan (${assumptions.customerLifespanYears} yrs) × Weight (${assumptions.grossMarginWeightPct}%) = ${clv.toFixed(2)}`,
    `Estimate using configurable assumptions: Lifespan = ${assumptions.customerLifespanYears} years, Gross Margin Weight = ${assumptions.grossMarginWeightPct}%.`
  );
}
