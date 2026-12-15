import type {
  BusinessRecord,
  DatasetInfo,
  DateRangeFilter,
  FinancialInputs,
  ImportedRecordRow,
} from '@/types/bi';

export function createEmptyFinancialInputs(calculationPeriod = 'No period selected'): FinancialInputs {
  return {
    calculationPeriod,
    revenue: null,
    previousPeriodRevenue: null,
    cogs: null,
    operatingExpenses: null,
    marketingSpend: null,
    depreciation: null,
    amortization: null,
    ebit: null,
    interestExpense: null,
    taxExpense: null,
    netIncome: null,
    investmentGain: null,
    investmentCost: null,
    currentAssets: null,
    currentLiabilities: null,
    cashAndEquivalents: null,
    accountsReceivable: null,
    shortTermInvestments: null,
    accountsPayable: null,
    totalDebt: null,
    openingInventory: null,
    closingInventory: null,
    openingTotalAssets: null,
    closingTotalAssets: null,
    openingTotalEquity: null,
    closingTotalEquity: null,
    closingTotalEquityPoint: null,
    totalOrders: null,
    unitsSold: null,
    fixedCosts: null,
    variableCostPerUnit: null,
    sellingPricePerUnit: null,
    periodDays: null,
    customersAtStart: null,
    customersAtEnd: null,
    newCustomersAcquired: null,
    activeCustomers: null,
    purchaseFrequencyPerYear: null,
    averagePurchaseValue: null,
  };
}

function resolveDateWindow(
  allDates: string[],
  dateRange: DateRangeFilter
): { startStr: string; endStr: string; prevStartStr: string; prevEndStr: string; label: string } | null {
  if (allDates.length === 0) return null;
  const sorted = [...allDates].sort();
  const minDateStr = sorted[0];
  const maxDateStr = sorted[sorted.length - 1];

  let startStr = minDateStr;
  let endStr = maxDateStr;

  if (dateRange.preset === 'custom' && dateRange.startDate && dateRange.endDate) {
    startStr = dateRange.startDate;
    endStr = dateRange.endDate;
  } else if (dateRange.preset !== 'all') {
    const endDt = new Date(`${maxDateStr}T00:00:00Z`);
    const startDt = new Date(endDt.getTime());
    if (dateRange.preset === '30d') startDt.setUTCDate(startDt.getUTCDate() - 29);
    else if (dateRange.preset === '90d') startDt.setUTCDate(startDt.getUTCDate() - 89);
    else if (dateRange.preset === '6m') {
      startDt.setUTCMonth(startDt.getUTCMonth() - 5);
      startDt.setUTCDate(1);
    } else if (dateRange.preset === 'ytd') {
      startDt.setUTCMonth(0, 1);
    }
    startStr = startDt.toISOString().slice(0, 10);
    endStr = maxDateStr;
  }

  const startMs = new Date(`${startStr}T00:00:00Z`).getTime();
  const endMs = new Date(`${endStr}T00:00:00Z`).getTime();
  const windowMs = Math.max(86400000, endMs - startMs + 86400000);
  const prevEndStr = new Date(startMs - 86400000).toISOString().slice(0, 10);
  const prevStartStr = new Date(startMs - windowMs).toISOString().slice(0, 10);

  return {
    startStr,
    endStr,
    prevStartStr,
    prevEndStr,
    label: `${startStr} → ${endStr}`,
  };
}

function numOrNull(val: unknown): number | null {
  return typeof val === 'number' && Number.isFinite(val) ? val : null;
}

function sumOptionalColumn(rows: ImportedRecordRow[], key: string): number | null {
  let sum = 0;
  let found = false;
  for (const r of rows) {
    const v = numOrNull(r[key]);
    if (v !== null) {
      sum += v;
      found = true;
    }
  }
  return found ? sum : null;
}

