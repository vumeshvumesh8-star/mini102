export type DatasetCategory =
  | 'sales_transactions'
  | 'income_statements'
  | 'balance_sheets'
  | 'cash_flow_statements'
  | 'customers'
  | 'products'
  | 'inventory_records';

export type CanonicalField =
  | 'record_date'
  | 'order_id'
  | 'customer_id'
  | 'product_name'
  | 'category'
  | 'quantity'
  | 'unit_price'
  | 'discount'
  | 'revenue'
  | 'cogs'
  | 'operating_expenses'
  | 'marketing_spend'
  | 'fixed_costs'
  | 'cash_inflow'
  | 'cash_outflow'
  | 'cash_balance'
  | 'receivables'
  | 'inventory_value'
  | 'order_status'
  | 'headcount';

export interface BusinessRecord {
  id: string;
  record_date: string; // YYYY-MM-DD
  order_id?: string;
  customer_id?: string;
  product_name?: string;
  category?: string;
  quantity?: number;
  unit_price?: number;
  discount?: number;
  revenue?: number;
  cogs?: number;
  operating_expenses?: number;
  marketing_spend?: number;
  fixed_costs?: number;
  cash_inflow?: number;
  cash_outflow?: number;
  cash_balance?: number;
  receivables?: number;
  inventory_value?: number;
  order_status?: 'completed' | 'returned' | 'cancelled' | 'pending' | string;
  headcount?: number;
}

export type DatasetSource = 'user' | 'demo';

export interface ValidationIssue {
  rowNumber: number;
  field: string;
  rawValue?: string;
  severity: 'error' | 'warning';
  category: 'missing' | 'type' | 'date' | 'range' | 'duplicate';
  message: string;
}

export interface RejectedRowEntry {
  rowNumber: number;
  reason: string;
  rawRow: Record<string, string>;
}

export interface ValidationSummary {
  totalRows: number;
  validRows: number;
  warningRows: number;
  rejectedRows: number;
  duplicateRows: number;
  issues: ValidationIssue[];
  rejectedPreview: RejectedRowEntry[];
}

export type ImportedRecordRow = Record<string, string | number | null>;

export interface DatasetInfo {
  id: string;
  name: string;
  datasetType: DatasetCategory;
  source: DatasetSource;
  businessId?: string;
  userId?: string;
  filename: string;
  uploadedAt: string;
  dateRangeStart: string | null;
  dateRangeEnd: string | null;
  availableFields: CanonicalField[];
  mappedFieldKeys: string[];
  records: BusinessRecord[];
  importedRows: ImportedRecordRow[];
  validationSummary: ValidationSummary;
}

export interface DatasetHistoryEntry {
  historyId: string;
  datasetId: string;
  name: string;
  filename: string;
  datasetType: DatasetCategory;
  uploadedAt: string;
  rowCount: number;
  rejectedRows: number;
  dateRangeStart: string | null;
  dateRangeEnd: string | null;
  status: 'active' | 'archived';
  snapshot: DatasetInfo;
}

export type DateRangePreset = 'all' | '30d' | '90d' | '6m' | 'ytd' | 'custom';

export interface DateRangeFilter {
  preset: DateRangePreset;
  startDate: string;
  endDate: string;
}

export type CurrencyCode = 'USD' | 'INR' | 'EUR' | 'GBP';

export type LanguageCode = 'en' | 'hi' | 'kn' | 'te' | 'ta' | 'mr';

export type ThemeMode = 'light' | 'dark';

export type DateFormatOption =
  | 'YYYY-MM-DD'
  | 'DD/MM/YYYY'
  | 'MM/DD/YYYY'
  | 'MMM DD, YYYY';

export interface UserProfileInfo {
  fullName: string;
  email: string;
  roleLabel: string;
}

export interface MetricDisplayPreferences {
  decimalPlaces: 0 | 1 | 2;
  compactNumbers: boolean;
  showFormulasByDefault: boolean;
  showUnavailableReasons: boolean;
}

