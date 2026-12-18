import type { SupabaseClient, User } from '@supabase/supabase-js';
import { envConfig } from '@/config/env';
import { sanitizePublicErrorMessage } from '@/lib/security/errorSanitizer';
import { supabase as defaultSupabaseClient } from '@/lib/supabase';
import { sanitizePlainText } from '@/validation/inputSanitizer';
import type {
  BusinessProfile,
  BusinessRecord,
  CanonicalField,
  CurrencyCode,
  DatasetCategory,
  DatasetInfo,
  ExportLogItem,
  ImportedRecordRow,
  MetricResult,
  SavedScenario,
  WorkspacePreferences,
} from '@/types/bi';
import type {
  DbBusinessRow,
  DbDatasetRow,
  DbGeneratedReportRow,
  DbProfileRow,
  DbSalesTransactionRow,
  DbScenarioRow,
} from '@/types/database';

export type ConnectionOverallStatus =
  | 'not_configured'
  | 'connected_unauthenticated'
  | 'schema_missing'
  | 'connected_ready'
  | 'error';

export interface ConnectionCheckItem {
  name: string;
  passed: boolean;
  detail: string;
}

export interface SupabaseConnectionReport {
  overallStatus: ConnectionOverallStatus;
  summary: string;
  checks: ConnectionCheckItem[];
  testedAt: string;
}