function computeWindowInputs(
  datasets: DatasetInfo[],
  startStr: string,
  endStr: string,
  previousPeriodRevenue: number | null
): FinancialInputs {
  const inputs = createEmptyFinancialInputs(`${startStr} → ${endStr}`);
  inputs.previousPeriodRevenue = previousPeriodRevenue;

  const startMs = new Date(`${startStr}T00:00:00Z`).getTime();
  const endMs = new Date(`${endStr}T00:00:00Z`).getTime();
  inputs.periodDays = Math.max(1, Math.round((endMs - startMs) / 86400000) + 1);

  const salesRows = datasets
    .filter((d) => d.datasetType === 'sales_transactions')
    .flatMap((d) => d.records)
    .filter((r) => r.record_date >= startStr && r.record_date <= endStr);

  const incomeRows = datasets
    .filter((d) => d.datasetType === 'income_statements')
    .flatMap((d) => d.importedRows)
    .filter((r) => {
      const ps = String(r.period_start ?? '');
      const pe = String(r.period_end ?? '');
      return ps >= startStr && pe <= endStr;
    });

  const balanceRows = datasets
    .filter((d) => d.datasetType === 'balance_sheets')
    .flatMap((d) => d.importedRows)
    .filter((r) => {
      const dt = String(r.as_of_date ?? '');
      return dt >= startStr && dt <= endStr;
    })
    .sort((a, b) => String(a.as_of_date ?? '').localeCompare(String(b.as_of_date ?? '')));

  const inventoryRows = datasets
    .filter((d) => d.datasetType === 'inventory_records')
    .flatMap((d) => d.importedRows)
    .filter((r) => {
      const dt = String(r.as_of_date ?? '');
      return dt >= startStr && dt <= endStr;
    })
    .sort((a, b) => String(a.as_of_date ?? '').localeCompare(String(b.as_of_date ?? '')));

  // 1. Income Statement values take priority if uploaded; otherwise derive strictly from sales_transactions
  if (incomeRows.length > 0) {
    inputs.revenue = sumOptionalColumn(incomeRows, 'revenue');
    inputs.cogs = sumOptionalColumn(incomeRows, 'cogs');
    inputs.operatingExpenses = sumOptionalColumn(incomeRows, 'operating_expenses');
    inputs.marketingSpend = sumOptionalColumn(incomeRows, 'marketing_spend');
    inputs.fixedCosts = sumOptionalColumn(incomeRows, 'fixed_costs');
    inputs.depreciation = sumOptionalColumn(incomeRows, 'depreciation');
    inputs.amortization = sumOptionalColumn(incomeRows, 'amortization');
    inputs.interestExpense = sumOptionalColumn(incomeRows, 'interest_expense');
    inputs.taxExpense = sumOptionalColumn(incomeRows, 'tax_expense');
    inputs.netIncome = sumOptionalColumn(incomeRows, 'net_profit');
    inputs.ebit = sumOptionalColumn(incomeRows, 'ebit');
    if (
      inputs.ebit === null &&
      inputs.revenue !== null &&
      inputs.cogs !== null &&
      inputs.operatingExpenses !== null
    ) {
      inputs.ebit = inputs.revenue - inputs.cogs - inputs.operatingExpenses;
    }
    inputs.investmentGain = sumOptionalColumn(incomeRows, 'investment_gain');
    inputs.investmentCost = sumOptionalColumn(incomeRows, 'investment_cost');
  } else if (salesRows.length > 0) {
    const revRows = salesRows.filter((r) => typeof r.revenue === 'number');
    inputs.revenue = revRows.length > 0 ? revRows.reduce((s, r) => s + (r.revenue ?? 0), 0) : null;

    const cogsRows = salesRows.filter((r) => typeof r.cogs === 'number');
    inputs.cogs = cogsRows.length > 0 ? cogsRows.reduce((s, r) => s + (r.cogs ?? 0), 0) : null;

    const opexRows = salesRows.filter((r) => typeof r.operating_expenses === 'number');
    inputs.operatingExpenses =
      opexRows.length > 0 ? opexRows.reduce((s, r) => s + (r.operating_expenses ?? 0), 0) : null;

    const mktRows = salesRows.filter((r) => typeof r.marketing_spend === 'number');
    inputs.marketingSpend =
      mktRows.length > 0 ? mktRows.reduce((s, r) => s + (r.marketing_spend ?? 0), 0) : null;

    const fixedRows = salesRows.filter((r) => typeof r.fixed_costs === 'number');
    inputs.fixedCosts =
      fixedRows.length > 0 ? fixedRows.reduce((s, r) => s + (r.fixed_costs ?? 0), 0) : null;

    if (inputs.revenue !== null && inputs.cogs !== null && inputs.operatingExpenses !== null) {
      inputs.ebit = inputs.revenue - inputs.cogs - inputs.operatingExpenses;
    }

    // Extract optional balance/cash/inventory fields directly from sales rows when no Balance Sheet dataset is present
    if (balanceRows.length === 0) {
      const sortedSales = [...salesRows].sort((a, b) => a.record_date.localeCompare(b.record_date));
      const cashVals = sortedSales.map((r) => r.cash_balance).filter((v): v is number => typeof v === 'number');
      if (cashVals.length > 0) inputs.cashAndEquivalents = cashVals[cashVals.length - 1];

      const recVals = sortedSales.map((r) => r.receivables).filter((v): v is number => typeof v === 'number');
      if (recVals.length > 0) inputs.accountsReceivable = recVals[recVals.length - 1];

      const invVals = sortedSales.map((r) => r.inventory_value).filter((v): v is number => typeof v === 'number');
      if (invVals.length >= 2) {
        inputs.openingInventory = invVals[0];
        inputs.closingInventory = invVals[invVals.length - 1];
      }
    }
  } else {
    // Support standalone product/customer/cash_flow uploads so every dataset type works across assessments
    const productRows = datasets
      .filter((d) => d.datasetType === 'products')
      .flatMap((d) => d.importedRows);
    const customerRows = datasets
      .filter((d) => d.datasetType === 'customers')
      .flatMap((d) => d.importedRows);
    const cashFlowRows = datasets
      .filter((d) => d.datasetType === 'cash_flow_statements')
      .flatMap((d) => d.importedRows);

    if (productRows.length > 0) {
      let prodRev = 0;
      let hasProdRev = false;
      let prodCogs = 0;
      let hasProdCogs = false;
      let prodUnits = 0;
      let hasProdUnits = false;

      for (const p of productRows) {
        const units = numOrNull(p.units_sold);
        const price = numOrNull(p.unit_price);
        const cost = numOrNull(p.unit_cost);
        const explicitRev = numOrNull(p.total_revenue);
        if (explicitRev !== null) {
          prodRev += explicitRev;
          hasProdRev = true;
        } else if (units !== null && price !== null) {
          prodRev += units * price;
          hasProdRev = true;
        }
        if (units !== null && cost !== null) {
          prodCogs += units * cost;
          hasProdCogs = true;
        }
        if (units !== null) {
          prodUnits += units;
          hasProdUnits = true;
        }
      }
      if (hasProdRev) inputs.revenue = prodRev;
      if (hasProdCogs) inputs.cogs = prodCogs;
      if (hasProdUnits && prodUnits > 0) {
        inputs.unitsSold = prodUnits;
        if (inputs.revenue !== null) inputs.sellingPricePerUnit = inputs.revenue / prodUnits;
        if (inputs.cogs !== null) inputs.variableCostPerUnit = inputs.cogs / prodUnits;
      }
    } else if (customerRows.length > 0) {
      const custSpend = sumOptionalColumn(customerRows, 'total_spend');
      const custOrders = sumOptionalColumn(customerRows, 'total_orders');
      if (custSpend !== null) inputs.revenue = custSpend;
      if (custOrders !== null) inputs.totalOrders = custOrders;
      inputs.activeCustomers = customerRows.length;
    }

    if (cashFlowRows.length > 0 && balanceRows.length === 0) {
      const lastCf = cashFlowRows[cashFlowRows.length - 1];
      inputs.cashAndEquivalents = numOrNull(lastCf.ending_cash_balance);
    }
  }

  // 2. Balance Sheet values (Opening = earliest in period, Closing = latest in period)
  if (balanceRows.length > 0) {
    const firstBs = balanceRows[0];
    const lastBs = balanceRows[balanceRows.length - 1];

    inputs.cashAndEquivalents = numOrNull(lastBs.cash_balance);
    inputs.accountsReceivable = numOrNull(lastBs.accounts_receivable);
    inputs.shortTermInvestments = numOrNull(lastBs.short_term_investments);
    inputs.accountsPayable = numOrNull(lastBs.accounts_payable);
    inputs.currentLiabilities = numOrNull(lastBs.current_liabilities) ?? numOrNull(lastBs.accounts_payable);
    inputs.totalDebt = numOrNull(lastBs.total_liabilities);
    inputs.closingTotalEquityPoint = numOrNull(lastBs.total_equity);

    // Current assets: explicit column if present, or cash + AR + inventory (+ short-term investments if present)
    const explicitCurrentAssets = numOrNull(lastBs.current_assets);
    if (explicitCurrentAssets !== null) {
      inputs.currentAssets = explicitCurrentAssets;
    } else if (
      inputs.cashAndEquivalents !== null &&
      inputs.accountsReceivable !== null &&
      numOrNull(lastBs.inventory_value) !== null
    ) {
      inputs.currentAssets =
        inputs.cashAndEquivalents +
        inputs.accountsReceivable +
        Number(lastBs.inventory_value) +
        (inputs.shortTermInvestments ?? 0);
    }

    // Averages require >= 2 distinct snapshot dates (opening & closing)
    if (balanceRows.length >= 2) {
      inputs.openingTotalAssets = numOrNull(firstBs.total_assets);
      inputs.closingTotalAssets = numOrNull(lastBs.total_assets);
      inputs.openingTotalEquity = numOrNull(firstBs.total_equity);
      inputs.closingTotalEquity = numOrNull(lastBs.total_equity);
      inputs.openingInventory = numOrNull(firstBs.inventory_value);
      inputs.closingInventory = numOrNull(lastBs.inventory_value);
    }
  }

  // Dedicated inventory_records dataset can supply opening/closing inventory totals if >= 2 dates exist
  if ((inputs.openingInventory === null || inputs.closingInventory === null) && inventoryRows.length > 0) {
    const byDate = new Map<string, number>();
    for (const r of inventoryRows) {
      const dt = String(r.as_of_date ?? '');
      const val = numOrNull(r.total_inventory_value);
      if (dt && val !== null) {
        byDate.set(dt, (byDate.get(dt) ?? 0) + val);
      }
    }
    const dates = Array.from(byDate.keys()).sort();
    if (dates.length >= 2) {
      inputs.openingInventory = byDate.get(dates[0]) ?? null;
      inputs.closingInventory = byDate.get(dates[dates.length - 1]) ?? null;
    }
  }

  // 3. Operational, Orders, Break-Even & Customer metrics from sales_transactions
  if (salesRows.length > 0) {
    const orderSet = new Set<string>();
    const customerSet = new Set<string>();
    let unitsSum = 0;
    let hasUnits = false;

    for (const r of salesRows) {
      if (r.order_id) orderSet.add(r.order_id);
      if (r.customer_id) customerSet.add(r.customer_id);
      if (typeof r.quantity === 'number') {
        unitsSum += r.quantity;
        hasUnits = true;
      }
    }

    inputs.totalOrders = orderSet.size > 0 ? orderSet.size : salesRows.length;
    if (hasUnits && unitsSum > 0) {
      inputs.unitsSold = unitsSum;
      if (inputs.revenue !== null) {
        inputs.sellingPricePerUnit = inputs.revenue / unitsSum;
      }
      if (inputs.cogs !== null) {
        inputs.variableCostPerUnit = inputs.cogs / unitsSum;
      }
    }

    if (customerSet.size > 0) {
      inputs.activeCustomers = customerSet.size;
      if (inputs.revenue !== null && inputs.totalOrders !== null && inputs.totalOrders > 0) {
        inputs.averagePurchaseValue = inputs.revenue / inputs.totalOrders;
        const yearsInPeriod = Math.max(1 / 12, (inputs.periodDays ?? 365) / 365);
        inputs.purchaseFrequencyPerYear = inputs.totalOrders / customerSet.size / yearsInPeriod;
      }
    }

    // Cohort retention when period spans >= 2 months with customer_ids
    const months = Array.from(new Set(salesRows.map((r) => r.record_date.slice(0, 7)))).sort();
    if (months.length >= 2 && customerSet.size > 0) {
      const firstMonth = months[0];
      const startCusts = new Set<string>();
      const laterCusts = new Set<string>();
      for (const r of salesRows) {
        if (!r.customer_id) continue;
        const ym = r.record_date.slice(0, 7);
        if (ym === firstMonth) startCusts.add(r.customer_id);
        else laterCusts.add(r.customer_id);
      }
      if (startCusts.size > 0) {
        let newCusts = 0;
        for (const c of laterCusts) {
          if (!startCusts.has(c)) newCusts += 1;
        }
        inputs.customersAtStart = startCusts.size;
        inputs.customersAtEnd = customerSet.size;
        inputs.newCustomersAcquired = newCusts;
      }
    }
  }

  return inputs;
}

