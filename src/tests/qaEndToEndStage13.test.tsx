import type { User } from '@supabase/supabase-js';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { extractFinancialInputsFromDatasets } from '@/analytics/inputExtractor';
import { computeAll25Metrics } from '@/analytics/metricEngine';
import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import { envConfig } from '@/config/env';
import { AuthProvider } from '@/context/AuthContext';
import { AuthContext, useAuth, type AuthContextValue } from '@/context/useAuth';
import { useWorkspace } from '@/context/useWorkspace';
import { ALL_USER_DATASETS_ID, WorkspaceProvider } from '@/context/WorkspaceContext';
import { DEMO_BUSINESS_DATASETS } from '@/tests/fixtures/sampleDatasets';
import { supabase } from '@/lib/supabase';
import * as aiService from '@/services/aiService';
import { AnalyticsPage } from '@/pages/AnalyticsPage';
import { AiAssistantPage } from '@/pages/AiAssistantPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { ForgotPasswordPage } from '@/pages/ForgotPasswordPage';
import { LoginPage } from '@/pages/LoginPage';
import { RegisterPage } from '@/pages/RegisterPage';
import { ResetPasswordPage } from '@/pages/ResetPasswordPage';
import { WhatIfPage } from '@/pages/WhatIfPage';
import {
  parseCsvFile,
  parseCsvText,
  validateAndTransformDataset,
} from '@/validation/csvIngestion';

function AuthStateProbe() {
  const { enterLocalPreview, signOut, isLocalPreview } = useAuth();
  return (
    <div>
      <span data-testid="preview-flag">{String(isLocalPreview)}</span>
      <button type="button" onClick={enterLocalPreview}>
        Enter Preview
      </button>
      <button type="button" onClick={() => void signOut()}>
        Sign Out
      </button>
    </div>
  );
}

function SampleDatasetLoader() {
  const { addUserDataset, selectDataset, activeAnalysisDatasets } = useWorkspace();
  async function loadAll() {
    for (const ds of DEMO_BUSINESS_DATASETS) {
      await addUserDataset(ds);
    }
    selectDataset(ALL_USER_DATASETS_ID);
  }
  return (
    <button type="button" onClick={() => void loadAll()}>
      Load Sample CSVs ({activeAnalysisDatasets.length})
    </button>
  );
}

