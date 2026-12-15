import type { DatasetCategory } from '@/types/bi';

export interface DatasetFieldSchema {
  key: string;
  label: string;
  required: boolean;
  type: 'date' | 'number' | 'integer' | 'string';
  allowNegative?: boolean;
  aliases: string[];
}

export interface DatasetTypeSpec {
  id: DatasetCategory;
  label: string;
  description: string;
  fields: DatasetFieldSchema[];
  duplicateKeyFields: string[];
  dateColumns: string[];
}

export const DATASET_TYPE_SPECS: Record<DatasetCategory, DatasetTypeSpec> = {
  sales_transactions: {
    id: 'sales_transactions',
    label: 'Sales Transactions',
    description: 'Order-level or daily sales, revenue, COGS, discounts, and expenses.',
    duplicateKeyFields: ['record_date', 'order_id', 'product_name'],
    dateColumns: ['record_date'],
    fields: [
      { key: 'record_date', label: 'Transaction Date', required: true, type: 'date', aliases: ['date', 'record_date', 'transaction_date', 'order_date', 'txn_date', 'invoice_date', 'sale_date', 'timestamp', 'created_at', 'purchase_date', 'billing_date', 'month', 'period', 'txn_dt', 'order_dt'] },
      { key: 'order_id', label: 'Order ID', required: false, type: 'string', aliases: ['order_id', 'invoice_id', 'transaction_id', 'bill_no', 'receipt_no'] },
      { key: 'customer_id', label: 'Customer ID', required: false, type: 'string', aliases: ['customer_id', 'client_id', 'customer', 'customer_name', 'buyer', 'customer_code', 'client_name', 'buyer_id', 'email'] },
      { key: 'product_name', label: 'Product Name', required: false, type: 'string', aliases: ['product_name', 'product', 'item', 'item_name', 'sku_name', 'sku', 'item_title', 'product_title', 'description'] },
      { key: 'category', label: 'Category', required: false, type: 'string', aliases: ['category', 'segment', 'department', 'product_category'] },
      { key: 'quantity', label: 'Quantity', required: false, type: 'number', allowNegative: false, aliases: ['quantity', 'qty', 'units', 'units_sold', 'count', 'qty_sold', 'item_qty'] },
      { key: 'unit_price', label: 'Unit Price', required: false, type: 'number', allowNegative: false, aliases: ['unit_price', 'price', 'rate', 'selling_price'] },
      { key: 'discount', label: 'Discount', required: false, type: 'number', allowNegative: false, aliases: ['discount', 'discounts'] },
      { key: 'revenue', label: 'Revenue', required: true, type: 'number', allowNegative: false, aliases: ['revenue', 'sales', 'total_sales', 'amount', 'net_sales', 'total', 'total_revenue', 'gross_sales', 'total_amount', 'sale_amount', 'gross_revenue', 'net_revenue', 'subtotal', 'line_total', 'sales_amount', 'value'] },
      { key: 'cogs', label: 'COGS', required: false, type: 'number', allowNegative: false, aliases: ['cogs', 'cost_of_goods', 'direct_cost', 'cost', 'cost_of_goods_sold', 'cost_price', 'unit_cost', 'product_cost', 'purchase_cost', 'cogs_amount'] },
      { key: 'operating_expenses', label: 'Operating Expenses', required: false, type: 'number', allowNegative: false, aliases: ['operating_expenses', 'opex', 'expenses', 'expense', 'operating_cost', 'op_ex', 'overhead', 'admin_expense', 'operating_expense'] },
      { key: 'marketing_spend', label: 'Marketing Spend', required: false, type: 'number', allowNegative: false, aliases: ['marketing_spend', 'marketing', 'ad_spend'] },
      { key: 'fixed_costs', label: 'Fixed Costs', required: false, type: 'number', allowNegative: false, aliases: ['fixed_costs', 'fixed_cost'] },
      { key: 'cash_inflow', label: 'Cash Inflow', required: false, type: 'number', allowNegative: false, aliases: ['cash_inflow', 'inflow'] },
      { key: 'cash_outflow', label: 'Cash Outflow', required: false, type: 'number', allowNegative: false, aliases: ['cash_outflow', 'outflow'] },
      { key: 'cash_balance', label: 'Cash Balance', required: false, type: 'number', allowNegative: true, aliases: ['cash_balance', 'ending_cash'] },
      { key: 'receivables', label: 'Receivables', required: false, type: 'number', allowNegative: false, aliases: ['receivables', 'ar'] },
      { key: 'inventory_value', label: 'Inventory Value', required: false, type: 'number', allowNegative: false, aliases: ['inventory_value', 'stock_value'] },
      { key: 'order_status', label: 'Order Status', required: false, type: 'string', aliases: ['order_status', 'status'] },
      { key: 'headcount', label: 'Headcount', required: false, type: 'integer', allowNegative: false, aliases: ['headcount', 'employees'] },
    ],
  },

  income_statements: {
    id: 'income_statements',
    label: 'Income Statements',
    description: 'Periodic profit & loss statements with revenue, COGS, EBITDA, and net profit.',
    duplicateKeyFields: ['period_start', 'period_end'],
    dateColumns: ['period_start', 'period_end'],
    fields: [
      { key: 'period_start', label: 'Period Start Date', required: true, type: 'date', aliases: ['period_start', 'start_date', 'from_date'] },
      { key: 'period_end', label: 'Period End Date', required: true, type: 'date', aliases: ['period_end', 'end_date', 'to_date'] },
      { key: 'revenue', label: 'Revenue', required: true, type: 'number', allowNegative: false, aliases: ['revenue', 'total_revenue', 'sales'] },
      { key: 'cogs', label: 'COGS', required: true, type: 'number', allowNegative: false, aliases: ['cogs', 'cost_of_goods_sold'] },
      { key: 'gross_profit', label: 'Gross Profit', required: false, type: 'number', allowNegative: true, aliases: ['gross_profit'] },
      { key: 'operating_expenses', label: 'Operating Expenses', required: true, type: 'number', allowNegative: false, aliases: ['operating_expenses', 'opex'] },
      { key: 'marketing_spend', label: 'Marketing Spend', required: false, type: 'number', allowNegative: false, aliases: ['marketing_spend', 'marketing'] },
      { key: 'fixed_costs', label: 'Fixed Costs', required: false, type: 'number', allowNegative: false, aliases: ['fixed_costs'] },
      { key: 'ebitda', label: 'EBITDA', required: false, type: 'number', allowNegative: true, aliases: ['ebitda', 'operating_profit'] },
      { key: 'net_profit', label: 'Net Profit', required: false, type: 'number', allowNegative: true, aliases: ['net_profit', 'net_income'] },
    ],
  },

  balance_sheets: {
    id: 'balance_sheets',
    label: 'Balance Sheets',
    description: 'Point-in-time snapshots of cash, receivables, inventory, liabilities, and equity.',
    duplicateKeyFields: ['as_of_date'],
    dateColumns: ['as_of_date'],
    fields: [
      { key: 'as_of_date', label: 'As Of Date', required: true, type: 'date', aliases: ['as_of_date', 'date', 'statement_date'] },
      { key: 'cash_balance', label: 'Cash Balance', required: true, type: 'number', allowNegative: true, aliases: ['cash_balance', 'cash', 'cash_and_equivalents'] },
      { key: 'accounts_receivable', label: 'Accounts Receivable', required: true, type: 'number', allowNegative: false, aliases: ['accounts_receivable', 'receivables', 'ar'] },
      { key: 'inventory_value', label: 'Inventory Value', required: true, type: 'number', allowNegative: false, aliases: ['inventory_value', 'inventory'] },
      { key: 'total_assets', label: 'Total Assets', required: true, type: 'number', allowNegative: false, aliases: ['total_assets', 'assets'] },
      { key: 'accounts_payable', label: 'Accounts Payable', required: false, type: 'number', allowNegative: false, aliases: ['accounts_payable', 'ap'] },
      { key: 'total_liabilities', label: 'Total Liabilities', required: true, type: 'number', allowNegative: false, aliases: ['total_liabilities', 'liabilities'] },
      { key: 'total_equity', label: 'Total Equity', required: true, type: 'number', allowNegative: true, aliases: ['total_equity', 'equity'] },
    ],
  },

  cash_flow_statements: {
    id: 'cash_flow_statements',
    label: 'Cash Flow Statements',
    description: 'Cash inflows, outflows, net cash movement, and ending cash balances.',
    duplicateKeyFields: ['period_start', 'period_end'],
    dateColumns: ['period_start', 'period_end'],
    fields: [
      { key: 'period_start', label: 'Period Start Date', required: true, type: 'date', aliases: ['period_start', 'start_date'] },
      { key: 'period_end', label: 'Period End Date', required: true, type: 'date', aliases: ['period_end', 'end_date'] },
      { key: 'cash_inflow', label: 'Cash Inflow', required: true, type: 'number', allowNegative: false, aliases: ['cash_inflow', 'inflows', 'cash_in'] },
      { key: 'cash_outflow', label: 'Cash Outflow', required: true, type: 'number', allowNegative: false, aliases: ['cash_outflow', 'outflows', 'cash_out'] },
      { key: 'net_cash_flow', label: 'Net Cash Flow', required: false, type: 'number', allowNegative: true, aliases: ['net_cash_flow', 'net_cash'] },
      { key: 'ending_cash_balance', label: 'Ending Cash Balance', required: false, type: 'number', allowNegative: true, aliases: ['ending_cash_balance', 'cash_balance'] },
    ],
  },

  customers: {
    id: 'customers',
    label: 'Customer Information',
    description: 'Customer roster with external IDs, segments, order counts, and lifetime spend.',
    duplicateKeyFields: ['external_customer_id'],
    dateColumns: ['first_order_date', 'last_order_date'],
    fields: [
      { key: 'external_customer_id', label: 'Customer ID', required: true, type: 'string', aliases: ['external_customer_id', 'customer_id', 'client_id'] },
      { key: 'customer_name', label: 'Customer Name', required: false, type: 'string', aliases: ['customer_name', 'name', 'full_name'] },
      { key: 'segment', label: 'Customer Segment', required: false, type: 'string', aliases: ['segment', 'tier', 'group'] },
      { key: 'first_order_date', label: 'First Order Date', required: false, type: 'date', aliases: ['first_order_date', 'joined_date'] },
      { key: 'last_order_date', label: 'Last Order Date', required: false, type: 'date', aliases: ['last_order_date', 'recent_order_date'] },
      { key: 'total_orders', label: 'Total Orders', required: true, type: 'integer', allowNegative: false, aliases: ['total_orders', 'orders_count', 'orders'] },
      { key: 'total_spend', label: 'Total Spend', required: true, type: 'number', allowNegative: false, aliases: ['total_spend', 'lifetime_spend', 'revenue'] },
    ],
  },

  products: {
    id: 'products',
    label: 'Product Information',
    description: 'Product catalog with SKUs, categories, pricing, unit costs, and cumulative sales.',
    duplicateKeyFields: ['product_name'],
    dateColumns: [],
    fields: [
      { key: 'sku', label: 'SKU', required: false, type: 'string', aliases: ['sku', 'product_code', 'item_code'] },
      { key: 'product_name', label: 'Product Name', required: true, type: 'string', aliases: ['product_name', 'name', 'item_name'] },
      { key: 'category', label: 'Category', required: false, type: 'string', aliases: ['category', 'department'] },
      { key: 'unit_price', label: 'Unit Price', required: true, type: 'number', allowNegative: false, aliases: ['unit_price', 'price', 'selling_price'] },
      { key: 'unit_cost', label: 'Unit Cost', required: false, type: 'number', allowNegative: false, aliases: ['unit_cost', 'cost', 'cogs'] },
      { key: 'units_sold', label: 'Units Sold', required: false, type: 'number', allowNegative: false, aliases: ['units_sold', 'quantity_sold'] },
      { key: 'total_revenue', label: 'Total Revenue', required: false, type: 'number', allowNegative: false, aliases: ['total_revenue', 'revenue'] },
    ],
  },

  inventory_records: {
    id: 'inventory_records',
    label: 'Inventory Records',
    description: 'Stock-on-hand snapshots, reorder thresholds, unit costs, and warehouse valuations.',
    duplicateKeyFields: ['as_of_date', 'product_name'],
    dateColumns: ['as_of_date'],
    fields: [
      { key: 'as_of_date', label: 'Snapshot Date', required: true, type: 'date', aliases: ['as_of_date', 'date', 'snapshot_date'] },
      { key: 'sku', label: 'SKU', required: false, type: 'string', aliases: ['sku', 'item_code'] },
      { key: 'product_name', label: 'Product Name', required: true, type: 'string', aliases: ['product_name', 'product', 'item'] },
      { key: 'warehouse_location', label: 'Warehouse / Shelf', required: false, type: 'string', aliases: ['warehouse_location', 'location', 'warehouse'] },
      { key: 'quantity_on_hand', label: 'Quantity On Hand', required: true, type: 'number', allowNegative: false, aliases: ['quantity_on_hand', 'qty_on_hand', 'stock_qty'] },
      { key: 'reorder_level', label: 'Reorder Level', required: false, type: 'number', allowNegative: false, aliases: ['reorder_level', 'min_stock'] },
      { key: 'unit_cost', label: 'Unit Cost', required: false, type: 'number', allowNegative: false, aliases: ['unit_cost', 'cost'] },
      { key: 'total_inventory_value', label: 'Total Inventory Value', required: true, type: 'number', allowNegative: false, aliases: ['total_inventory_value', 'inventory_value', 'stock_value'] },
    ],
  },
};

export const DATASET_CATEGORY_OPTIONS: Array<{ value: DatasetCategory; label: string }> =
  Object.values(DATASET_TYPE_SPECS).map((spec) => ({
    value: spec.id,
    label: spec.label,
  }));