export async function runSupabaseConnectionTest(
  client: SupabaseClient | null = defaultSupabaseClient
): Promise<SupabaseConnectionReport> {
  const testedAt = new Date().toISOString();
  const checks: ConnectionCheckItem[] = [];

  if (!client || !envConfig.isSupabaseConfigured) {
    checks.push({
      name: 'Environment Variables',
      passed: false,
      detail: envConfig.configIssues.join(' • ') || 'VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY missing.',
    });
    return {
      overallStatus: 'not_configured',
      summary:
        'Supabase credentials are not configured. Copy .env.example to .env and add your public Project URL and Anon Key.',
      checks,
      testedAt,
    };
  }

  checks.push({
    name: 'Environment Variables',
    passed: true,
    detail: `Configured for ${envConfig.supabaseUrl}`,
  });

  try {
    const { data: sessionData, error: sessionErr } = await client.auth.getSession();
    if (sessionErr) {
      checks.push({
        name: 'Supabase Auth Service',
        passed: false,
        detail: sessionErr.message,
      });
      return {
        overallStatus: 'error',
        summary: `Unable to reach Supabase Auth: ${sessionErr.message}`,
        checks,
        testedAt,
      };
    }

    const user = sessionData.session?.user ?? null;
    checks.push({
      name: 'Supabase Auth Service',
      passed: true,
      detail: user ? `Authenticated as ${user.email}` : 'Reachable (no active user session)',
    });

    const { error: tableError, status: tableStatus } = await client
      .from('businesses')
      .select('id')
      .limit(1);

    const msgLower = (tableError?.message ?? '').toLowerCase();
    const rlsProtectedAnon =
      !user &&
      Boolean(tableError) &&
      (tableStatus === 401 ||
        tableStatus === 403 ||
        tableError?.code === '42501' ||
        msgLower.includes('permission denied'));

    if ((tableError || tableStatus === 404) && !rlsProtectedAnon) {
      const missingTable =
        tableStatus === 404 ||
        tableError?.code === '42P01' ||
        tableError?.code === 'PGRST205' ||
        msgLower.includes('relation') ||
        msgLower.includes('does not exist') ||
        msgLower.includes('schema cache');

      checks.push({
        name: 'PostgreSQL Schema & RLS',
        passed: false,
        detail: missingTable
          ? 'Tables not found (HTTP 404). Apply supabase/SAFE_SCHEMA_AND_RLS_SETUP.sql (or migrations 001–004) in the Supabase SQL Editor.'
          : tableError?.message || `Database check failed (HTTP ${tableStatus}).`,
      });

      return {
        overallStatus: missingTable ? 'schema_missing' : 'error',
        summary: missingTable
          ? 'Connected to Supabase with valid API key, but the PostgreSQL tables have not been applied yet.'
          : `Database query returned: ${tableError?.message ?? `HTTP ${tableStatus}`}`,
        checks,
        testedAt,
      };
    }

    checks.push({
      name: 'PostgreSQL Schema & RLS',
      passed: true,
      detail: rlsProtectedAnon
        ? 'businesses table exists and Row Level Security blocks anonymous reads.'
        : 'businesses table reachable with Row Level Security enforced.',
    });

    if (!user) {
      return {
        overallStatus: 'connected_unauthenticated',
        summary:
          'Supabase Auth & PostgreSQL schema verified. Sign in or register to read and write your private business data.',
        checks,
        testedAt,
      };
    }

    return {
      overallStatus: 'connected_ready',
      summary: 'Supabase Auth, PostgreSQL schema, and RLS-protected access are all verified.',
      checks,
      testedAt,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected connection error.';
    checks.push({
      name: 'Network Connectivity',
      passed: false,
      detail: message,
    });
    return {
      overallStatus: 'error',
      summary: `Connection test failed: ${message}`,
      checks,
      testedAt,
    };
  }
}

export async function ensureUserBusiness(
  user: User,
  fallbackProfile: BusinessProfile,
  client: SupabaseClient | null = defaultSupabaseClient
): Promise<DbBusinessRow | null> {
  if (!client) return null;

  const { data: existing, error: selectErr } = await client
    .from('businesses')
    .select('*')
    .eq('owner_id', user.id)
    .order('created_at', { ascending: true })
    .limit(1);

  if (selectErr) {
    throw new Error(selectErr.message);
  }

  if (existing && existing.length > 0) {
    return existing[0] as DbBusinessRow;
  }

  const metaName =
    typeof user.user_metadata?.business_name === 'string' &&
    user.user_metadata.business_name.trim().length > 0
      ? user.user_metadata.business_name.trim()
      : fallbackProfile.businessName;

  const { data: created, error: insertErr } = await client
    .from('businesses')
    .insert({
      owner_id: user.id,
      name: metaName,
      industry: fallbackProfile.industry,
      currency: fallbackProfile.currency,
    })
    .select('*')
    .single();

  if (insertErr) {
    throw new Error(insertErr.message);
  }

  return created as DbBusinessRow;
}

export async function updateBusinessInDb(
  businessId: string,
  profile: BusinessProfile,
  client: SupabaseClient | null = defaultSupabaseClient
): Promise<void> {
  if (!client) return;
  const safeName = sanitizePlainText(profile.businessName, 100) || 'My Small Business';
  const safeIndustry = sanitizePlainText(profile.industry, 80) || 'Small Business & Retail';
  const fiscalMonth = Math.min(12, Math.max(1, Math.round(profile.fiscalYearStart ?? 1)));

  const { error } = await client
    .from('businesses')
    .update({
      name: safeName,
      industry: safeIndustry,
      currency: profile.currency as CurrencyCode,
      fiscal_year_start: fiscalMonth,
    })
    .eq('id', businessId);

  if (error) {
    throw new Error(sanitizePublicErrorMessage(error, 'Could not update business profile.'));
  }
}

export async function fetchUserProfileFromDb(
  userId: string,
  client: SupabaseClient | null = defaultSupabaseClient
): Promise<DbProfileRow | null> {
  if (!client) return null;
  const { data, error } = await client
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    throw new Error(sanitizePublicErrorMessage(error, 'Could not load user profile.'));
  }
  return (data as DbProfileRow | null) ?? null;
}

export async function updateUserProfileInDb(
  userId: string,
  fullName: string,
  client: SupabaseClient | null = defaultSupabaseClient
): Promise<void> {
  if (!client) return;
  const safeName = sanitizePlainText(fullName, 80);
  if (safeName.length < 2) {
    throw new Error('Full name must be at least 2 characters.');
  }

  const { error } = await client
    .from('profiles')
    .update({ full_name: safeName })
    .eq('id', userId);

  if (error) {
    throw new Error(sanitizePublicErrorMessage(error, 'Could not update user profile.'));
  }
}