export function extractFinancialInputsFromDatasets(
  datasets: DatasetInfo[],
  dateRange: DateRangeFilter
): { current: FinancialInputs; previous: FinancialInputs | null } {
  const allDates: string[] = [];
  for (const ds of datasets) {
    if (ds.datasetType === 'sales_transactions') {
      for (const r of ds.records) {
        if (r.record_date) allDates.push(r.record_date);
      }
    } else if (ds.datasetType === 'income_statements' || ds.datasetType === 'cash_flow_statements') {
      for (const r of ds.importedRows) {
        if (typeof r.period_start === 'string') allDates.push(r.period_start);
        if (typeof r.period_end === 'string') allDates.push(r.period_end);
      }
    } else if (ds.datasetType === 'balance_sheets' || ds.datasetType === 'inventory_records') {
      for (const r of ds.importedRows) {
        if (typeof r.as_of_date === 'string') allDates.push(r.as_of_date);
      }
    } else if (ds.datasetType === 'customers') {
      for (const r of ds.importedRows) {
        if (typeof r.first_order_date === 'string') allDates.push(r.first_order_date);
        if (typeof r.last_order_date === 'string') allDates.push(r.last_order_date);
      }
    }
  }

  // Fallback window when product/customer dataset has no explicit date column
  if (allDates.length === 0 && datasets.some((d) => d.importedRows.length > 0)) {
    const todayIso = new Date().toISOString().slice(0, 10);
    return {
      current: computeWindowInputs(datasets, '1900-01-01', todayIso, null),
      previous: null,
    };
  }

  const windowInfo = resolveDateWindow(allDates, dateRange);
  if (!windowInfo) {
    return { current: createEmptyFinancialInputs(), previous: null };
  }

  let prevStart = windowInfo.prevStartStr;
  let prevEnd = windowInfo.prevEndStr;

  // For 'all' preset, split observed span in half so Sales Growth Rate compares 2nd half vs 1st half
  if (dateRange.preset === 'all') {
    const startMs = new Date(`${windowInfo.startStr}T00:00:00Z`).getTime();
    const endMs = new Date(`${windowInfo.endStr}T00:00:00Z`).getTime();
    const midMs = startMs + Math.floor((endMs - startMs) / 2);
    prevStart = windowInfo.startStr;
    prevEnd = new Date(midMs).toISOString().slice(0, 10);
    const secondStart = new Date(midMs + 86400000).toISOString().slice(0, 10);

    const firstHalfInputs = computeWindowInputs(datasets, prevStart, prevEnd, null);
    const secondHalfInputs = computeWindowInputs(
      datasets,
      secondStart,
      windowInfo.endStr,
      firstHalfInputs.revenue
    );
    const fullInputs = computeWindowInputs(
      datasets,
      windowInfo.startStr,
      windowInfo.endStr,
      firstHalfInputs.revenue
    );
    // Preserve half-over-half sales growth on full-period view while keeping full totals
    if (firstHalfInputs.revenue !== null && secondHalfInputs.revenue !== null) {
      fullInputs.previousPeriodRevenue = firstHalfInputs.revenue;
      // Attach secondHalf revenue separately? Keep Sales Growth grounded cleanly:
      // Comparing full period vs previous window isn't applicable in 'all', so use 1st half vs 2nd half ratio:
      if (firstHalfInputs.revenue > 0) {
        fullInputs.previousPeriodRevenue =
          fullInputs.revenue! / (1 + (secondHalfInputs.revenue - firstHalfInputs.revenue) / firstHalfInputs.revenue);
      }
    }
    return { current: fullInputs, previous: firstHalfInputs };
  }

  const previous = computeWindowInputs(datasets, prevStart, prevEnd, null);
  const current = computeWindowInputs(
    datasets,
    windowInfo.startStr,
    windowInfo.endStr,
    previous.revenue
  );
  return { current, previous };
}

export function filterSalesRecordsByDateRange(
  records: BusinessRecord[],
  dateRange: DateRangeFilter
): { current: BusinessRecord[]; previous: BusinessRecord[] } {
  if (records.length === 0) return { current: [], previous: [] };
  const dates = records.map((r) => r.record_date).filter(Boolean);
  const windowInfo = resolveDateWindow(dates, dateRange);
  if (!windowInfo) return { current: [], previous: [] };

  const current = records.filter(
    (r) => r.record_date >= windowInfo.startStr && r.record_date <= windowInfo.endStr
  );
  const previous = records.filter(
    (r) => r.record_date >= windowInfo.prevStartStr && r.record_date <= windowInfo.prevEndStr
  );
  return { current, previous };
}
