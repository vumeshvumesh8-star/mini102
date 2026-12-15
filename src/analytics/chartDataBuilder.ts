import type {
  BusinessInsight,
  BusinessRecord,
  CategoryBreakdownPoint,
  CurrencyCode,
  DatasetInfo,
  ImportedRecordRow,
  MetricResult,
  ProductPerformancePoint,
  TimeSeriesPoint,
} from '@/types/bi';
import { formatCurrency, formatMonthLabel } from '@/lib/formatters';

export const MAX_DAILY_CHART_DAYS = 31;

export type TimeGranularity = 'daily' | 'monthly' | 'quarterly' | 'yearly';

export interface GranularSeriesPoint extends TimeSeriesPoint {
  hasExplicitEbitda: boolean;
  ebitdaValue: number | null;
}

export interface CustomerPerformancePoint {
  customerId: string;
  customerLabel: string;
  revenue: number;
  orders: number;
}

export interface InventoryPerformancePoint {
  label: string;
  inventoryValue: number;
  quantityOnHand: number | null;
  reorderLevel: number | null;
}

function formatDayLabel(dateStr: string): string {
  const parts = dateStr.slice(0, 10).split('-');
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  if (!year || !month || !day) return dateStr;
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit',
    timeZone: 'UTC',
  });
}

function toPeriodBucket(dateStr: string, granularity: TimeGranularity): { key: string; label: string } {
  const year = dateStr.slice(0, 4);
  const month = Number(dateStr.slice(5, 7)) || 1;

  if (granularity === 'daily') {
    const dayKey = dateStr.slice(0, 10);
    return { key: dayKey, label: formatDayLabel(dayKey) };
  }
  if (granularity === 'yearly') {
    return { key: year, label: year };
  }
  if (granularity === 'quarterly') {
    const q = Math.floor((month - 1) / 3) + 1;
    return { key: `${year}-Q${q}`, label: `${year} Q${q}` };
  }
  const ym = dateStr.slice(0, 7);
  return { key: ym, label: formatMonthLabel(ym) };
}

/**
 * Builds monthly time-series for forecasting & performance breakdown.
 */
export function buildMonthlyTimeSeries(records: BusinessRecord[]): TimeSeriesPoint[] {
  return buildGranularTimeSeries(records, [], 'monthly');
}

/**
 * Builds Monthly, Quarterly, or Yearly time-series from sales_transactions and/or
 * income_statements without inventing missing EBITDA (EBITDA requires explicit D&A or income_statements.ebitda).
 */