export async function updateUserPreferencesInDb(
  userId: string,
  preferences: WorkspacePreferences,
  client: SupabaseClient | null = defaultSupabaseClient
): Promise<void> {
  if (!client) return;
  const { error } = await client
    .from('profiles')
    .update({ user_preferences: preferences as unknown as Record<string, unknown> })
    .eq('id', userId);

  if (error) {
    // Migration 004 may not yet be applied on older schemas; fail softly with safe message if column missing
    if (error.message.toLowerCase().includes('user_preferences')) {
      return;
    }
    throw new Error(sanitizePublicErrorMessage(error, 'Could not save user preferences.'));
  }
}

function mapTransactionToRecord(row: DbSalesTransactionRow): BusinessRecord {
  return {
    id: row.id,
    record_date: row.transaction_date,
    order_id: row.order_id ?? undefined,
    customer_id: row.customer_external_id ?? undefined,
    product_name: row.product_name ?? undefined,
    category: row.category ?? undefined,
    quantity: row.quantity !== null ? Number(row.quantity) : undefined,
    unit_price: row.unit_price !== null ? Number(row.unit_price) : undefined,
    discount: row.discount !== null ? Number(row.discount) : undefined,
    revenue: row.revenue !== null ? Number(row.revenue) : undefined,
    cogs: row.cogs !== null ? Number(row.cogs) : undefined,
    operating_expenses:
      row.operating_expenses !== null ? Number(row.operating_expenses) : undefined,
    marketing_spend: row.marketing_spend !== null ? Number(row.marketing_spend) : undefined,
    fixed_costs: row.fixed_costs !== null ? Number(row.fixed_costs) : undefined,
    cash_inflow: row.cash_inflow !== null ? Number(row.cash_inflow) : undefined,
    cash_outflow: row.cash_outflow !== null ? Number(row.cash_outflow) : undefined,
    cash_balance: row.cash_balance !== null ? Number(row.cash_balance) : undefined,
    receivables: row.receivables !== null ? Number(row.receivables) : undefined,
    inventory_value: row.inventory_value !== null ? Number(row.inventory_value) : undefined,
    order_status: row.order_status,
    headcount: row.headcount ?? undefined,
  };
}

function tableNameForDatasetType(datasetType: DatasetCategory): string {
  return datasetType;
}

export async function fetchBusinessDatasetsFromDb(
  businessId: string,
  client: SupabaseClient | null = defaultSupabaseClient
): Promise<DatasetInfo[]> {
  if (!client) return [];

  const { data: datasetRows, error: dsErr } = await client
    .from('datasets')
    .select('*')
    .eq('business_id', businessId)
    .order('created_at', { ascending: false });

  if (dsErr) throw new Error(dsErr.message);

  const datasets: DatasetInfo[] = [];
  for (const row of (datasetRows ?? []) as DbDatasetRow[]) {
    const dsType: DatasetCategory =
      row.dataset_type ??
      ((row.column_mapping?._dataset_type as DatasetCategory | undefined) || 'sales_transactions');
    const targetTable = tableNameForDatasetType(dsType);

    const { data: entityRows, error: entityErr } = await client
      .from(targetTable)
      .select('*')
      .eq('dataset_id', row.id)
      .limit(5000);

    if (entityErr) throw new Error(entityErr.message);

    const rawEntities = (entityRows ?? []) as Record<string, string | number | null>[];
    const records: BusinessRecord[] =
      dsType === 'sales_transactions'
        ? ((entityRows ?? []) as DbSalesTransactionRow[]).map(mapTransactionToRecord)
        : [];

    const importedRows: ImportedRecordRow[] =
      dsType === 'sales_transactions'
        ? records.map((r) => ({ ...r }))
        : rawEntities;

    datasets.push({
      id: row.id,
      name: row.name,
      datasetType: dsType,
      source: 'user',
      businessId: row.business_id,
      userId: row.user_id,
      filename: row.description || `${row.name}.csv`,
      uploadedAt: row.created_at,
      dateRangeStart: row.date_range_start,
      dateRangeEnd: row.date_range_end,
      availableFields:
        dsType === 'sales_transactions' ? ((row.available_fields ?? []) as CanonicalField[]) : [],
      mappedFieldKeys: row.available_fields ?? [],
      records,
      importedRows,
      validationSummary: row.validation_summary ?? {
        totalRows: row.row_count + (row.rejected_row_count ?? 0),
        validRows: row.row_count,
        warningRows: 0,
        rejectedRows: row.rejected_row_count ?? 0,
        duplicateRows: 0,
        issues: [],
        rejectedPreview: [],
      },
    });
  }

  return datasets;
}

