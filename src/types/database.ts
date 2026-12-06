import type { CurrencyCode, DatasetCategory, ValidationSummary, WhatIfAssumptions } from './bi';

export interface DbProfileRow {
  id: string;
  full_name: string | null;
  email: string | null;
  avatar_url: string | null;
  user_preferences?: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
}

export interface DbBusinessRow {
  id: string;
  owner_id: string;
  name: string;
  industry: string | null;
  currency: CurrencyCode;
  fiscal_year_start: number;
  created_at: string;
  updated_at: string;
}

export interface DbDatasetRow {
  id: string;
  business_id: string;
  user_id: string;
  name: string;
  description: string | null;
  dataset_type?: DatasetCategory;
  source_type: 'csv' | 'manual' | 'api';
  row_count: number;
  rejected_row_count?: number;
  date_range_start: string | null;
  date_range_end: string | null;
  available_fields: string[];
  column_mapping: Record<string, string>;
  validation_summary: ValidationSummary;
  status: 'draft' | 'validating' | 'ready' | 'error';
  created_at: string;
  updated_at: string;
}

export interface DbUploadedFileRow {
  id: string;
  business_id: string;
  dataset_id: string | null;
  user_id: string;
  file_name: string;
  file_size_bytes: number;
  mime_type: string;
  storage_path: string | null;
  checksum_sha256: string | null;
  upload_status: 'pending' | 'validated' | 'failed';
  error_report: unknown[];
  created_at: string;
  updated_at: string;
}

export interface DbSalesTransactionRow {
  id: string;
  business_id: string;
  dataset_id: string;
  user_id: string;
  transaction_date: string;
  order_id: string | null;
  customer_external_id: string | null;
  product_external_id: string | null;
  product_name: string | null;
  category: string | null;
  quantity: number | null;
  unit_price: number | null;
  discount: number | null;
  revenue: number | null;
  cogs: number | null;
  operating_expenses: number | null;
  marketing_spend: number | null;
  fixed_costs: number | null;
  cash_inflow: number | null;
  cash_outflow: number | null;
  cash_balance: number | null;
  receivables: number | null;
  inventory_value: number | null;
  order_status: string;
  headcount: number | null;
  created_at: string;
  updated_at: string;
}

export interface DbIncomeStatementRow {
  id: string;
  business_id: string;
  dataset_id: string | null;
  user_id: string;
  period_start: string;
  period_end: string;
  revenue: number;
  cogs: number;
  gross_profit: number;
  operating_expenses: number;
  marketing_spend: number;
  fixed_costs: number;
  ebitda: number;
  net_profit: number;
  created_at: string;
  updated_at: string;
}

export interface DbBalanceSheetRow {
  id: string;
  business_id: string;
  dataset_id: string | null;
  user_id: string;
  as_of_date: string;
  cash_balance: number;
  accounts_receivable: number;
  inventory_value: number;
  total_assets: number;
  accounts_payable: number;
  total_liabilities: number;
  total_equity: number;
  created_at: string;
  updated_at: string;
}

export interface DbCashFlowStatementRow {
  id: string;
  business_id: string;
  dataset_id: string | null;
  user_id: string;
  period_start: string;
  period_end: string;
  cash_inflow: number;
  cash_outflow: number;
  net_cash_flow: number;
  ending_cash_balance: number | null;
  created_at: string;
  updated_at: string;
}

export interface DbCustomerRow {
  id: string;
  business_id: string;
  dataset_id: string | null;
  user_id: string;
  external_customer_id: string;
  customer_name: string | null;
  segment: string | null;
  first_order_date: string | null;
  last_order_date: string | null;
  total_orders: number;
  total_spend: number;
  created_at: string;
  updated_at: string;
}

export interface DbInventoryRecordRow {
  id: string;
  business_id: string;
  dataset_id: string;
  user_id: string;
  as_of_date: string;
  sku: string | null;
  product_name: string;
  warehouse_location: string | null;
  quantity_on_hand: number;
  reorder_level: number | null;
  unit_cost: number | null;
  total_inventory_value: number;
  created_at: string;
  updated_at: string;
}

export interface DbProductRow {
  id: string;
  business_id: string;
  dataset_id: string | null;
  user_id: string;
  sku: string | null;
  product_name: string;
  category: string | null;
  unit_price: number | null;
  unit_cost: number | null;
  units_sold: number;
  total_revenue: number;
  created_at: string;
  updated_at: string;
}

export interface DbBusinessMetricRow {
  id: string;
  business_id: string;
  dataset_id: string;
  user_id: string;
  metric_key: string;
  metric_name: string;
  domain: string;
  period_start: string | null;
  period_end: string | null;
  status: 'computed' | 'unavailable';
  metric_value: number | null;
  previous_value: number | null;
  delta_pct: number | null;
  formula: string;
  missing_fields: string[];
  inputs_summary: string | null;
  created_at: string;
  updated_at: string;
}

export interface DbAnalyticsResultRow {
  id: string;
  business_id: string;
  dataset_id: string;
  user_id: string;
  analysis_type: string;
  period_scope: string;
  payload: Record<string, unknown>;
  explainability: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface DbForecastRow {
  id: string;
  business_id: string;
  dataset_id: string;
  user_id: string;
  target_metric: string;
  model_method: string;
  horizon_periods: number;
  r_squared: number | null;
  slope_per_period: number | null;
  forecast_points: unknown[];
  anomalies: unknown[];
  created_at: string;
  updated_at: string;
}

export interface DbScenarioRow {
  id: string;
  business_id: string;
  dataset_id: string;
  user_id: string;
  name: string;
  description: string | null;
  assumptions: WhatIfAssumptions;
  baseline_snapshot: Record<string, unknown>;
  projected_snapshot: {
    projectedRevenue: number | null;
    projectedGrossProfit?: number | null;
    projectedOperatingProfit?: number | null;
    projectedEbitda?: number | null;
    projectedGrossMarginPct?: number | null;
    projectedBreakEvenUnits?: number | null;
    projectedNetProfit: number | null;
  };
  created_at: string;
  updated_at: string;
}

export interface DbAiConversationRow {
  id: string;
  business_id: string;
  dataset_id: string | null;
  user_id: string;
  title: string;
  created_at: string;
  updated_at: string;
}

export interface DbAiMessageRow {
  id: string;
  conversation_id: string;
  business_id: string;
  user_id: string;
  role: 'user' | 'assistant';
  content: string;
  explainability_payload: Record<string, unknown>;
  provider_metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface DbGeneratedReportRow {
  id: string;
  business_id: string;
  dataset_id: string | null;
  user_id: string;
  report_name: string;
  export_format: 'csv' | 'pdf';
  report_scope: string;
  row_count: number;
  created_at: string;
  updated_at: string;
}