export function buildGranularTimeSeries(
  records: BusinessRecord[],
  incomeStatements: ImportedRecordRow[] = [],
  granularity: TimeGranularity = 'monthly'
): GranularSeriesPoint[] {
  const buckets = new Map<
    string,
    {
      label: string;
      revenue: number;
      cogs: number;
      opex: number;
      marketing: number;
      inflow: number;
      outflow: number;
      ebitdaSum: number;
      hasExplicitEbitda: boolean;
      orders: Set<string>;
    }
  >();

  function ensureBucket(dateStr: string) {
    const { key, label } = toPeriodBucket(dateStr, granularity);
    if (!buckets.has(key)) {
      buckets.set(key, {
        label,
        revenue: 0,
        cogs: 0,
        opex: 0,
        marketing: 0,
        inflow: 0,
        outflow: 0,
        ebitdaSum: 0,
        hasExplicitEbitda: false,
        orders: new Set(),
      });
    }
    return buckets.get(key)!;
  }

  for (const r of records) {
    if (!r.record_date || r.record_date.length < 7) continue;
    const b = ensureBucket(r.record_date);
    b.revenue += r.revenue ?? 0;
    b.cogs += r.cogs ?? 0;
    b.opex += r.operating_expenses ?? 0;
    b.marketing += r.marketing_spend ?? 0;
    b.inflow += r.cash_inflow ?? 0;
    b.outflow += r.cash_outflow ?? 0;
    if (r.order_id) b.orders.add(r.order_id);
  }

  // Merge explicit EBITDA (EBIT + D&A or reported EBITDA) from income_statements if present
  for (const stmt of incomeStatements) {
    const dateStr = String(stmt.period_end ?? stmt.period_start ?? '');
    if (!dateStr || dateStr.length < 7) continue;
    const b = ensureBucket(dateStr);

    if (records.length === 0) {
      b.revenue += typeof stmt.revenue === 'number' ? stmt.revenue : 0;
      b.cogs += typeof stmt.cogs === 'number' ? stmt.cogs : 0;
      b.opex += typeof stmt.operating_expenses === 'number' ? stmt.operating_expenses : 0;
      b.marketing += typeof stmt.marketing_spend === 'number' ? stmt.marketing_spend : 0;
    }

    const explicitEbitda =
      typeof stmt.ebitda === 'number'
        ? stmt.ebitda
        : typeof stmt.ebit === 'number' &&
            typeof stmt.depreciation === 'number' &&
            typeof stmt.amortization === 'number'
          ? stmt.ebit + stmt.depreciation + stmt.amortization
          : null;

    if (explicitEbitda !== null) {
      b.ebitdaSum += explicitEbitda;
      b.hasExplicitEbitda = true;
    }
  }

  const series = Array.from(buckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([period, b]) => {
      const grossProfit = b.revenue - b.cogs;
      const operatingProfit = grossProfit - b.opex;
      const netProfit = operatingProfit - b.marketing;
      return {
        period,
        label: b.label,
        revenue: Number(b.revenue.toFixed(2)),
        cogs: Number(b.cogs.toFixed(2)),
        operatingExpenses: Number(b.opex.toFixed(2)),
        grossProfit: Number(grossProfit.toFixed(2)),
        ebitda: b.hasExplicitEbitda ? Number(b.ebitdaSum.toFixed(2)) : Number(operatingProfit.toFixed(2)),
        ebitdaValue: b.hasExplicitEbitda ? Number(b.ebitdaSum.toFixed(2)) : null,
        hasExplicitEbitda: b.hasExplicitEbitda,
        netProfit: Number(netProfit.toFixed(2)),
        netCashFlow: Number((b.inflow - b.outflow).toFixed(2)),
        orders: b.orders.size,
      };
    });

  return granularity === 'daily' ? series.slice(-MAX_DAILY_CHART_DAYS) : series;
}

export function buildCategoryBreakdown(
  records: BusinessRecord[],
  productRows: ImportedRecordRow[] = []
): CategoryBreakdownPoint[] {
  const buckets = new Map<string, { revenue: number; cogs: number; orders: Set<string>; rowCount: number }>();
  let totalRevenue = 0;

  if (records.length === 0 && productRows.length > 0) {
    for (const r of productRows) {
      const cat = String(r.category ?? '').trim() || 'General';
      if (!buckets.has(cat)) {
        buckets.set(cat, { revenue: 0, cogs: 0, orders: new Set(), rowCount: 0 });
      }
      const b = buckets.get(cat)!;
      const units = typeof r.units_sold === 'number' ? r.units_sold : 0;
      const rev =
        typeof r.total_revenue === 'number'
          ? r.total_revenue
          : typeof r.unit_price === 'number'
            ? r.unit_price * units
            : 0;
      const cost = typeof r.unit_cost === 'number' ? r.unit_cost * units : 0;
      b.revenue += rev;
      b.cogs += cost;
      b.rowCount += 1;
      totalRevenue += rev;
    }
  }

  for (const r of records) {
    const cat = r.category?.trim() || 'Uncategorized';
    if (!buckets.has(cat)) {
      buckets.set(cat, { revenue: 0, cogs: 0, orders: new Set(), rowCount: 0 });
    }
    const b = buckets.get(cat)!;
    const rev = r.revenue ?? 0;
    b.revenue += rev;
    b.cogs += r.cogs ?? 0;
    b.rowCount += 1;
    totalRevenue += rev;
    if (r.order_id) b.orders.add(r.order_id);
  }

  return Array.from(buckets.entries())
    .map(([category, b]) => {
      const grossProfit = b.revenue - b.cogs;
      return {
        category,
        revenue: Number(b.revenue.toFixed(2)),
        cogs: Number(b.cogs.toFixed(2)),
        grossProfit: Number(grossProfit.toFixed(2)),
        marginPct: b.revenue > 0 ? Number(((grossProfit / b.revenue) * 100).toFixed(1)) : 0,
        sharePct: totalRevenue > 0 ? Number(((b.revenue / totalRevenue) * 100).toFixed(1)) : 0,
        orders: b.orders.size > 0 ? b.orders.size : b.rowCount,
      };
    })
    .sort((a, b) => b.revenue - a.revenue);
}