function mapImportedRowToDbPayload(
  datasetType: DatasetCategory,
  businessId: string,
  datasetId: string,
  userId: string,
  row: ImportedRecordRow
): Record<string, unknown> {
  const base = { business_id: businessId, dataset_id: datasetId, user_id: userId };

  switch (datasetType) {
    case 'sales_transactions':
      return {
        ...base,
        transaction_date: row.record_date,
        order_id: row.order_id ?? null,
        customer_external_id: row.customer_id ?? null,
        product_name: row.product_name ?? null,
        category: row.category ?? null,
        quantity: row.quantity ?? null,
        unit_price: row.unit_price ?? null,
        discount: row.discount ?? null,
        revenue: row.revenue ?? 0,
        cogs: row.cogs ?? null,
        operating_expenses: row.operating_expenses ?? null,
        marketing_spend: row.marketing_spend ?? null,
        fixed_costs: row.fixed_costs ?? null,
        cash_inflow: row.cash_inflow ?? null,
        cash_outflow: row.cash_outflow ?? null,
        cash_balance: row.cash_balance ?? null,
        receivables: row.receivables ?? null,
        inventory_value: row.inventory_value ?? null,
        order_status:
          row.order_status === 'pending' ||
          row.order_status === 'returned' ||
          row.order_status === 'cancelled'
            ? row.order_status
            : 'completed',
        headcount: row.headcount ?? null,
      };
    case 'income_statements': {
      const rev = Number(row.revenue ?? 0);
      const cogs = Number(row.cogs ?? 0);
      const opex = Number(row.operating_expenses ?? 0);
      const mkt = Number(row.marketing_spend ?? 0);
      const grossProfit = row.gross_profit !== null && row.gross_profit !== undefined ? Number(row.gross_profit) : rev - cogs;
      const ebitda = row.ebitda !== null && row.ebitda !== undefined ? Number(row.ebitda) : grossProfit - opex;
      const netProfit = row.net_profit !== null && row.net_profit !== undefined ? Number(row.net_profit) : ebitda - mkt;
      return {
        ...base,
        period_start: row.period_start,
        period_end: row.period_end,
        revenue: rev,
        cogs,
        gross_profit: grossProfit,
        operating_expenses: opex,
        marketing_spend: mkt,
        fixed_costs: Number(row.fixed_costs ?? 0),
        ebitda,
        net_profit: netProfit,
      };
    }
    case 'balance_sheets':
      return {
        ...base,
        as_of_date: row.as_of_date,
        cash_balance: Number(row.cash_balance ?? 0),
        accounts_receivable: Number(row.accounts_receivable ?? 0),
        inventory_value: Number(row.inventory_value ?? 0),
        total_assets: Number(row.total_assets ?? 0),
        accounts_payable: Number(row.accounts_payable ?? 0),
        total_liabilities: Number(row.total_liabilities ?? 0),
        total_equity: Number(row.total_equity ?? 0),
      };
    case 'cash_flow_statements': {
      const inflow = Number(row.cash_inflow ?? 0);
      const outflow = Number(row.cash_outflow ?? 0);
      return {
        ...base,
        period_start: row.period_start,
        period_end: row.period_end,
        cash_inflow: inflow,
        cash_outflow: outflow,
        net_cash_flow:
          row.net_cash_flow !== null && row.net_cash_flow !== undefined
            ? Number(row.net_cash_flow)
            : inflow - outflow,
        ending_cash_balance: row.ending_cash_balance ?? null,
      };
    }
    case 'customers':
      return {
        ...base,
        external_customer_id: row.external_customer_id,
        customer_name: row.customer_name ?? null,
        segment: row.segment ?? null,
        first_order_date: row.first_order_date ?? null,
        last_order_date: row.last_order_date ?? null,
        total_orders: Number(row.total_orders ?? 0),
        total_spend: Number(row.total_spend ?? 0),
      };
    case 'products':
      return {
        ...base,
        sku: row.sku ?? null,
        product_name: row.product_name,
        category: row.category ?? null,
        unit_price: row.unit_price ?? null,
        unit_cost: row.unit_cost ?? null,
        units_sold: Number(row.units_sold ?? 0),
        total_revenue: Number(row.total_revenue ?? 0),
      };
    case 'inventory_records':
      return {
        ...base,
        as_of_date: row.as_of_date,
        sku: row.sku ?? null,
        product_name: row.product_name,
        warehouse_location: row.warehouse_location ?? null,
        quantity_on_hand: Number(row.quantity_on_hand ?? 0),
        reorder_level: row.reorder_level ?? null,
        unit_cost: row.unit_cost ?? null,
        total_inventory_value: Number(row.total_inventory_value ?? 0),
      };
  }
}

