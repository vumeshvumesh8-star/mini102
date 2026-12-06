import type { BusinessRecord, CanonicalField, DatasetInfo, ImportedRecordRow } from '@/types/bi';

/**
 * Isolated Test Fixture Datasets ("Oakwood Artisanal Goods").
 * Used strictly in automated unit/integration test suites.
 */
const SAMPLE_PRODUCTS: Array<{
  name: string;
  category: string;
  unitPrice: number;
  cogsRatio: number;
}> = [
  { name: 'Single-Origin Espresso Roast', category: 'Specialty Coffee', unitPrice: 24, cogsRatio: 0.42 },
  { name: 'Pour-Over Ceramic Dripper', category: 'Brewing Gear', unitPrice: 48, cogsRatio: 0.48 },
  { name: 'Cold Brew Concentrate Pack', category: 'Beverages', unitPrice: 32, cogsRatio: 0.44 },
  { name: 'Precision Burr Grinder', category: 'Brewing Gear', unitPrice: 118, cogsRatio: 0.56 },
  { name: 'Artisan Matcha Tin', category: 'Tea & Botanicals', unitPrice: 36, cogsRatio: 0.4 },
  { name: 'Insulated Travel Tumbler', category: 'Accessories', unitPrice: 29, cogsRatio: 0.45 },
  { name: 'Organic Chai Loose Leaf', category: 'Tea & Botanicals', unitPrice: 22, cogsRatio: 0.38 },
  { name: 'Barista Scale Digital', category: 'Accessories', unitPrice: 64, cogsRatio: 0.52 },
];

const SAMPLE_FIELDS: CanonicalField[] = [
  'record_date',
  'order_id',
  'customer_id',
  'product_name',
  'category',
  'quantity',
  'unit_price',
  'discount',
  'revenue',
  'cogs',
  'operating_expenses',
  'marketing_spend',
  'fixed_costs',
  'cash_inflow',
  'cash_outflow',
  'cash_balance',
  'receivables',
  'inventory_value',
  'order_status',
  'headcount',
];