export function buildProductPerformance(
  records: BusinessRecord[],
  limit = 8,
  productRows: ImportedRecordRow[] = []
): ProductPerformancePoint[] {
  if (records.length === 0 && productRows.length > 0) {
    return productRows
      .map((r) => {
        const rev = typeof r.total_revenue === 'number' ? r.total_revenue : 0;
        const units = typeof r.units_sold === 'number' ? r.units_sold : 0;
        const unitCost = typeof r.unit_cost === 'number' ? r.unit_cost : 0;
        const gp = rev - unitCost * units;
        return {
          productName: String(r.product_name ?? 'Unnamed Product'),
          category: String(r.category ?? 'General'),
          revenue: Number(rev.toFixed(2)),
          unitsSold: units,
          grossProfit: Number(gp.toFixed(2)),
          marginPct: rev > 0 ? Number(((gp / rev) * 100).toFixed(1)) : 0,
        };
      })
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, limit);
  }

  const buckets = new Map<
    string,
    { category: string; revenue: number; cogs: number; unitsSold: number }
  >();

  for (const r of records) {
    const name = r.product_name?.trim();
    if (!name) continue;
    if (!buckets.has(name)) {
      buckets.set(name, {
        category: r.category?.trim() || 'General',
        revenue: 0,
        cogs: 0,
        unitsSold: 0,
      });
    }
    const b = buckets.get(name)!;
    b.revenue += r.revenue ?? 0;
    b.cogs += r.cogs ?? 0;
    b.unitsSold += r.quantity ?? 0;
  }

  return Array.from(buckets.entries())
    .map(([productName, b]) => {
      const grossProfit = b.revenue - b.cogs;
      return {
        productName,
        category: b.category,
        revenue: Number(b.revenue.toFixed(2)),
        unitsSold: b.unitsSold,
        grossProfit: Number(grossProfit.toFixed(2)),
        marginPct: b.revenue > 0 ? Number(((grossProfit / b.revenue) * 100).toFixed(1)) : 0,
      };
    })
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, limit);
}