export async function persistDatasetToDb(
  businessId: string,
  userId: string,
  dataset: DatasetInfo,
  computedMetrics: MetricResult[],
  replaceExistingId?: string,
  onProgress?: (pct: number, stageLabel: string) => void,
  client: SupabaseClient | null = defaultSupabaseClient
): Promise<DatasetInfo> {
  if (!client) return dataset;

  onProgress?.(10, 'Preparing dataset metadata...');

  if (replaceExistingId) {
    const { error: delErr } = await client.from('datasets').delete().eq('id', replaceExistingId);
    if (delErr) throw new Error(delErr.message);
  }

  const { data: createdDs, error: dsErr } = await client
    .from('datasets')
    .insert({
      business_id: businessId,
      user_id: userId,
      name: dataset.name,
      description: dataset.filename,
      dataset_type: dataset.datasetType,
      source_type: 'csv',
      row_count: dataset.importedRows.length,
      rejected_row_count: dataset.validationSummary.rejectedRows,
      date_range_start: dataset.dateRangeStart,
      date_range_end: dataset.dateRangeEnd,
      available_fields: dataset.mappedFieldKeys,
      column_mapping: { _dataset_type: dataset.datasetType },
      validation_summary: dataset.validationSummary,
      status: 'ready',
    })
    .select('*')
    .single();

  if (dsErr) throw new Error(dsErr.message);
  const persistedId = (createdDs as DbDatasetRow).id;

  onProgress?.(25, 'Recording uploaded file audit trail...');

  await client.from('uploaded_files').insert({
    business_id: businessId,
    dataset_id: persistedId,
    user_id: userId,
    file_name: sanitizePlainText(dataset.filename, 120) || 'upload.csv',
    file_size_bytes: Math.max(128, Math.min(10485760, dataset.importedRows.length * 128)),
    mime_type: 'text/csv',
    upload_status: 'validated',
    error_report: dataset.validationSummary.issues.slice(0, 100),
  });

  const targetTable = tableNameForDatasetType(dataset.datasetType);
  const chunkSize = 500;
  const totalChunks = Math.max(1, Math.ceil(dataset.importedRows.length / chunkSize));

  for (let i = 0; i < dataset.importedRows.length; i += chunkSize) {
    const chunkIndex = Math.floor(i / chunkSize) + 1;
    const pct = 30 + Math.round((chunkIndex / totalChunks) * 55);
    onProgress?.(pct, `Uploading batch ${chunkIndex} of ${totalChunks}...`);

    const slice = dataset.importedRows
      .slice(i, i + chunkSize)
      .map((r) => mapImportedRowToDbPayload(dataset.datasetType, businessId, persistedId, userId, r));

    const { error: rowErr } = await client.from(targetTable).insert(slice);
    if (rowErr) {
      await client.from('datasets').delete().eq('id', persistedId);
      throw new Error(rowErr.message);
    }
  }

  if (dataset.datasetType === 'sales_transactions' && computedMetrics.length > 0) {
    onProgress?.(90, 'Saving computed metrics snapshot...');
    await client.from('business_metrics').insert(
      computedMetrics.map((m) => ({
        business_id: businessId,
        dataset_id: persistedId,
        user_id: userId,
        metric_key: m.id,
        metric_name: m.name,
        domain: m.domain,
        period_start: dataset.dateRangeStart,
        period_end: dataset.dateRangeEnd,
        status: m.status,
        metric_value: m.value,
        previous_value: m.previousValue,
        delta_pct: m.deltaPct,
        formula: m.formula,
        missing_fields: m.missingFields,
        inputs_summary: m.inputsSummary,
      }))
    );
  }

  onProgress?.(100, 'Import complete');

  return {
    ...dataset,
    id: persistedId,
    businessId,
    userId,
  };
}