export interface NotificationPreferences {
  performanceAlerts: boolean;
  uploadValidation: boolean;
  reportExports: boolean;
  aiSetupReminders: boolean;
}

export interface WorkspacePreferences {
  language: LanguageCode;
  theme: ThemeMode;
  dateFormat: DateFormatOption;
  metrics: MetricDisplayPreferences;
  notifications: NotificationPreferences;
}

export interface BusinessProfile {
  businessName: string;
  industry: string;
  currency: CurrencyCode;
  fiscalYearStart?: number; // 1 = January ... 12 = December
}

export type MetricDomain =
  | 'financial_performance'
  | 'profitability'
  | 'liquidity_health'
  | 'operational_sales'
  | 'advanced_analytics';

export type MetricUnit = 'currency' | 'percent' | 'number' | 'ratio' | 'days' | 'units';

export type ValueKind = 'actual' | 'estimate';

export interface ClvAssumptions {
  customerLifespanYears: number;
  grossMarginWeightPct: number; // 100 = revenue-based CLV, or e.g. 55 = margin-adjusted CLV
}

export interface FinancialInputs {
  calculationPeriod: string;
  // Financial Performance
  revenue: number | null;
  previousPeriodRevenue: number | null;
  cogs: number | null;
  operatingExpenses: number | null;
  marketingSpend: number | null;
  depreciation: number | null;
  amortization: number | null;
  ebit: number | null;
  interestExpense: number | null;
  taxExpense: number | null;
  netIncome: number | null;

  // Investment & Capital
  investmentGain: number | null;
  investmentCost: number | null;

  // Balance Sheet / Liquidity (Opening & Closing for averages)
  currentAssets: number | null;
  currentLiabilities: number | null;
  cashAndEquivalents: number | null;
  accountsReceivable: number | null;
  shortTermInvestments: number | null;
  accountsPayable: number | null;
  totalDebt: number | null;
  openingInventory: number | null;
  closingInventory: number | null;
  openingTotalAssets: number | null;
  closingTotalAssets: number | null;
  openingTotalEquity: number | null;
  closingTotalEquity: number | null;
  closingTotalEquityPoint: number | null;

  // Operational, Customer & Break-Even
  totalOrders: number | null;
  unitsSold: number | null;
  fixedCosts: number | null;
  variableCostPerUnit: number | null;
  sellingPricePerUnit: number | null;
  periodDays: number | null;
  customersAtStart: number | null;
  customersAtEnd: number | null;
  newCustomersAcquired: number | null;
  activeCustomers: number | null;
  purchaseFrequencyPerYear: number | null;
  averagePurchaseValue: number | null;
}

export interface MetricDefinition {
  id: string;
  number: number;
  name: string;
  domain: MetricDomain;
  formula: string;
  description: string;
  requiredFields: Array<keyof FinancialInputs>;
  unit: MetricUnit;
  valueKind: ValueKind;
  higherIsBetter: boolean | null;
  caveats?: string;
}

export interface MetricResult extends MetricDefinition {
  status: 'computed' | 'unavailable';
  value: number | null;
  previousValue: number | null;
  deltaPct: number | null;
  calculationPeriod: string;
  missingFields: string[];
  unavailableReason?: string;
  inputsSummary: string;
  assumptionsUsed?: string;
  recordCountUsed: number;
}

export interface TimeSeriesPoint {
  period: string;
  label: string;
  revenue: number;
  cogs: number;
  operatingExpenses: number;
  grossProfit: number;
  ebitda: number;
  netProfit: number;
  netCashFlow: number;
  orders: number;
}

export interface CategoryBreakdownPoint {
  category: string;
  revenue: number;
  cogs: number;
  grossProfit: number;
  marginPct: number;
  sharePct: number;
  orders: number;
}

export interface ProductPerformancePoint {
  productName: string;
  category: string;
  revenue: number;
  unitsSold: number;
  grossProfit: number;
  marginPct: number;
}