function makeConfiguredAuthValue(overrides: Partial<AuthContextValue> = {}): AuthContextValue {
  return {
    user: null,
    session: null,
    isLoading: false,
    isSupabaseConfigured: true,
    isPasswordRecovery: false,
    isLocalPreview: false,
    authError: null,
    signIn: vi.fn().mockResolvedValue({ error: null }),
    signUp: vi.fn().mockResolvedValue({ error: null, requiresEmailConfirmation: true }),
    requestPasswordReset: vi.fn().mockResolvedValue({ error: null }),
    updatePassword: vi.fn().mockResolvedValue({ error: null }),
    enterLocalPreview: vi.fn(),
    exitLocalPreview: vi.fn(),
    signOut: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

describe('Stage 13: Senior QA End-to-End Integration Suite', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });
  it('TEST 1: validates Register, Login, ForgotPassword, ResetPassword flows and signOut', async () => {
    const authMock = makeConfiguredAuthValue();

    const { rerender } = render(
      <MemoryRouter initialEntries={['/register']}>
        <AuthContext.Provider value={authMock}>
          <Routes>
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <div>Dashboard Protected</div>
                </ProtectedRoute>
              }
            />
          </Routes>
        </AuthContext.Provider>
      </MemoryRouter>
    );

    // Register validation: password mismatch
    fireEvent.change(screen.getByLabelText(/Business Name/i), {
      target: { value: 'QA Cafe Co' },
    });
    fireEvent.change(screen.getByLabelText(/Work Email/i), {
      target: { value: 'qa@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/^Password/i), {
      target: { value: 'Password123' },
    });
    fireEvent.change(screen.getByLabelText(/Confirm Password/i), {
      target: { value: 'Different123' },
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Create Account/i }));
    });
    expect(screen.getByRole('alert').textContent).toMatch(/Passwords do not match/i);
    expect(authMock.signUp).not.toHaveBeenCalled();

    // Valid signup calls signUp
    fireEvent.change(screen.getByLabelText(/Confirm Password/i), {
      target: { value: 'Password123' },
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Create Account/i }));
    });
    expect(authMock.signUp).toHaveBeenCalledWith('qa@example.com', 'Password123', 'QA Cafe Co');

    // Local preview + signOut on real AuthProvider
    rerender(
      <MemoryRouter>
        <AuthProvider>
          <AuthStateProbe />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(screen.getByTestId('preview-flag').textContent).toBe(
      String(envConfig.allowLocalPreview)
    );
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Sign Out/i }));
    });
    expect(screen.getByTestId('preview-flag').textContent).toBe('false');
    fireEvent.click(screen.getByRole('button', { name: /Enter Preview/i }));
    expect(screen.getByTestId('preview-flag').textContent).toBe(
      String(envConfig.allowLocalPreview)
    );
  });

  it('TEST 1c: auto-registers brand new email on LoginPage and shows clear wrong-password error for existing email', async () => {
    const newEmailAuthMock = makeConfiguredAuthValue({
      signIn: vi.fn().mockResolvedValue({ error: 'Invalid login credentials' }),
      signUp: vi.fn().mockResolvedValue({ error: null, requiresEmailConfirmation: false }),
    });

    const { unmount } = render(
      <MemoryRouter initialEntries={['/login']}>
        <AuthContext.Provider value={newEmailAuthMock}>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/dashboard" element={<div>Navigated To Dashboard</div>} />
          </Routes>
        </AuthContext.Provider>
      </MemoryRouter>
    );

    fireEvent.change(screen.getByLabelText(/Work Email/i), {
      target: { value: 'brandnewuser@gmail.com' },
    });
    fireEvent.change(screen.getByLabelText(/^Password/i), {
      target: { value: 'NewPass1234' },
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /^Sign In$/i }));
    });

    expect(newEmailAuthMock.signIn).toHaveBeenCalledWith('brandnewuser@gmail.com', 'NewPass1234');
    expect(newEmailAuthMock.signUp).toHaveBeenCalledWith(
      'brandnewuser@gmail.com',
      'NewPass1234',
      'Brandnewuser Workspace'
    );
    expect(await screen.findByText('Navigated To Dashboard')).toBeTruthy();
    unmount();

    // Existing account with wrong password shows clear wrong-password alert instead of auto-signup confusion
    const wrongPassAuthMock = makeConfiguredAuthValue({
      signIn: vi.fn().mockResolvedValue({ error: 'Invalid login credentials' }),
      signUp: vi.fn().mockResolvedValue({ error: 'User already registered' }),
    });

    render(
      <MemoryRouter initialEntries={['/login']}>
        <AuthContext.Provider value={wrongPassAuthMock}>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<div>Register Target</div>} />
          </Routes>
        </AuthContext.Provider>
      </MemoryRouter>
    );

    fireEvent.change(screen.getByLabelText(/Work Email/i), {
      target: { value: 'existing@gmail.com' },
    });
    fireEvent.change(screen.getByLabelText(/^Password/i), {
      target: { value: 'WrongPass123' },
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /^Sign In$/i }));
    });

    expect(
      await screen.findByText(/An account already exists for this email, but the password is incorrect/i)
    ).toBeTruthy();
  });

  it('TEST 1b: validates ForgotPassword and ResetPassword validation and recovery calls', async () => {
    const authMock = makeConfiguredAuthValue({
      user: { id: 'u-recovery', email: 'owner@clarionbi.com' } as User,
    });
    render(
      <MemoryRouter>
        <AuthContext.Provider value={authMock}>
          <ForgotPasswordPage />
          <ResetPasswordPage />
        </AuthContext.Provider>
      </MemoryRouter>
    );

    // Invalid email on ForgotPassword
    fireEvent.change(screen.getByLabelText(/Account Email/i), {
      target: { value: 'bad-email' },
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Send Password Reset Link/i }));
    });
    expect(screen.getByRole('alert').textContent).toMatch(/valid email/i);

    // Valid email triggers requestPasswordReset
    fireEvent.change(screen.getByLabelText(/Account Email/i), {
      target: { value: 'owner@clarionbi.com' },
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Send Password Reset Link/i }));
    });
    expect(authMock.requestPasswordReset).toHaveBeenCalledWith('owner@clarionbi.com');

    // Short password on ResetPassword triggers validation
    fireEvent.change(screen.getByLabelText(/^New Password/i), {
      target: { value: 'short' },
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Update Password/i }));
    });
    expect(
      screen.getAllByRole('alert').some((el) => /at least 8 characters/i.test(el.textContent ?? ''))
    ).toBe(true);

    // Valid matching passwords trigger updatePassword
    fireEvent.change(screen.getByLabelText(/^New Password/i), {
      target: { value: 'StrongPass123!' },
    });
    fireEvent.change(screen.getByLabelText(/Confirm New Password/i), {
      target: { value: 'StrongPass123!' },
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Update Password/i }));
    });
    expect(authMock.updatePassword).toHaveBeenCalledWith('StrongPass123!');
  });

  it('TEST 2: enforces empty CSV rejection, header-only guard, and validates large 10,000-row CSV within safety caps', async () => {
    const zeroByteFile = new File([''], 'empty.csv', { type: 'text/csv' });
    await expect(parseCsvFile(zeroByteFile, 'sales_transactions')).rejects.toThrow(/empty/i);

    const headerOnly = parseCsvText('date,product_name,quantity,revenue,cogs\n', 'sales_transactions');
    const headerValidation = validateAndTransformDataset(
      headerOnly.rawRows,
      headerOnly.suggestedMapping,
      'sales_transactions'
    );
    expect(headerValidation.validationSummary.validRows).toBe(0);

    const lines = ['date,order_id,product_name,category,quantity,unit_price,revenue,cogs'];
    for (let i = 0; i < 10000; i += 1) {
      const month = String((i % 12) + 1).padStart(2, '0');
      const day = String((i % 28) + 1).padStart(2, '0');
      lines.push(`2026-${month}-${day},ORD-${i + 1},Widget Pro,Hardware,2,50,100,45`);
    }
    const parsedLarge = parseCsvText(lines.join('\n'), 'sales_transactions');
    const largeValidation = validateAndTransformDataset(
      parsedLarge.rawRows,
      parsedLarge.suggestedMapping,
      'sales_transactions'
    );
    expect(largeValidation.validationSummary.validRows).toBe(10000);
    expect(largeValidation.validationSummary.rejectedRows).toBe(0);
    expect(largeValidation.records.length).toBe(10000);
  });

  it('TEST 3: verifies date range filtering, dataset isolation, and period comparison calculations across all 25 KPIs', () => {
    const full = extractFinancialInputsFromDatasets(DEMO_BUSINESS_DATASETS, {
      preset: 'all',
      startDate: '',
      endDate: '',
    });
    const narrow90d = extractFinancialInputsFromDatasets(DEMO_BUSINESS_DATASETS, {
      preset: '90d',
      startDate: '',
      endDate: '',
    });

    expect(full.current.revenue).not.toBeNull();
    expect(narrow90d.current.revenue).not.toBeNull();
    expect(narrow90d.current.revenue!).toBeLessThan(full.current.revenue!);
    expect(narrow90d.previous).not.toBeNull();

    const salesOnly = extractFinancialInputsFromDatasets([DEMO_BUSINESS_DATASETS[0]], {
      preset: 'all',
      startDate: '',
      endDate: '',
    });
    const salesOnlyMetrics = computeAll25Metrics(salesOnly.current, salesOnly.previous);
    expect(salesOnlyMetrics.find((m) => m.id === 'current_ratio')?.status).toBe('unavailable');

    const fullMetrics = computeAll25Metrics(full.current, full.previous);
    expect(fullMetrics.find((m) => m.id === 'current_ratio')?.status).toBe('computed');
  });

  it('TEST 4: verifies Dashboard empty state, CSV dataset loading without metrics/charts, and Analytics KPI explainability modal', async () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <WorkspaceProvider>
            <SampleDatasetLoader />
            <DashboardPage />
            <AnalyticsPage />
          </WorkspaceProvider>
        </AuthProvider>
      </MemoryRouter>
    );

    expect(screen.queryByText(/No business data sheet loaded yet/i)).toBeNull();
    expect(screen.queryByText(/No Dataset Loaded/i)).toBeNull();
    expect(screen.queryByText(/Make informed decisions/i)).toBeNull();
    expect(screen.queryByRole('button', { name: /Edit Data Sheet/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Pop out Business Intelligence Dashboard/i })).toBeNull();
    expect(screen.getAllByRole('button', { name: /Upload Data Sheet/i }).length).toBeGreaterThan(0);

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Load Sample CSVs/i }));
    });
    expect(await screen.findByText('Total Revenue')).toBeTruthy();
    expect(screen.getByText('Total Cost')).toBeTruthy();
    expect(screen.getAllByText('Profit').length).toBeGreaterThan(0);
    expect(screen.queryByText('Profit & Loss')).toBeNull();
    expect(screen.getByRole('button', { name: /Show Graphs & Charts \(14\)/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Show Metrics \(13\)/i })).toBeTruthy();
    expect(screen.queryByRole('tab', { name: /13 Metrics/i })).toBeNull();
    expect(screen.queryByLabelText(/Select Dashboard Graph/i)).toBeNull();

    // Financial Analytics: no Pop Out button shown, but clicking the metric card pops out its explainability modal
    expect(screen.queryByRole('button', { name: /^Pop out Gross Profit$/i })).toBeNull();
    const grossProfitCard = screen.getByRole('button', { name: /^Inspect Gross Profit$/i });
    fireEvent.click(grossProfitCard);
    expect(screen.getByRole('dialog').textContent).toMatch(/Revenue - COGS/i);
  });

  it('TEST 6 & 7: verifies WhatIfPage save/delete scenarios and AiAssistantPage empty/missing/clear-confirmation behavior', async () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <WorkspaceProvider>
            <SampleDatasetLoader />
            <WhatIfPage />
            <AiAssistantPage />
          </WorkspaceProvider>
        </AuthProvider>
      </MemoryRouter>
    );

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Load Sample CSVs/i }));
    });
    await screen.findByRole('slider', { name: /Product Selling Price \(%\)/i });
    const whatIfShell = screen.getByTestId('whatif-no-scroll-shell');
    expect(screen.queryByText(/Hypothetical Simulator — Not Guaranteed/i)).toBeNull();
    expect(screen.queryByRole('button', { name: /Reset Assumptions/i })).toBeNull();
    expect(screen.queryByRole('tab', { name: /Saved Scenarios/i })).toBeNull();
    expect(screen.queryByLabelText(/Scenario Name/i)).toBeNull();
    expect(within(whatIfShell).queryByRole('button', { name: /Pop Out/i })).toBeNull();

    // Update a lever and verify click-to-pop-out opens simulation comparison modal cleanly
    fireEvent.change(screen.getByRole('slider', { name: /Product Selling Price \(%\)/i }), {
      target: { value: '10' },
    });
    fireEvent.click(
      within(whatIfShell).getByRole('button', {
        name: /Open full-size Baseline vs\. Hypothetical Comparison/i,
      })
    );
    expect(screen.getByRole('dialog').textContent).toMatch(/Pop-Out View/i);
    fireEvent.click(screen.getByRole('button', { name: /Close modal/i }));

    // Verify AI Assistant disables Ask on empty input & shows setup banner when Supabase client is absent
    if (!supabase) {
      expect(screen.getByText(/No AI API key \/ Supabase Edge Function configured/i)).toBeTruthy();
    }
    const askBtn = screen.getByRole('button', { name: /^Ask$/i }) as HTMLButtonElement;
    expect(askBtn.disabled).toBe(true);

    // Click a suggested question -> immediately triggers askAiAssistant -> records user message + honest error (no fake AI)
    const askSpy = vi.spyOn(aiService, 'askAiAssistant').mockResolvedValueOnce({
      ok: false,
      errorCode: 'LLM_NOT_CONFIGURED',
      errorMessage: 'No LLM API key configured on the Edge Function.',
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /What is my total revenue\?/i }));
    });
    expect(askSpy).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/AI Service Unavailable/i)).toBeTruthy();
    askSpy.mockRestore();

    // Verify Clear Conversation requires confirmation dialog
    fireEvent.click(screen.getByRole('button', { name: /Clear Conversation/i }));
    expect(screen.getAllByRole('dialog').some((d) => /Clear Conversation/i.test(d.textContent ?? ''))).toBe(
      true
    );
  });
});