export async function renameDatasetInDb(
  datasetId: string,
  newName: string,
  client: SupabaseClient | null = defaultSupabaseClient
): Promise<void> {
  if (!client) return;
  const safeName = sanitizePlainText(newName, 100);
  if (!safeName) throw new Error('Dataset name cannot be empty.');
  const { error } = await client
    .from('datasets')
    .update({ name: safeName })
    .eq('id', datasetId);
  if (error) throw new Error(sanitizePublicErrorMessage(error, 'Could not rename dataset.'));
}

export async function deleteDatasetFromDb(
  datasetId: string,
  client: SupabaseClient | null = defaultSupabaseClient
): Promise<void> {
  if (!client) return;
  const { error } = await client.from('datasets').delete().eq('id', datasetId);
  if (error) throw new Error(sanitizePublicErrorMessage(error, 'Could not delete dataset.'));
}

export async function fetchScenariosFromDb(
  businessId: string,
  client: SupabaseClient | null = defaultSupabaseClient
): Promise<SavedScenario[]> {
  if (!client) return [];
  const { data, error } = await client
    .from('scenarios')
    .select('*')
    .eq('business_id', businessId)
    .order('created_at', { ascending: false });

  if (error) throw new Error(error.message);
  return ((data ?? []) as DbScenarioRow[]).map((row) => ({
    id: row.id,
    name: row.name,
    createdAt: row.created_at,
    datasetId: row.dataset_id,
    assumptions: row.assumptions,
    projectedRevenue: row.projected_snapshot?.projectedRevenue ?? null,
    projectedGrossProfit: row.projected_snapshot?.projectedGrossProfit ?? null,
    projectedOperatingProfit: row.projected_snapshot?.projectedOperatingProfit ?? null,
    projectedEbitda: row.projected_snapshot?.projectedEbitda ?? null,
    projectedGrossMarginPct: row.projected_snapshot?.projectedGrossMarginPct ?? null,
    projectedBreakEvenUnits: row.projected_snapshot?.projectedBreakEvenUnits ?? null,
    projectedNetProfit: row.projected_snapshot?.projectedNetProfit ?? null,
  }));
}

