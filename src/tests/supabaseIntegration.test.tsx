import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import { resolveSupabasePublicConfig } from '@/config/env';
import {
  createEmptyFinancialInputs,
  extractFinancialInputsFromDatasets,
} from '@/analytics/inputExtractor';
import { computeAll25Metrics } from '@/analytics/metricEngine';
import { DEMO_BUSINESS_DATASETS, DEMO_DATASET } from '@/tests/fixtures/sampleDatasets';
import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import { AuthContext, type AuthContextValue } from '@/context/useAuth';
import {
  clearReportsFromDb,
  ensureUserBusiness,
  fetchBusinessDatasetsFromDb,
  fetchReportsFromDb,
  persistDatasetToDb,
  recordReportToDb,
  runSupabaseConnectionTest,
  saveScenarioToDb,
} from '@/services/supabaseService';

function renderWithAuth(authOverrides: Partial<AuthContextValue>, initialRoute = '/dashboard') {
  const defaultAuth: AuthContextValue = {
    user: null,
    session: null,
    isLoading: false,
    isSupabaseConfigured: true,
    isPasswordRecovery: false,
    isLocalPreview: false,
    authError: null,
    signIn: vi.fn(async () => ({ error: null })),
    signUp: vi.fn(async () => ({ error: null })),
    requestPasswordReset: vi.fn(async () => ({ error: null })),
    updatePassword: vi.fn(async () => ({ error: null })),
    enterLocalPreview: vi.fn(),
    exitLocalPreview: vi.fn(),
    signOut: vi.fn(async () => undefined),
    ...authOverrides,
  };

  return render(
    <AuthContext.Provider value={defaultAuth}>
      <MemoryRouter initialEntries={[initialRoute]}>
        <Routes>
          <Route path="/login" element={<div>Login Page</div>} />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <div>Protected Dashboard Content</div>
              </ProtectedRoute>
            }
          />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>
  );
}

describe('Stage 3: Protected Routes & Auth Guard', () => {
  it('redirects unauthenticated users from /dashboard to /login', async () => {
    renderWithAuth({ user: null, isLoading: false });
    await waitFor(() => {
      expect(screen.getByText('Login Page')).toBeTruthy();
    });
  });

  it('shows loading state while restoring persistent session', () => {
    renderWithAuth({ user: null, isLoading: true });
    expect(screen.getByText('Verifying authentication session...')).toBeTruthy();
  });

  it('renders protected route content when authenticated', () => {
    const fakeUser = { id: 'user-123', email: 'owner@biz.com' } as User;
    renderWithAuth({ user: fakeUser, isLoading: false });
    expect(screen.getByText('Protected Dashboard Content')).toBeTruthy();
  });
});