function generateSampleSalesAndStatements(): {
  sales: BusinessRecord[];
  incomeStatements: ImportedRecordRow[];
  balanceSheets: ImportedRecordRow[];
} {
  const sales: BusinessRecord[] = [];
  const incomeStatements: ImportedRecordRow[] = [];
  const balanceSheets: ImportedRecordRow[] = [];

  const startYear = 2025;
  const startMonth = 11; // Dec 2025 through Nov 2026
  let runningCash = 42000;
  let runningEquity = 58000;
  let orderCounter = 1040;

  for (let m = 0; m < 12; m += 1) {
    const dateObj = new Date(Date.UTC(startYear, startMonth + m, 1));
    const year = dateObj.getUTCFullYear();
    const month = dateObj.getUTCMonth() + 1;
    const ym = `${year}-${String(month).padStart(2, '0')}`;
    const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const periodStart = `${ym}-01`;
    const periodEnd = `${ym}-${String(lastDay).padStart(2, '0')}`;

    const seasonality =
      [1.18, 0.92, 0.95, 1.02, 1.06, 1.1, 1.08, 1.04, 1.12, 1.15, 1.22, 1.28][m] ?? 1;
    const rowsInMonth = 14;

    let monthRev = 0;
    let monthCogs = 0;
    let monthOpex = 0;
    let monthFixed = 0;
    let monthReceivables = 0;
    let monthInventory = 18500 + (m % 4) * 950;

    for (let r = 0; r < rowsInMonth; r += 1) {
      orderCounter += 1;
      const product = SAMPLE_PRODUCTS[(m * 3 + r) % SAMPLE_PRODUCTS.length];
      const day = Math.min(28, 2 + r * 2);
      const recordDate = `${ym}-${String(day).padStart(2, '0')}`;

      const qty = Math.max(1, Math.round((((m + r) % 4) + 2) * seasonality));
      const grossAmount = qty * product.unitPrice;
      const discountPct = r % 5 === 0 ? 0.08 : r % 3 === 0 ? 0.04 : 0;
      const discount = Number((grossAmount * discountPct).toFixed(2));
      const revenue = Number((grossAmount - discount).toFixed(2));
      const cogs = Number((revenue * product.cogsRatio).toFixed(2));
      const operatingExpenses = Number((revenue * 0.24 + 55).toFixed(2));
      const marketingSpend = Number((revenue * 0.075 + (r % 2 === 0 ? 18 : 10)).toFixed(2));
      const fixedCosts = Number((195 + (m >= 6 ? 15 : 0)).toFixed(2));

      const isReturned = orderCounter % 29 === 0;
      const isCancelled = orderCounter % 47 === 0;
      const orderStatus = isReturned ? 'returned' : isCancelled ? 'cancelled' : 'completed';

      const cashInflow = orderStatus === 'completed' ? Number((revenue * 0.94).toFixed(2)) : 0;
      const cashOutflow = Number(
        (cogs + operatingExpenses * 0.72 + marketingSpend * 0.65).toFixed(2)
      );
      runningCash = Number((runningCash + (cashInflow - cashOutflow)).toFixed(2));

      const receivables = Number((revenue * 0.09).toFixed(2));
      const inventoryValue = Number((18500 + (m % 4) * 950 - r * 80).toFixed(2));
      const customerId = `CUST-${101 + ((m * 9 + r * 5) % 44)}`;

      monthRev += revenue;
      monthCogs += cogs;
      monthOpex += operatingExpenses;
      monthFixed += fixedCosts;
      monthReceivables += receivables;
      monthInventory = inventoryValue;

      sales.push({
        id: `test-rec-${m}-${r}`,
        record_date: recordDate,
        order_id: `ORD-${orderCounter}`,
        customer_id: customerId,
        product_name: product.name,
        category: product.category,
        quantity: qty,
        unit_price: product.unitPrice,
        discount,
        revenue,
        cogs,
        operating_expenses: operatingExpenses,
        marketing_spend: marketingSpend,
        fixed_costs: fixedCosts,
        cash_inflow: cashInflow,
        cash_outflow: cashOutflow,
        cash_balance: runningCash,
        receivables,
        inventory_value: inventoryValue,
        order_status: orderStatus,
        headcount: m >= 6 ? 9 : 8,
      });
    }

    const depreciation = 210;
    const amortization = 65;
    const ebit = Number((monthRev - monthCogs - monthOpex).toFixed(2));
    const interestExpense = 140;
    const taxable = Math.max(0, ebit - interestExpense);
    const taxExpense = Number((taxable * 0.18).toFixed(2));
    const netProfit = Number((ebit - interestExpense - taxExpense).toFixed(2));
    runningEquity = Number((runningEquity + netProfit).toFixed(2));

    incomeStatements.push({
      period_start: periodStart,
      period_end: periodEnd,
      revenue: Number(monthRev.toFixed(2)),
      cogs: Number(monthCogs.toFixed(2)),
      operating_expenses: Number(monthOpex.toFixed(2)),
      fixed_costs: Number(monthFixed.toFixed(2)),
      ebit,
      depreciation,
      amortization,
      interest_expense: interestExpense,
      tax_expense: taxExpense,
      net_profit: netProfit,
      investment_gain: Number((netProfit + 680).toFixed(2)),
      investment_cost: 1950,
    });

    const shortTermInvestments = 5000 + m * 250;
    const accountsPayable = Number((monthCogs * 0.35).toFixed(2));
    const currentLiabilities = Number((accountsPayable + 2800).toFixed(2));
    const totalLiabilities = Number((currentLiabilities + 12500).toFixed(2));
    const currentAssets = Number(
      (runningCash + monthReceivables + shortTermInvestments + monthInventory).toFixed(2)
    );
    const totalAssets = Number((currentAssets + 34000).toFixed(2));

    balanceSheets.push({
      as_of_date: periodEnd,
      cash_balance: runningCash,
      accounts_receivable: Number(monthReceivables.toFixed(2)),
      short_term_investments: shortTermInvestments,
      inventory_value: monthInventory,
      current_assets: currentAssets,
      total_assets: totalAssets,
      accounts_payable: accountsPayable,
      current_liabilities: currentLiabilities,
      total_liabilities: totalLiabilities,
      total_equity: runningEquity,
    });
  }

  return { sales, incomeStatements, balanceSheets };
}