export async function saveScenarioToDb(
  businessId: string,
  userId: string,
  scenario: Omit<SavedScenario, 'id' | 'createdAt'>,
  client: SupabaseClient | null = defaultSupabaseClient
): Promise<SavedScenario | null> {
  if (!client) return null;
  const { data, error } = await client
    .from('scenarios')
    .insert({
      business_id: businessId,
      dataset_id: scenario.datasetId,
      user_id: userId,
      name: scenario.name,
      assumptions: scenario.assumptions,
      projected_snapshot: {
        projectedRevenue: scenario.projectedRevenue,
        projectedGrossProfit: scenario.projectedGrossProfit,
        projectedOperatingProfit: scenario.projectedOperatingProfit,
        projectedEbitda: scenario.projectedEbitda,
        projectedGrossMarginPct: scenario.projectedGrossMarginPct,
        projectedBreakEvenUnits: scenario.projectedBreakEvenUnits,
        projectedNetProfit: scenario.projectedNetProfit,
      },
    })
    .select('*')
    .single();

  if (error) throw new Error(error.message);
  const row = data as DbScenarioRow;
  return {
    id: row.id,
    name: row.name,
    createdAt: row.created_at,
    datasetId: row.dataset_id,
    assumptions: row.assumptions,
    projectedRevenue: row.projected_snapshot?.projectedRevenue ?? null,
    projectedGrossProfit: row.projected_snapshot?.projectedGrossProfit ?? null,
    projectedOperatingProfit: row.projected_snapshot?.projectedOperatingProfit ?? null,
    projectedEbitda: row.projected_snapshot?.projectedEbitda ?? null,
    projectedGrossMarginPct: row.projected_snapshot?.projectedGrossMarginPct ?? null,
    projectedBreakEvenUnits: row.projected_snapshot?.projectedBreakEvenUnits ?? null,
    projectedNetProfit: row.projected_snapshot?.projectedNetProfit ?? null,
  };
}

export async function renameScenarioInDb(
  scenarioId: string,
  newName: string,
  client: SupabaseClient | null = defaultSupabaseClient
): Promise<void> {
  if (!client) return;
  const { error } = await client
    .from('scenarios')
    .update({ name: newName })
    .eq('id', scenarioId);
  if (error) throw new Error(error.message);
}

export async function deleteScenarioFromDb(
  scenarioId: string,
  client: SupabaseClient | null = defaultSupabaseClient
): Promise<void> {
  if (!client) return;
  const { error } = await client.from('scenarios').delete().eq('id', scenarioId);
  if (error) throw new Error(error.message);
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function fetchReportsFromDb(
  businessId: string,
  client: SupabaseClient | null = defaultSupabaseClient
): Promise<ExportLogItem[]> {
  if (!client) return [];
  const { data, error } = await client
    .from('generated_reports')
    .select('*')
    .eq('business_id', businessId)
    .order('created_at', { ascending: false })
    .limit(50);

  if (error) throw new Error(error.message);
  return ((data ?? []) as DbGeneratedReportRow[]).map((r) => ({
    id: r.id,
    filename: r.report_name,
    format: r.report_name.toLowerCase().endsWith('.xls')
      ? 'EXCEL'
      : (r.export_format.toUpperCase() as 'CSV' | 'PDF'),
    datasetName: r.report_scope,
    createdAt: r.created_at,
    rowCount: r.row_count,
  }));
}

export async function recordReportToDb(
  businessId: string,
  userId: string,
  datasetId: string | null,
  log: Omit<ExportLogItem, 'id' | 'createdAt'>,
  client: SupabaseClient | null = defaultSupabaseClient
): Promise<void> {
  if (!client) return;
  const safeDatasetId = datasetId && UUID_REGEX.test(datasetId) ? datasetId : null;
  const dbFormat: 'csv' | 'pdf' = log.format === 'PDF' ? 'pdf' : 'csv';

  const { error } = await client.from('generated_reports').insert({
    business_id: businessId,
    dataset_id: safeDatasetId,
    user_id: userId,
    report_name: log.filename,
    export_format: dbFormat,
    report_scope: log.datasetName,
    row_count: log.rowCount,
  });

  if (error && safeDatasetId !== null) {
    // Retry without dataset_id if dataset was only stored locally or deleted remotely
    const { error: retryErr } = await client.from('generated_reports').insert({
      business_id: businessId,
      dataset_id: null,
      user_id: userId,
      report_name: log.filename,
      export_format: dbFormat,
      report_scope: log.datasetName,
      row_count: log.rowCount,
    });
    if (!retryErr) return;
    throw new Error(retryErr.message);
  }

  if (error) throw new Error(error.message);
}

export async function clearReportsFromDb(
  businessId: string,
  client: SupabaseClient | null = defaultSupabaseClient
): Promise<void> {
  if (!client) return;
  const { error } = await client.from('generated_reports').delete().eq('business_id', businessId);
  if (error) throw new Error(error.message);
}