describe('Stage 3: Supabase Connection Test & Database Access', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('returns helpful not_configured diagnostic without crashing when client is null', async () => {
    const report = await runSupabaseConnectionTest(null);
    expect(report.overallStatus).toBe('not_configured');
    expect(report.checks[0]?.passed).toBe(false);
    expect(report.summary).toContain('Supabase credentials are not configured');
  });

  it('resolves both VITE_SUPABASE_PUBLISHABLE_KEY and VITE_SUPABASE_ANON_KEY, rejects sb_secret_*, and guarantees apikey header in client', () => {
    const pubCfg = resolveSupabasePublicConfig({
      supabaseUrl: 'https://demo-proj.supabase.co/',
      supabasePublishableKey: 'sb_publishable_demo_public_key',
    });
    expect(pubCfg.isSupabaseConfigured).toBe(true);
    expect(pubCfg.supabaseUrl).toBe('https://demo-proj.supabase.co');
    expect(pubCfg.supabaseAnonKey).toBe('sb_publishable_demo_public_key');

    const secretRejected = resolveSupabasePublicConfig({
      supabaseUrl: 'https://demo-proj.supabase.co',
      supabasePublishableKey: 'sb_secret_should_never_be_exposed',
    });
    expect(secretRejected.isSupabaseConfigured).toBe(false);
    expect(secretRejected.supabaseAnonKey).toBe('');
    expect(secretRejected.configIssues[0]).toMatch(/Refused secret key/i);

    const supabaseClientCode = readFileSync(resolve(process.cwd(), 'src/lib/supabase.ts'), 'utf8');
    expect(supabaseClientCode).toContain('apikey: envConfig.supabaseAnonKey');

    const envExample = readFileSync(resolve(process.cwd(), '.env.example'), 'utf8');
    expect(envExample).toContain('https://your-project-id.supabase.co');
    expect(envExample).not.toMatch(/sb_publishable_[A-Za-z0-9]/);
  });

  it('treats anon 401/42501 permission denied on businesses as connected_unauthenticated (RLS active)', async () => {
    const anonRlsClient = {
      auth: {
        getSession: vi.fn(async () => ({ data: { session: null }, error: null })),
      },
      from: vi.fn(() => ({
        select: vi.fn(() => ({
          limit: vi.fn(async () => ({
            error: { code: '42501', message: 'permission denied for table businesses' },
            status: 401,
          })),
        })),
      })),
    } as unknown as SupabaseClient;

    const report = await runSupabaseConnectionTest(anonRlsClient);
    expect(report.overallStatus).toBe('connected_unauthenticated');
    expect(report.checks[2]?.passed).toBe(true);
  });

  it('ensures user business and reads datasets scoped to business_id', async () => {
    const fakeUser = {
      id: '11111111-1111-1111-1111-111111111111',
      email: 'owner@oakwood.com',
      user_metadata: { business_name: 'Oakwood Co' },
    } as unknown as User;

    const businessesLimit = vi.fn(async () => ({
      data: [
        {
          id: '22222222-2222-2222-2222-222222222222',
          owner_id: fakeUser.id,
          name: 'Oakwood Co',
          industry: 'Retail',
          currency: 'USD',
          fiscal_year_start: 1,
          created_at: '2026-12-01T00:00:00Z',
          updated_at: '2026-12-01T00:00:00Z',
        },
      ],
      error: null,
    }));

    const datasetsOrder = vi.fn(async () => ({
      data: [
        {
          id: '33333333-3333-3333-3333-333333333333',
          business_id: '22222222-2222-2222-2222-222222222222',
          user_id: fakeUser.id,
          name: 'Q4 Ledger',
          description: 'q4.csv',
          source_type: 'csv',
          row_count: 1,
          date_range_start: '2026-11-01',
          date_range_end: '2026-11-01',
          available_fields: ['record_date', 'revenue'],
          column_mapping: {},
          validation_summary: {
            totalRows: 1,
            validRows: 1,
            warningRows: 0,
            rejectedRows: 0,
            issues: [],
          },
          status: 'ready',
          created_at: '2026-12-01T00:00:00Z',
          updated_at: '2026-12-01T00:00:00Z',
        },
      ],
      error: null,
    }));

    const txLimit = vi.fn(async () => ({
      data: [
        {
          id: '44444444-4444-4444-4444-444444444444',
          business_id: '22222222-2222-2222-2222-222222222222',
          dataset_id: '33333333-3333-3333-3333-333333333333',
          user_id: fakeUser.id,
          transaction_date: '2026-11-01',
          order_id: 'ORD-1',
          customer_external_id: null,
          product_external_id: null,
          product_name: 'Espresso',
          category: 'Coffee',
          quantity: 2,
          unit_price: 20,
          discount: 0,
          revenue: 40,
          cogs: 16,
          operating_expenses: null,
          marketing_spend: null,
          fixed_costs: null,
          cash_inflow: null,
          cash_outflow: null,
          cash_balance: null,
          receivables: null,
          inventory_value: null,
          order_status: 'completed',
          headcount: null,
          created_at: '2026-12-01T00:00:00Z',
          updated_at: '2026-12-01T00:00:00Z',
        },
      ],
      error: null,
    }));

    const mockClient = {
      from: vi.fn((table: string) => {
        if (table === 'businesses') {
          return {
            select: () => ({
              eq: () => ({
                order: () => ({ limit: businessesLimit }),
              }),
            }),
          };
        }
        if (table === 'datasets') {
          return {
            select: () => ({
              eq: () => ({ order: datasetsOrder }),
            }),
          };
        }
        if (table === 'sales_transactions') {
          return {
            select: () => ({
              eq: () => ({ limit: txLimit }),
            }),
          };
        }
        throw new Error(`Unexpected table: ${table}`);
      }),
    } as unknown as SupabaseClient;

    const biz = await ensureUserBusiness(
      fakeUser,
      { businessName: 'Fallback', industry: 'Retail', currency: 'USD' },
      mockClient
    );
    expect(biz?.name).toBe('Oakwood Co');

    const datasets = await fetchBusinessDatasetsFromDb(biz!.id, mockClient);
    expect(datasets).toHaveLength(1);
    expect(datasets[0]?.records[0]?.revenue).toBe(40);
  });

  it('persists dataset, metrics, scenarios, and reports to Supabase tables', async () => {
    const insertedTables: string[] = [];

    const mockClient = {
      from: vi.fn((table: string) => {
        insertedTables.push(table);
        if (table === 'datasets') {
          return {
            insert: () => ({
              select: () => ({
                single: async () => ({
                  data: { id: 'persisted-ds-1' },
                  error: null,
                }),
              }),
            }),
          };
        }
        if (table === 'scenarios') {
          return {
            insert: () => ({
              select: () => ({
                single: async () => ({
                  data: {
                    id: 'scen-db-1',
                    name: 'Price +5%',
                    created_at: '2026-12-05T00:00:00Z',
                    dataset_id: 'persisted-ds-1',
                    assumptions: {
                      priceChangePct: 5,
                      volumeChangePct: 0,
                      cogsChangePct: 0,
                      opexChangePct: 0,
                      marketingChangePct: 0,
                      inventoryChangePct: 0,
                    },
                    projected_snapshot: {
                      projectedRevenue: 1050,
                      projectedNetProfit: 320,
                    },
                  },
                  error: null,
                }),
              }),
            }),
          };
        }
        return {
          insert: async () => ({ error: null }),
        };
      }),
    } as unknown as SupabaseClient;

    const sampleInputs = extractFinancialInputsFromDatasets(DEMO_BUSINESS_DATASETS, {
      preset: 'all',
      startDate: '',
      endDate: '',
    }).current;
    const sampleMetrics = computeAll25Metrics(sampleInputs);

    const savedDs = await persistDatasetToDb(
      'biz-1',
      'user-1',
      {
        ...DEMO_DATASET,
        source: 'user',
        records: DEMO_DATASET.records.slice(0, 5),
        importedRows: DEMO_DATASET.importedRows.slice(0, 5),
      },
      sampleMetrics,
      undefined,
      undefined,
      mockClient
    );
    expect(savedDs.id).toBe('persisted-ds-1');
    expect(insertedTables).toContain('datasets');
    expect(insertedTables).toContain('uploaded_files');
    expect(insertedTables).toContain('sales_transactions');
    expect(insertedTables).toContain('business_metrics');

    const savedScen = await saveScenarioToDb(
      'biz-1',
      'user-1',
      {
        name: 'Price +5%',
        datasetId: 'persisted-ds-1',
        assumptions: {
          priceChangePct: 5,
          volumeChangePct: 0,
          cogsChangePct: 0,
          opexChangePct: 0,
          marketingChangePct: 0,
          inventoryChangePct: 0,
        },
        projectedRevenue: 1050,
        projectedGrossProfit: 650,
        projectedOperatingProfit: 400,
        projectedEbitda: 450,
        projectedGrossMarginPct: 61.9,
        projectedBreakEvenUnits: 120,
        projectedNetProfit: 320,
      },
      mockClient
    );
    expect(savedScen?.id).toBe('scen-db-1');

    await recordReportToDb(
      'biz-1',
      'user-1',
      'persisted-ds-1',
      {
        filename: 'report.pdf',
        format: 'PDF',
        datasetName: 'Demo',
        rowCount: 25,
      },
      mockClient
    );
    expect(insertedTables).toContain('generated_reports');
  });

  it('sanitizes non-UUID dataset_id and stores/restores EXCEL & PDF export audit logs in Supabase', async () => {
    const insertedPayloads: Array<Record<string, unknown>> = [];
    const deletedEqCalls: Array<{ col: string; val: string }> = [];

    const mockClient = {
      from: vi.fn((table: string) => {
        if (table !== 'generated_reports') return {};
        return {
          insert: vi.fn(async (payload: Record<string, unknown>) => {
            insertedPayloads.push(payload);
            return { error: null };
          }),
          select: () => ({
            eq: () => ({
              order: () => ({
                limit: async () => ({
                  data: [
                    {
                      id: 'rep-1',
                      report_name: 'sales-report.xls',
                      export_format: 'csv',
                      report_scope: 'Sales Analysis — Sheet1',
                      row_count: 14,
                      created_at: '2026-12-17T04:00:00Z',
                    },
                  ],
                  error: null,
                }),
              }),
            }),
          }),
          delete: () => ({
            eq: async (col: string, val: string) => {
              deletedEqCalls.push({ col, val });
              return { error: null };
            },
          }),
        };
      }),
    } as unknown as SupabaseClient;

    await recordReportToDb(
      'biz-1',
      'user-1',
      'ds-user-local-123',
      {
        filename: 'sales-report.xls',
        format: 'EXCEL',
        datasetName: 'Sales Analysis — Sheet1',
        rowCount: 14,
      },
      mockClient
    );

    expect(insertedPayloads[0]?.dataset_id).toBeNull();
    expect(insertedPayloads[0]?.export_format).toBe('csv');

    const fetched = await fetchReportsFromDb('biz-1', mockClient);
    expect(fetched).toHaveLength(1);
    expect(fetched[0]?.format).toBe('EXCEL');

    await clearReportsFromDb('biz-1', mockClient);
    expect(deletedEqCalls).toEqual([{ col: 'business_id', val: 'biz-1' }]);
  });
});

describe('25-Metric Engine & Missing-Data Contracts', () => {
  it('computes all 25 metrics on complete demo statements and flags missing fields accurately', () => {
    const { current, previous } = extractFinancialInputsFromDatasets(DEMO_BUSINESS_DATASETS, {
      preset: 'all',
      startDate: '',
      endDate: '',
    });
    const fullResults = computeAll25Metrics(current, previous);
    expect(fullResults).toHaveLength(25);
    expect(fullResults.every((m) => m.status === 'computed')).toBe(true);

    const partialInputs = createEmptyFinancialInputs('2026-11-01 → 2026-11-30');
    partialInputs.revenue = 500;
    const partialResults = computeAll25Metrics(partialInputs);
    const revMetric = partialResults.find((m) => m.id === 'revenue');
    const gpMetric = partialResults.find((m) => m.id === 'gross_profit');
    expect(revMetric?.status).toBe('computed');
    expect(revMetric?.value).toBe(500);
    expect(gpMetric?.status).toBe('unavailable');
    expect(gpMetric?.missingFields).toContain('cogs');
  });
});