export interface BusinessInsight {
  id: string;
  title: string;
  summary: string;
  tone: 'positive' | 'warning' | 'neutral';
  metricId: string;
  evidence: string;
}

export interface ForecastPoint {
  period: string;
  label: string;
  actual: number | null;
  predicted: number | null;
  lowerBound: number | null;
  upperBound: number | null;
}

export interface AnomalyItem {
  period: string;
  label: string;
  metricName: string;
  actualValue: number;
  expectedValue: number;
  zScore: number;
  direction: 'spike' | 'drop';
  explanation: string;
}

export interface WhatIfAssumptions {
  priceChangePct: number;
  volumeChangePct: number;
  cogsChangePct: number;
  opexChangePct: number;
  marketingChangePct: number;
  inventoryChangePct: number;
}

export interface WhatIfComparisonRow {
  id: string;
  metric: string;
  unit: MetricUnit;
  baseline: number | null;
  projected: number | null;
  delta: number | null;
  deltaPct: number | null;
  formula: string;
  unavailableReason?: string;
}

export interface SavedScenario {
  id: string;
  name: string;
  createdAt: string;
  datasetId: string;
  assumptions: WhatIfAssumptions;
  projectedRevenue: number | null;
  projectedGrossProfit: number | null;
  projectedOperatingProfit: number | null;
  projectedEbitda: number | null;
  projectedGrossMarginPct: number | null;
  projectedBreakEvenUnits: number | null;
  projectedNetProfit: number | null;
}

export interface NotificationItem {
  id: string;
  title: string;
  description: string;
  timestamp: string;
  read: boolean;
  tone: 'info' | 'success' | 'warning';
  category?: 'graph' | 'performance' | 'dataset' | 'report' | 'system';
  actionPath?: string;
  graphId?: string;
}

export interface ExportLogItem {
  id: string;
  filename: string;
  format: 'CSV' | 'PDF' | 'EXCEL';
  datasetName: string;
  createdAt: string;
  rowCount: number;
}

export type AlertSeverity = 'critical' | 'warning' | 'positive' | 'info';

export type AlertCategory =
  | 'revenue'
  | 'margin'
  | 'expense'
  | 'product'
  | 'inventory'
  | 'kpi';

export interface MonitoringThresholds {
  movingAverageWindow: number; // default 3 periods
  zScoreThreshold: number; // default 2.0
  iqrMultiplier: number; // default 1.5
  revenueChangePct: number; // default 15%
  marginDropPts: number; // default 3.0 percentage points
  expenseSpikePct: number; // default 15%
  inventoryChangePct: number; // default 20%
  productDeclinePct: number; // default 15%
  lowProductMarginPct: number; // default 25%
}

export interface AlertSupportingData {
  method: string;
  zScore: number | null;
  iqrBounds: string | null;
  movingAverage: string | null;
  pctChange: number | null;
  sampleCount: number;
  dataNote: string;
}

export interface PerformanceAlert {
  id: string;
  category: AlertCategory;
  metricName: string;
  observedValue: string;
  comparisonValue: string;
  timePeriod: string;
  reason: string;
  severity: AlertSeverity;
  supportingData: AlertSupportingData;
}

export interface HistoricalPeriodRow {
  period: string;
  label: string;
  revenue: number;
  revenueMovingAvg: number | null;
  grossMarginPct: number | null;
  operatingExpenses: number;
  cogs: number;
  netProfit: number;
  inventoryValue: number | null;
  revenueZScore: number | null;
  isRevenueIqrOutlier: boolean;
}

export interface ProductTrendRow {
  productName: string;
  category: string;
  latestRevenue: number;
  priorRevenue: number;
  changePct: number | null;
  totalRevenue: number;
  grossMarginPct: number;
  unitsSold: number;
  status: 'declining' | 'low_margin' | 'healthy';
}

export interface KpiChangeHighlight {
  metricId: string;
  metricName: string;
  currentFormatted: string;
  previousFormatted: string;
  deltaPct: number | null;
  isSignificant: boolean;
}