const SAMPLE_GENERATED = generateSampleSalesAndStatements();

export const DEMO_DATASET: DatasetInfo = {
  id: 'sample-oakwood-2026',
  name: 'Oakwood Artisanal Goods',
  datasetType: 'sales_transactions',
  source: 'user',
  filename: 'oakwood_artisanal_12m.csv',
  uploadedAt: '2026-12-01T09:00:00.000Z',
  dateRangeStart: SAMPLE_GENERATED.sales[0]?.record_date ?? null,
  dateRangeEnd: SAMPLE_GENERATED.sales[SAMPLE_GENERATED.sales.length - 1]?.record_date ?? null,
  availableFields: SAMPLE_FIELDS,
  mappedFieldKeys: SAMPLE_FIELDS,
  records: SAMPLE_GENERATED.sales,
  importedRows: SAMPLE_GENERATED.sales.map((r) => ({ ...r })),
  validationSummary: {
    totalRows: SAMPLE_GENERATED.sales.length,
    validRows: SAMPLE_GENERATED.sales.length,
    warningRows: 0,
    rejectedRows: 0,
    duplicateRows: 0,
    issues: [],
    rejectedPreview: [],
  },
};

export const DEMO_INCOME_STATEMENTS_DATASET: DatasetInfo = {
  id: 'sample-oakwood-income-2026',
  name: 'Oakwood Income Statements',
  datasetType: 'income_statements',
  source: 'user',
  filename: 'oakwood_income_statements.csv',
  uploadedAt: '2026-12-01T09:00:00.000Z',
  dateRangeStart: SAMPLE_GENERATED.sales[0]?.record_date ?? null,
  dateRangeEnd: SAMPLE_GENERATED.sales[SAMPLE_GENERATED.sales.length - 1]?.record_date ?? null,
  availableFields: [],
  mappedFieldKeys: Object.keys(SAMPLE_GENERATED.incomeStatements[0] ?? {}),
  records: [],
  importedRows: SAMPLE_GENERATED.incomeStatements,
  validationSummary: {
    totalRows: SAMPLE_GENERATED.incomeStatements.length,
    validRows: SAMPLE_GENERATED.incomeStatements.length,
    warningRows: 0,
    rejectedRows: 0,
    duplicateRows: 0,
    issues: [],
    rejectedPreview: [],
  },
};

export const DEMO_BALANCE_SHEETS_DATASET: DatasetInfo = {
  id: 'sample-oakwood-balance-2026',
  name: 'Oakwood Balance Sheets',
  datasetType: 'balance_sheets',
  source: 'user',
  filename: 'oakwood_balance_sheets.csv',
  uploadedAt: '2026-12-01T09:00:00.000Z',
  dateRangeStart: SAMPLE_GENERATED.sales[0]?.record_date ?? null,
  dateRangeEnd: SAMPLE_GENERATED.sales[SAMPLE_GENERATED.sales.length - 1]?.record_date ?? null,
  availableFields: [],
  mappedFieldKeys: Object.keys(SAMPLE_GENERATED.balanceSheets[0] ?? {}),
  records: [],
  importedRows: SAMPLE_GENERATED.balanceSheets,
  validationSummary: {
    totalRows: SAMPLE_GENERATED.balanceSheets.length,
    validRows: SAMPLE_GENERATED.balanceSheets.length,
    warningRows: 0,
    rejectedRows: 0,
    duplicateRows: 0,
    issues: [],
    rejectedPreview: [],
  },
};

export const DEMO_BUSINESS_DATASETS: DatasetInfo[] = [
  DEMO_DATASET,
  DEMO_INCOME_STATEMENTS_DATASET,
  DEMO_BALANCE_SHEETS_DATASET,
];