export function buildCustomerPerformance(
  records: BusinessRecord[],
  customerRows: ImportedRecordRow[] = [],
  limit = 8
): CustomerPerformancePoint[] {
  if (records.length === 0 && customerRows.length > 0) {
    return customerRows
      .map((r) => ({
        customerId: String(r.external_customer_id ?? 'Customer'),
        customerLabel: String(r.customer_name || r.external_customer_id || 'Customer'),
        revenue: typeof r.total_spend === 'number' ? Number(r.total_spend.toFixed(2)) : 0,
        orders: typeof r.total_orders === 'number' ? r.total_orders : 0,
      }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, limit);
  }

  const map = new Map<string, { revenue: number; orders: Set<string>; rowCount: number }>();
  for (const r of records) {
    const cid = r.customer_id?.trim();
    if (!cid) continue;
    if (!map.has(cid)) {
      map.set(cid, { revenue: 0, orders: new Set(), rowCount: 0 });
    }
    const entry = map.get(cid)!;
    entry.revenue += r.revenue ?? 0;
    entry.rowCount += 1;
    if (r.order_id) entry.orders.add(r.order_id);
  }

  return Array.from(map.entries())
    .map(([customerId, b]) => ({
      customerId,
      customerLabel: customerId,
      revenue: Number(b.revenue.toFixed(2)),
      orders: b.orders.size > 0 ? b.orders.size : b.rowCount,
    }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, limit);
}

export function buildInventoryPerformance(
  records: BusinessRecord[],
  datasets: DatasetInfo[]
): InventoryPerformancePoint[] {
  const inventoryDatasets = datasets.filter((d) => d.datasetType === 'inventory_records');
  if (inventoryDatasets.length > 0) {
    const rows = inventoryDatasets.flatMap((d) => d.importedRows);
    return rows.slice(0, 12).map((r) => ({
      label: String(r.product_name ?? r.as_of_date ?? 'SKU'),
      inventoryValue:
        typeof r.total_inventory_value === 'number'
          ? Number(r.total_inventory_value.toFixed(2))
          : 0,
      quantityOnHand: typeof r.quantity_on_hand === 'number' ? r.quantity_on_hand : null,
      reorderLevel: typeof r.reorder_level === 'number' ? r.reorder_level : null,
    }));
  }

  const balanceSheets = datasets
    .filter((d) => d.datasetType === 'balance_sheets')
    .flatMap((d) => d.importedRows)
    .filter((r) => typeof r.inventory_value === 'number')
    .sort((a, b) => String(a.as_of_date ?? '').localeCompare(String(b.as_of_date ?? '')));

  if (balanceSheets.length > 0) {
    return balanceSheets.map((r) => ({
      label: formatMonthLabel(String(r.as_of_date ?? '').slice(0, 7)),
      inventoryValue: Number(Number(r.inventory_value).toFixed(2)),
      quantityOnHand: null,
      reorderLevel: null,
    }));
  }

  // Fallback to monthly ending inventory_value from sales_transactions when column exists
  const byMonth = new Map<string, number>();
  for (const r of records) {
    if (typeof r.inventory_value === 'number' && r.record_date) {
      byMonth.set(r.record_date.slice(0, 7), r.inventory_value);
    }
  }

  return Array.from(byMonth.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([ym, val]) => ({
      label: formatMonthLabel(ym),
      inventoryValue: Number(val.toFixed(2)),
      quantityOnHand: null,
      reorderLevel: null,
    }));
}

export function buildDeterministicInsights(
  metrics: MetricResult[],
  categories: CategoryBreakdownPoint[],
  products: ProductPerformancePoint[],
  currency: CurrencyCode
): BusinessInsight[] {
  const insights: BusinessInsight[] = [];
  const byId = new Map(metrics.map((m) => [m.id, m]));

  const salesGrowth = byId.get('sales_growth_rate');
  if (salesGrowth?.status === 'computed' && salesGrowth.value !== null) {
    insights.push({
      id: 'insight-growth',
      title: salesGrowth.value >= 0 ? 'Positive Revenue Momentum' : 'Revenue Contraction Detected',
      summary:
        salesGrowth.value >= 0
          ? `Sales grew by ${salesGrowth.value.toFixed(1)}% across the selected window.`
          : `Sales declined by ${Math.abs(salesGrowth.value).toFixed(1)}% across the selected window.`,
      tone: salesGrowth.value >= 0 ? 'positive' : 'warning',
      metricId: 'sales_growth_rate',
      evidence: salesGrowth.inputsSummary,
    });
  }

  const grossMargin = byId.get('gross_profit_margin');
  if (grossMargin?.status === 'computed' && grossMargin.value !== null) {
    const healthy = grossMargin.value >= 40;
    insights.push({
      id: 'insight-margin',
      title: healthy ? 'Strong Gross Margin Retention' : 'Compressed Gross Margin',
      summary: `Gross profit margin is ${grossMargin.value.toFixed(1)}%${
        grossMargin.deltaPct !== null
          ? ` (${grossMargin.deltaPct >= 0 ? '+' : ''}${grossMargin.deltaPct.toFixed(1)}% vs prior period)`
          : ''
      }.`,
      tone: healthy ? 'positive' : 'warning',
      metricId: 'gross_profit_margin',
      evidence: grossMargin.inputsSummary,
    });
  }

  if (categories.length > 0) {
    const topCat = categories[0];
    insights.push({
      id: 'insight-top-category',
      title: `Top Category: ${topCat.category}`,
      summary: `${topCat.category} contributes ${topCat.sharePct.toFixed(1)}% of total revenue (${formatCurrency(topCat.revenue, currency)}) at a ${topCat.marginPct.toFixed(1)}% gross margin.`,
      tone: topCat.sharePct > 55 ? 'warning' : 'neutral',
      metricId: 'revenue',
      evidence: `${topCat.orders} orders recorded in ${topCat.category}.`,
    });
  }

  if (products.length > 0) {
    const topProd = products[0];
    insights.push({
      id: 'insight-top-product',
      title: `Leading Product: ${topProd.productName}`,
      summary: `Generated ${formatCurrency(topProd.revenue, currency)} across ${topProd.unitsSold} units (${topProd.marginPct.toFixed(1)}% margin).`,
      tone: 'positive',
      metricId: 'average_order_value',
      evidence: `Category: ${topProd.category}.`,
    });
  }

  return insights;
}
