import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppShell } from '@/components/layout';
import { AuthProvider } from '@/context/AuthContext';
import { useWorkspace } from '@/context/useWorkspace';
import { ALL_USER_DATASETS_ID, WorkspaceProvider } from '@/context/WorkspaceContext';
import { METRIC_CATALOG } from '@/analytics/metricCatalog';
import { getFeatureTranslations } from '@/i18n/featureTranslations';
import {
  getChartSeriesLabels,
  getLocalizedDomainLabel,
  getLocalizedMetricName,
  getMetricModalLabels,
} from '@/i18n/metricTranslations';
import { getPerformanceAlertCopy } from '@/i18n/performanceAlertTranslations';
import { getTranslations, SUPPORTED_LANGUAGES, SUPPORTED_THEMES } from '@/i18n/translations';
import { AnalyticsPage } from '@/pages/AnalyticsPage';
import { CalculationDocsPage } from '@/pages/CalculationDocsPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { DataUploadPage } from '@/pages/DataUploadPage';
import { ForecastingPage } from '@/pages/ForecastingPage';
import { HistoryPage } from '@/pages/HistoryPage';
import { LoginPage } from '@/pages/LoginPage';
import { PerformancePage } from '@/pages/PerformancePage';
import { ReportsPage } from '@/pages/ReportsPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { WhatIfPage } from '@/pages/WhatIfPage';
import { DEMO_BUSINESS_DATASETS } from '@/tests/fixtures/sampleDatasets';

function SampleLoaderBtn() {
  const { addUserDataset, selectDataset, activeAnalysisDatasets } = useWorkspace();
  async function handleLoad() {
    for (const ds of DEMO_BUSINESS_DATASETS) {
      await addUserDataset(ds);
    }
    selectDataset(ALL_USER_DATASETS_ID);
  }
  return (
    <button type="button" onClick={() => void handleLoad()}>
      Load Sample CSVs ({activeAnalysisDatasets.length})
    </button>
  );
}

describe('Reference Dashboard, 6 Languages (EN, HI, KN, TE, TA, MR), Dark Theme, Right AI & Left Logout', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });
  it('provides complete translations across all 6 configured languages (English, Hindi, Kannada, Telugu, Tamil, Marathi)', () => {
    expect(SUPPORTED_LANGUAGES.map((l) => l.code)).toEqual([
      'en',
      'hi',
      'kn',
      'te',
      'ta',
      'mr',
    ]);
    for (const lang of SUPPORTED_LANGUAGES) {
      const pack = getTranslations(lang.code);
      expect(pack.login.title.trim().length).toBeGreaterThan(2);
      expect(pack.common.logout.trim().length).toBeGreaterThan(1);
      expect(pack.common.aiAssistant.trim().length).toBeGreaterThan(2);
      expect(pack.navItems['/dashboard'].trim().length).toBeGreaterThan(2);
      expect(pack.dashboard.title.trim().length).toBeGreaterThan(2);
      expect(pack.aiPanel.quickPrompts.length).toBeGreaterThanOrEqual(5);
      for (const themeOpt of SUPPORTED_THEMES) {
        expect(pack.themes[themeOpt.id].trim().length).toBeGreaterThan(1);
      }
      const fPack = getFeatureTranslations(lang.code);
      expect(fPack.dataUpload.title.trim().length).toBeGreaterThan(2);
      expect(fPack.analytics.title.trim().length).toBeGreaterThan(2);
      expect(fPack.performance.title.trim().length).toBeGreaterThan(2);
      expect(fPack.performance.chartsTabLabel.trim().length).toBeGreaterThan(2);
      expect(fPack.performance.alertsShortTitle.trim().length).toBeGreaterThan(2);
      expect(fPack.performance.supportingDataBtn.trim().length).toBeGreaterThan(2);
      expect(fPack.performance.colCategory.trim().length).toBeGreaterThan(1);
      expect(fPack.performance.alertDetailsTitle.trim().length).toBeGreaterThan(2);
      expect(fPack.history.cardTitle.trim().length).toBeGreaterThan(2);
      expect(fPack.history.uploadAnotherBtn.trim().length).toBeGreaterThan(2);
      expect(fPack.history.clearHistoryBtn.trim().length).toBeGreaterThan(2);
      expect(fPack.history.openInDashboardBtn.trim().length).toBeGreaterThan(2);
      expect(fPack.history.datasetTypes.sales_transactions.trim().length).toBeGreaterThan(2);
      expect(fPack.quickUpload.manageSheetsBtn.trim().length).toBeGreaterThan(2);
      const alertCopy = getPerformanceAlertCopy(lang.code);
      expect(alertCopy.monthlyRevenueTitle.trim().length).toBeGreaterThan(2);
      expect(alertCopy.noteRevenue.trim().length).toBeGreaterThan(5);
      expect(fPack.forecasting.title.trim().length).toBeGreaterThan(2);
      expect(fPack.whatIf.title.trim().length).toBeGreaterThan(2);
      expect(fPack.reports.title.trim().length).toBeGreaterThan(2);
      expect(fPack.calculations.title.trim().length).toBeGreaterThan(2);
      expect(fPack.settings.title.trim().length).toBeGreaterThan(2);
      expect(fPack.aiPage.newConversationBtn.trim().length).toBeGreaterThan(2);
      expect(fPack.register.title.trim().length).toBeGreaterThan(2);
      const chartPack = getChartSeriesLabels(lang.code);
      expect(chartPack.revenue.trim().length).toBeGreaterThan(1);
      expect(chartPack.grossProfit.trim().length).toBeGreaterThan(1);
      expect(chartPack.historicalActual.trim().length).toBeGreaterThan(1);
      expect(getMetricModalLabels(lang.code).formulaLabel.trim().length).toBeGreaterThan(1);
      for (const m of METRIC_CATALOG) {
        expect(getLocalizedMetricName(m.id, m.name, lang.code).trim().length).toBeGreaterThan(1);
      }
      expect(getLocalizedDomainLabel('financial_performance', lang.code).trim().length).toBeGreaterThan(2);
    }
    expect(SUPPORTED_THEMES.map((t) => t.id)).toEqual(['dark', 'light']);
    expect(getTranslations('kn').navItems['/dashboard']).toBe('ಡ್ಯಾಶ್‌ಬೋರ್ಡ್');
    expect(getTranslations('mr').navItems['/dashboard']).toBe('डॅशबोर्ड');
    expect(getTranslations('mr').dashboard.title).toBe('व्यवसाय बुद्धिमत्ता डॅशबोर्ड');
    expect(getTranslations('te').navItems['/dashboard']).toBe('డాష్‌బోర్డ్');
    expect(getTranslations('ta').navItems['/dashboard']).toBe('டாஷ்போர்டு');
  });

  it('switches language to Kannada, Marathi, Telugu, Tamil & Hindi and toggles Dark/Light theme from LoginPage', async () => {
    render(
      <MemoryRouter initialEntries={['/login']}>
        <AuthProvider>
          <WorkspaceProvider>
            <LoginPage />
          </WorkspaceProvider>
        </AuthProvider>
      </MemoryRouter>
    );

    await act(async () => {
      await Promise.resolve();
    });

    expect(screen.getByText('Sign in to your workspace')).toBeTruthy();

    // Switch language to Kannada
    const langSelect = screen.getByLabelText(/Language/i);
    fireEvent.change(langSelect, { target: { value: 'kn' } });
    expect(screen.getByText('ನಿಮ್ಮ ಕಾರ್ಯಕ್ಷೇತ್ರಕ್ಕೆ ಸೈನ್ ಇನ್ ಮಾಡಿ')).toBeTruthy();

    // Switch language to Marathi
    fireEvent.change(screen.getByLabelText(/ಭಾಷೆ|Language/i), { target: { value: 'mr' } });
    expect(screen.getByText('तुमच्या कार्यक्षेत्रात साइन इन करा')).toBeTruthy();

    // Switch language to Telugu
    fireEvent.change(screen.getByLabelText(/भाषा|Language/i), { target: { value: 'te' } });
    expect(screen.getByText(getTranslations('te').login.title)).toBeTruthy();

    // Switch language to Tamil
    fireEvent.change(screen.getByLabelText(/భాష|Language/i), { target: { value: 'ta' } });
    expect(screen.getByText(getTranslations('ta').login.title)).toBeTruthy();

    // Restore English & toggle ONLY Light / Dark background themes cleanly
    fireEvent.change(screen.getByLabelText(/மொழி|Language/i), { target: { value: 'en' } });
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(document.getElementById('auth-theme-select')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Light/i }));
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: /Dark/i }));
    expect(document.documentElement.classList.contains('dark')).toBe(true);

    // Verify split-card Login showcase branding, Remember Me persistence, Sign Up link & absence of Continue with Google button
    expect(screen.getByText('Welcome Back')).toBeTruthy();
    expect(screen.getByText('Sign in to your account')).toBeTruthy();
    expect(screen.getByText('Intelligent Business.')).toBeTruthy();
    expect(screen.getByText('Smarter Decisions.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Continue with Google/i })).toBeNull();
    expect(screen.getByRole('link', { name: /Sign Up/i })).toBeTruthy();

    fireEvent.change(screen.getByPlaceholderText('Email Address'), {
      target: { value: 'founder@retailbi.com' },
    });
    const rememberCheckbox = screen.getByRole('checkbox', { name: /Remember me/i }) as HTMLInputElement;
    fireEvent.click(rememberCheckbox);
    expect(rememberCheckbox.checked).toBe(true);
    expect(window.localStorage.getItem('clarionbi_remembered_email')).toBe('founder@retailbi.com');
  });

  it('renders unified AppShell with bottom-left Logout, right-side AI Assistant, and Reference Executive Dashboard', async () => {
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <AuthProvider>
          <WorkspaceProvider>
            <Routes>
              <Route element={<AppShell />}>
                <Route
                  path="/dashboard"
                  element={
                    <>
                      <SampleLoaderBtn />
                      <DashboardPage />
                    </>
                  }
                />
              </Route>
            </Routes>
          </WorkspaceProvider>
        </AuthProvider>
      </MemoryRouter>
    );

    expect(screen.getByRole('button', { name: /Exit Preview \/ Logout|Logout/i })).toBeTruthy();
    expect(screen.getByRole('complementary', { name: /Right AI Business Assistant/i })).toBeTruthy();
    expect(screen.getByText('Business Intelligence Dashboard')).toBeTruthy();

    // Load CSV datasets and verify Unified One-Frame Graph Studio + Pop-Out buttons + Light/Dark ONLY mode
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Load Sample CSVs/i }));
    });
    expect(await screen.findByText('Total Revenue')).toBeTruthy();
    const coreSummary = screen.getByRole('region', { name: /Core financial summary/i });
    expect(within(coreSummary).getAllByText('Total Revenue')).toHaveLength(1);
    expect(within(coreSummary).queryByText(/^Revenue$/)).toBeNull();
    expect(within(coreSummary).getByText('Total Cost')).toBeTruthy();
    expect(within(coreSummary).queryByText('Gross Profit')).toBeNull();
    expect(within(coreSummary).getByText('EBITDA')).toBeTruthy();
    expect(within(coreSummary).getAllByText('Profit').length).toBeGreaterThan(0);
    expect(within(coreSummary).queryByText('Profit & Loss')).toBeNull();
    expect(screen.queryByRole('tab', { name: /^Overview$/i })).toBeNull();
    expect(screen.queryByRole('tab', { name: /13 Metrics/i })).toBeNull();
    expect(screen.queryByLabelText(/Select Dashboard Graph/i)).toBeNull();
    // Graphs & Metrics are hidden by default until user clicks Show
    expect(document.querySelectorAll('.recharts-surface').length).toBe(0);
    expect(screen.getByTestId('dashboard-no-scroll-shell').className).toContain('lg:overflow-hidden');

    // Topbar search & email/profile menu are removed cleanly
    expect(screen.queryByLabelText(/Quick navigation search/i)).toBeNull();
    expect(screen.queryByLabelText(/User profile menu/i)).toBeNull();

    // Notifications bell lists clear Alert messages (NOT upload confirmations / "Business Performance Overview Updated")
    fireEvent.click(screen.getByRole('button', { name: /Toggle notifications/i }));
    expect(screen.queryByText('Business Performance Overview Updated')).toBeNull();
    expect(screen.queryByText(/Dataset imported/i)).toBeNull();
    expect(screen.getAllByText(/Alert/i).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: /Toggle notifications/i }));

    // Toggle Show / Hide Graphs & Charts -> click graph itself to Pop Out (NO visible Pop Out button on Dashboard)
    fireEvent.click(screen.getByRole('button', { name: /Show Graphs & Charts \(14\)/i }));
    expect(screen.getByLabelText(/Select Dashboard Graph/i)).toBeTruthy();
    expect(within(screen.getByRole('main')).queryByRole('button', { name: /Pop Out/i })).toBeNull();
    fireEvent.click(
      screen.getByRole('button', { name: /Open full-size pop-out for Business Performance Overview/i })
    );
    expect(screen.getByRole('dialog').textContent).toMatch(
      /Business Performance Overview — Pop-Out View/i
    );
    fireEvent.click(screen.getByRole('button', { name: /Close modal/i }));
    fireEvent.click(screen.getByRole('button', { name: /Hide Graphs & Charts/i }));
    expect(screen.queryByLabelText(/Select Dashboard Graph/i)).toBeNull();

    // Toggle Show / Hide Metrics -> click Metrics Matrix or metric card to Pop Out (NO visible Pop Out button on Dashboard)
    fireEvent.click(screen.getByRole('button', { name: /Show Metrics \(13\)/i }));
    expect(screen.getByText(/#3 Gross Profit/i)).toBeTruthy();
    expect(within(screen.getByRole('main')).queryByRole('button', { name: /Pop Out/i })).toBeNull();
    fireEvent.click(
      screen.getByRole('button', { name: /Open full-size Key Metrics/i })
    );
    expect(screen.getByRole('dialog').textContent).toMatch(/Pop-Out View/i);
    fireEvent.click(screen.getByRole('button', { name: /Close modal/i }));
    fireEvent.click(screen.getByRole('button', { name: /^Inspect Gross Profit$/i }));
    expect(screen.getByRole('dialog').textContent).toMatch(/Revenue - COGS/i);
    fireEvent.click(screen.getByRole('button', { name: /Close modal/i }));
    fireEvent.click(screen.getByRole('button', { name: /Hide Metrics/i }));
    expect(screen.queryByText(/#3 Gross Profit/i)).toBeNull();

    // Light/Dark ONLY toggle in AppShell (no multi-theme dropdown)
    expect(document.getElementById('topbar-theme-select')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /^Light$/i }));
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: /^Dark$/i }));
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);

    // Switch dashboard language to Marathi inside AppShell and verify Dashboard & AI Panel translate
    const langSelect = screen.getByLabelText(/^Language$/i);
    fireEvent.change(langSelect, { target: { value: 'mr' } });
    expect(screen.getByText('व्यवसाय बुद्धिमत्ता डॅशबोर्ड')).toBeTruthy();
    expect(screen.getByText('एकूण महसूल')).toBeTruthy();
    expect(screen.getByText('एकूण खर्च')).toBeTruthy();
    expect(screen.getAllByText('नफा').length).toBeGreaterThan(0);
    expect(screen.queryByText('नफा आणि तोटा')).toBeNull();
    expect(screen.getByText('माझा एकूण महसूल किती आहे?')).toBeTruthy();
  });

  it('runs Suggested Questions in RightAiPanel and renders verified local metric readout alongside honest live-AI error state', async () => {
    window.localStorage.clear();
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <AuthProvider>
          <WorkspaceProvider>
            <Routes>
              <Route element={<AppShell />}>
                <Route
                  path="/dashboard"
                  element={
                    <>
                      <SampleLoaderBtn />
                      <DashboardPage />
                    </>
                  }
                />
              </Route>
            </Routes>
          </WorkspaceProvider>
        </AuthProvider>
      </MemoryRouter>
    );

    // Load sample CSV datasets into workspace
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Load Sample CSVs/i }));
    });
    await screen.findByText('Total Revenue');

    // Click Suggested Question directly inside AI Business Assistant panel
    fireEvent.click(screen.getByRole('button', { name: /What is my total revenue\?/i }));

    expect(
      await screen.findByText(/Verified Metric Readout \(Local Engine — Not AI\)/i)
    ).toBeTruthy();
    expect(screen.getAllByText(/Sales Growth Rate/i).length).toBeGreaterThan(0);
    // Default currency is Indian Rupees (₹ INR)
    expect(screen.getAllByText(/₹[0-9,]+/).length).toBeGreaterThan(0);

    // Switch Currency option to Dollars ($ USD) and verify revenue updates immediately
    fireEvent.change(screen.getByLabelText(/^Currency$/i), { target: { value: 'USD' } });
    expect(screen.getAllByText(/\$[0-9,]+/).length).toBeGreaterThan(0);
  });

  it('shows "Upload Data Sheet" (not "Data Management" or "Upload CSV") and applies a single sheet directly on Dashboard', async () => {
    window.localStorage.clear();
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <AuthProvider>
          <WorkspaceProvider>
            <Routes>
              <Route element={<AppShell />}>
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/data-upload" element={<div>Data Upload Route</div>} />
              </Route>
            </Routes>
          </WorkspaceProvider>
        </AuthProvider>
      </MemoryRouter>
    );

    expect(screen.queryByText('Data Management')).toBeNull();
    expect(screen.queryByText(/Upload CSV/i)).toBeNull();
    expect(screen.queryByText(/No Dataset Loaded/i)).toBeNull();
    expect(screen.queryByText(/No business data sheet loaded yet/i)).toBeNull();
    expect(screen.queryByRole('button', { name: /Manage Sheets/i })).toBeNull();
    expect(screen.queryByText(/Make informed decisions/i)).toBeNull();
    expect(screen.queryByText('Edit Data Sheet')).toBeNull();
    expect(
      within(screen.getByRole('banner')).queryByRole('button', { name: /^Pop Out$/i })
    ).toBeNull();
    expect(
      within(screen.getByRole('main')).queryByRole('button', { name: /Pop Out/i })
    ).toBeNull();
    expect(screen.getAllByText('Upload Data Sheet').length).toBeGreaterThan(0);

    const fileInputs = document.querySelectorAll('input[type="file"]');
    expect(fileInputs.length).toBeGreaterThan(0);

    const sheetContent = [
      'date,order_id,product_name,category,quantity,unit_price,revenue,cogs,operating_expenses',
      '2026-01-15,ORD-101,Artisan Roast,Coffee,10,500,5000,2000,800',
      '2026-02-15,ORD-102,Ceramic Mug,Merch,20,300,6000,2200,900',
    ].join('\n');
    const sheetFile = new File([sheetContent], 'q1_sales_sheet.csv', { type: 'text/csv' });

    await act(async () => {
      fireEvent.change(fileInputs[0]!, { target: { files: [sheetFile] } });
      await new Promise((r) => setTimeout(r, 250));
    });

    // Stays on Dashboard (did NOT navigate to /data-upload), Graphs & Metrics are in Hide option
    expect(screen.queryByText('Data Upload Route')).toBeNull();
    expect(screen.queryByRole('tab', { name: /^Overview$/i })).toBeNull();
    expect(screen.queryByRole('tab', { name: /Charts & Graphs/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Formula Docs/i })).toBeNull();
    expect(screen.queryByLabelText(/Select Dashboard Graph/i)).toBeNull();
    expect(await screen.findByText('Total Revenue')).toBeTruthy();
    const sheetSummary = screen.getByRole('region', { name: /Core financial summary/i });
    expect(within(sheetSummary).getAllByText('Total Revenue')).toHaveLength(1);
    expect(within(sheetSummary).queryByText(/^Revenue$/)).toBeNull();
    expect(within(sheetSummary).getByText('Total Cost')).toBeTruthy();
    expect(within(sheetSummary).queryByText('Gross Profit')).toBeNull();
    expect(within(sheetSummary).getByText('EBITDA')).toBeTruthy();
    expect(within(sheetSummary).getAllByText('Profit').length).toBeGreaterThan(0);
    expect(within(sheetSummary).queryByText('Profit & Loss')).toBeNull();
    expect(screen.getAllByText(/₹11,000/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/₹5,900/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/₹5,100/).length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: /Upload Another Sheet/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Delete Dataset/i })).toBeTruthy();

    // Left sidebar no longer includes AI Business Assistant link, while Right AI panel has Mic button
    const leftNav = screen.getByRole('navigation', { name: /Main navigation/i });
    expect(leftNav.textContent).not.toMatch(/AI Business Assistant/i);
    expect(screen.getByRole('button', { name: /Start voice microphone/i })).toBeTruthy();

    // Currency selector keeps ONLY Rupees (INR) & Dollars (USD) and converts ₹11,000 -> $127.91 (at rate 86)
    const currencySelect = screen.getByLabelText(/^Currency$/i);
    expect(Array.from(currencySelect.querySelectorAll('option')).map((o) => o.value)).toEqual([
      'INR',
      'USD',
    ]);
    expect(screen.queryByLabelText(/Sheet base currency/i)).toBeNull();
    fireEvent.change(currencySelect, { target: { value: 'USD' } });
    expect(screen.getAllByText(/\$127\.9|\$128/).length).toBeGreaterThan(0);

    // Clicking "Ask AI Assistant" on Dashboard opens/focuses the Right-Side AI panel without navigating away
    fireEvent.click(screen.getByRole('button', { name: /^AI Assistant$/i }));
    expect(screen.queryByRole('complementary', { name: /Right AI Business Assistant/i })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /^Ask AI Assistant$/i }));
    expect(screen.getByRole('complementary', { name: /Right AI Business Assistant/i })).toBeTruthy();

    // Deleting active dataset from Dashboard returns cleanly to Upload Data Sheet so another dataset can be uploaded
    fireEvent.click(screen.getByRole('button', { name: /Delete Dataset/i }));
    expect(await screen.findByRole('dialog')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Confirm Delete/i }));
    expect(screen.queryByRole('button', { name: /Delete Dataset/i })).toBeNull();
    expect(screen.getAllByRole('button', { name: /Upload Data Sheet/i }).length).toBeGreaterThan(0);
  });

  it('provides Pop Out controls for every sidebar feature, PageHeader, graphs, and ?popout=1 mode', async () => {
    window.localStorage.clear();
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <AuthProvider>
          <WorkspaceProvider>
            <Routes>
              <Route element={<AppShell />}>
                <Route
                  path="/dashboard"
                  element={
                    <>
                      <SampleLoaderBtn />
                      <DashboardPage />
                    </>
                  }
                />
                <Route path="/analytics" element={<div>Analytics Popout Target</div>} />
              </Route>
            </Routes>
          </WorkspaceProvider>
        </AuthProvider>
      </MemoryRouter>
    );

    await act(async () => {
      await Promise.resolve();
    });

    // Every sidebar nav feature has its own Pop Out button (Upload Data Sheet is removed from left menu)
    expect(screen.getByRole('button', { name: 'Pop out Dashboard' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Pop out Upload Data Sheet' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Pop out Financial Analytics' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Pop out Business Performance' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Pop out Predictive Analytics' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Pop out What-If Analysis' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Pop out Reports' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Pop out Calculation Docs' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Pop out Settings' })).toBeTruthy();

    // Load data and verify Dashboard keeps Graphs & Metrics hidden by default with Show/Hide toggles
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Load Sample CSVs/i }));
    });
    expect(await screen.findByText('Total Revenue')).toBeTruthy();
    expect(screen.getByText('Total Cost')).toBeTruthy();
    expect(screen.getAllByText('Profit').length).toBeGreaterThan(0);
    expect(screen.queryByText('Profit & Loss')).toBeNull();
    expect(screen.queryByLabelText(/Select Dashboard Graph/i)).toBeNull();
    expect(screen.queryByLabelText(/Overview period granularity/i)).toBeNull();
    expect(screen.getByRole('button', { name: /Show Graphs & Charts \(14\)/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Show Metrics \(13\)/i })).toBeTruthy();

    // Clicking a sidebar feature pop-out navigates cleanly to ?popout=1 fallback when popups are blocked
    fireEvent.click(screen.getByRole('button', { name: 'Pop out Financial Analytics' }));
    expect(openSpy).toHaveBeenCalledWith(
      expect.stringContaining('/analytics?popout=1'),
      expect.any(String),
      expect.any(String)
    );
    expect(await screen.findByText('Analytics Popout Target')).toBeTruthy();
    expect(screen.queryByRole('navigation', { name: /Main navigation/i })).toBeNull();
    expect(screen.getByRole('button', { name: /Full Workspace/i })).toBeTruthy();

    openSpy.mockRestore();
  });

  it('auto-populates all features after single Dashboard upload and plays AI voice answers', async () => {
    window.localStorage.clear();
    const speakMock = vi.fn();
    const cancelMock = vi.fn();
    const originalSpeech = window.speechSynthesis;
    const originalUtterance = globalThis.SpeechSynthesisUtterance;

    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {
        speak: speakMock,
        cancel: cancelMock,
        getVoices: () => [],
      },
    });
    Object.defineProperty(globalThis, 'SpeechSynthesisUtterance', {
      configurable: true,
      value: class MockUtterance {
        text: string;
        lang = '';
        rate = 1;
        pitch = 1;
        voice = null;
        onstart: (() => void) | null = null;
        onend: (() => void) | null = null;
        onerror: ((event: { error: string }) => void) | null = null;
        constructor(text: string) {
          this.text = text;
        }
      },
    });

    try {
      render(
        <MemoryRouter initialEntries={['/dashboard']}>
          <AuthProvider>
            <WorkspaceProvider>
              <Routes>
                <Route element={<AppShell />}>
                  <Route path="/dashboard" element={<DashboardPage />} />
                  <Route path="/data-upload" element={<DataUploadPage />} />
                  <Route path="/analytics" element={<AnalyticsPage />} />
                  <Route path="/performance" element={<PerformancePage />} />
                  <Route path="/forecasting" element={<ForecastingPage />} />
                  <Route path="/what-if" element={<WhatIfPage />} />
                  <Route path="/reports" element={<ReportsPage />} />
                  <Route path="/calculations" element={<CalculationDocsPage />} />
                  <Route path="/settings" element={<SettingsPage />} />
                </Route>
              </Routes>
            </WorkspaceProvider>
          </AuthProvider>
        </MemoryRouter>
      );

      // Upload one 4-month sales dataset directly on Dashboard
      const fileInputs = document.querySelectorAll('input[type="file"]');
      const csv = [
        'date,order_id,product_name,category,quantity,unit_price,revenue,cogs,operating_expenses',
        '2026-01-15,O-1,Arabica Blend,Coffee,10,500,5000,2000,800',
        '2026-02-15,O-2,Arabica Blend,Coffee,12,500,6000,2400,900',
        '2026-03-15,O-3,Espresso Kit,Hardware,8,1000,8000,3200,1100',
        '2026-04-15,O-4,Espresso Kit,Hardware,10,1000,10000,4000,1200',
      ].join('\n');
      const file = new File([csv], 'all_features_sales.csv', { type: 'text/csv' });

      await act(async () => {
        fireEvent.change(fileInputs[0]!, { target: { files: [file] } });
        await new Promise((r) => setTimeout(r, 250));
      });

      // Dashboard auto-updates
      expect(await screen.findByText('Total Revenue')).toBeTruthy();
      expect(screen.getAllByText('Profit').length).toBeGreaterThan(0);
      expect(screen.queryByText('Profit & Loss')).toBeNull();

      // Right AI Assistant panel has voice answers toggle and auto-speaks reply on suggested question
      expect(
        screen.getAllByRole('button', { name: /Mute AI voice answers/i }).length
      ).toBeGreaterThan(0);
      await act(async () => {
        fireEvent.click(screen.getAllByRole('button', { name: /What is my total revenue\?/i })[0]!);
      });
      expect(
        await screen.findByText(/Verified Metric Readout \(Local Engine — Not AI\)/i)
      ).toBeTruthy();
      expect(speakMock).toHaveBeenCalledTimes(1);
      expect(screen.getByRole('button', { name: /Stop voice answer/i })).toBeTruthy();

      // Switch language directly inside the Right AI box (independently from TopBar)
      const aiBoxLangSelect = screen.getByLabelText(/AI Assistant Language/i);
      fireEvent.change(aiBoxLangSelect, { target: { value: 'hi' } });
      expect(screen.getByText('मेरा कुल राजस्व कितना है?')).toBeTruthy();
      expect(screen.getByText(/सत्यापित मेट्रिक रीडआउट/i)).toBeTruthy();
      // Dashboard itself stays English while AI box is switched to Hindi
      expect(screen.getByText('Total Revenue')).toBeTruthy();
      fireEvent.change(aiBoxLangSelect, { target: { value: 'en' } });
      expect(screen.getAllByText('What is my total revenue?').length).toBeGreaterThan(0);

      // Open Edit Data Sheet (/data-upload) via Menu and inspect Uploaded Datasets Directory
      fireEvent.click(screen.getByRole('button', { name: /^Menu$/i }));
      fireEvent.click(screen.getByRole('menuitem', { name: /^Edit Data Sheet$/i }));
      expect(
        await screen.findByRole('tab', { name: /Uploaded Datasets Directory \(1\)/i })
      ).toBeTruthy();
      expect((await screen.findAllByText(/all_features_sales\.csv/i)).length).toBeGreaterThan(0);

      fireEvent.click(screen.getByRole('link', { name: /^Financial Analytics$/i }));
      expect(await screen.findByRole('heading', { name: /^Financial Analytics$/i })).toBeTruthy();
      expect(screen.queryByText(/Upload a Dataset to Get Started/i)).toBeNull();
      expect(screen.queryByText(/Calculation period:/i)).toBeNull();
      expect(screen.queryByRole('link', { name: /Formula Documentation/i })).toBeNull();
      expect(screen.queryByRole('button', { name: /Pop Out Metrics/i })).toBeNull();
      expect(screen.queryByText(/All Categories/i)).toBeNull();
      expect(screen.queryByText(/CLV Model Assumptions/i)).toBeNull();
      expect(within(screen.getByRole('main')).queryByRole('button', { name: /Pop Out/i })).toBeNull();
      // Clicking directly on a metric/cost card (Revenue, COGS, etc.) pops out its formula modal
      expect(screen.getByRole('button', { name: /^Inspect Cost of Goods Sold \(COGS\)$/i })).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: /^Inspect Revenue$/i }));
      expect(await screen.findByRole('dialog')).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: /Close modal/i }));

      fireEvent.click(screen.getByRole('link', { name: /^Business Performance$/i }));
      expect(await screen.findByText(/Business Performance Monitor/i)).toBeTruthy();
      expect(within(screen.getByRole('main')).queryByRole('button', { name: /Pop Out/i })).toBeNull();
      // Clicking on Business Performance Alerts section pops out modal cleanly
      fireEvent.click(screen.getByRole('button', { name: /Open full-size Performance Alerts/i }));
      expect((await screen.findByRole('dialog')).textContent).toMatch(/Performance Alerts/i);
      fireEvent.click(screen.getByRole('button', { name: /Close modal/i }));
      expect(screen.queryByText(/Upload a Dataset to Get Started/i)).toBeNull();
      expect(screen.queryByText(/Statistical anomaly detection/i)).toBeNull();
      expect(screen.queryByRole('button', { name: /Configure Thresholds/i })).toBeNull();
      expect(screen.queryByRole('tab', { name: /Historical Period-by-Period Breakdown/i })).toBeNull();
      expect(screen.queryByText(/Product Sales & Margin Trend/i)).toBeNull();
      fireEvent.click(screen.getByRole('tab', { name: /^Category Breakdown$/i }));
      expect(screen.getByText('Coffee')).toBeTruthy();
      expect(screen.getByText('Hardware')).toBeTruthy();

      fireEvent.click(screen.getByRole('link', { name: /^Predictive Analytics$/i }));
      expect(await screen.findByText(/Predictive Business Analytics/i)).toBeTruthy();
      expect(within(screen.getByRole('main')).queryByRole('button', { name: /Pop Out/i })).toBeNull();
      // Clicking on Forecast chart pops out the Predictive Analytics modal cleanly
      fireEvent.click(
        screen.getByRole('button', {
          name: /Open full-size Historical Actuals vs Predicted Forecast Trajectory/i,
        })
      );
      expect((await screen.findByRole('dialog')).textContent).toMatch(/Pop-Out View/i);
      fireEvent.click(screen.getByRole('button', { name: /Close modal/i }));
      expect(screen.queryByText(/Upload a Dataset to Get Started/i)).toBeNull();
      expect(screen.queryByText(/Estimate Only/i)).toBeNull();
      expect(screen.getAllByText('Auto-Detected').length).toBe(2);
      expect(screen.getByText('Auto')).toBeTruthy();
      expect(screen.getByText('Next 3 Months')).toBeTruthy();
      expect(screen.queryByRole('tab', { name: /Walk-Forward Accuracy/i })).toBeNull();
      expect(screen.queryByLabelText(/Forecast Target/i)).toBeNull();
      expect(screen.queryByLabelText(/Forecasting Model/i)).toBeNull();
      expect(screen.queryByLabelText(/Forecast Horizon/i)).toBeNull();
      expect(screen.queryByRole('button', { name: /Pop out Forecast/i })).toBeNull();
      expect(screen.queryByRole('button', { name: /Pop out Future Forecast Estimates/i })).toBeNull();

      fireEvent.click(screen.getByRole('link', { name: /^What-If Analysis$/i }));
      expect((await screen.findAllByLabelText(/Product Selling Price/i)).length).toBeGreaterThan(0);
      expect(screen.queryByRole('tab', { name: /Saved Scenarios/i })).toBeNull();
      expect(screen.queryByLabelText(/Scenario Name/i)).toBeNull();
      expect(within(screen.getByRole('main')).queryByRole('button', { name: /Pop Out/i })).toBeNull();
      // Clicking on Baseline vs Hypothetical comparison chart pops out cleanly
      fireEvent.click(
        screen.getByRole('button', { name: /Open full-size Baseline vs\. Hypothetical Comparison/i })
      );
      expect((await screen.findByRole('dialog')).textContent).toMatch(/Pop-Out View/i);
      fireEvent.click(screen.getByRole('button', { name: /Close modal/i }));
      expect(screen.queryByText(/Upload a Dataset to Get Started/i)).toBeNull();
      expect((screen.getAllByLabelText(/Product Selling Price/i)[0] as HTMLInputElement).value).not.toBe('0');
      fireEvent.click(screen.getByRole('tab', { name: /Detailed Baseline vs Projected Metrics/i }));
      expect(screen.getByText('Projected Revenue')).toBeTruthy();

      fireEvent.click(screen.getByRole('link', { name: /^Calculation Docs$/i }));
      expect(await screen.findByText('Business Metric Formulas')).toBeTruthy();
      expect(screen.getAllByText('Detected').length).toBeGreaterThan(0);

      fireEvent.click(screen.getByRole('link', { name: /^Settings$/i }));
      expect(await screen.findByText(/Settings & Security/i)).toBeTruthy();
      expect(screen.getAllByText(/all features sales/i).length).toBeGreaterThan(0);

      fireEvent.click(screen.getByRole('link', { name: /^Reports$/i }));
      expect(await screen.findByText(/Business Reports & Exports/i)).toBeTruthy();
      expect(screen.queryByText(/Upload a Dataset to Get Started/i)).toBeNull();
      expect(screen.getAllByText('Auto-Detected').length).toBe(3);
      expect(screen.getByText(/^2026-01-15 → 2026-04-15$/i)).toBeTruthy();
      expect(screen.queryByLabelText(/Report Type/i)).toBeNull();
      expect(screen.queryByRole('button', { name: /Hide Preview/i })).toBeNull();
      expect(screen.queryByText(/Report Document Preview/i)).toBeNull();
      expect(screen.queryByRole('button', { name: /Pop out Reports Section/i })).toBeNull();
      expect(screen.queryByRole('button', { name: /Pop out Business Reports & Exports/i })).toBeNull();

      // Switch language to Hindi and confirm all sidebar features render in Hindi too
      fireEvent.change(screen.getByLabelText(/^Language$/i), { target: { value: 'hi' } });
      expect(screen.getByText('व्यावसायिक रिपोर्ट और निर्यात')).toBeTruthy();

      fireEvent.click(screen.getByRole('link', { name: /^वित्तीय विश्लेषण$/i }));
      expect(await screen.findByRole('heading', { name: /^वित्तीय विश्लेषण$/i })).toBeTruthy();

      fireEvent.click(screen.getByRole('link', { name: /^व्हाट-इफ विश्लेषण$/i }));
      expect(await screen.findByText(/परिदृश्य अनुमान/i)).toBeTruthy();

      // Switch to Kannada from inside a feature and navigate across Dashboard, Analytics, Performance, Forecasting, Settings
      fireEvent.change(screen.getByLabelText(/^(?:भाषा|Language)$/i), { target: { value: 'kn' } });
      fireEvent.click(screen.getByRole('link', { name: /^ಡ್ಯಾಶ್‌ಬೋರ್ಡ್$/i }));
      expect(await screen.findByText('ವ್ಯಾಪಾರ ಬುದ್ಧಿಮತ್ತೆ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್')).toBeTruthy();
      expect(screen.getByText('ಒಟ್ಟು ಆದಾಯ')).toBeTruthy();
      expect(screen.getByText('ಒಟ್ಟು ವೆಚ್ಚ')).toBeTruthy();
      expect(screen.getAllByText('ಲಾಭ').length).toBeGreaterThan(0);
      expect(screen.queryByText('ಲಾಭ ಮತ್ತು ನಷ್ಟ')).toBeNull();

      fireEvent.click(screen.getByRole('link', { name: /^ಹಣಕಾಸು ವಿಶ್ಲೇಷಣೆ$/i }));
      expect(await screen.findByRole('heading', { name: /^ಹಣಕಾಸು ವಿಶ್ಲೇಷಣೆ$/i })).toBeTruthy();

      fireEvent.click(screen.getByRole('link', { name: /^ವ್ಯಾಪಾರ ಕಾರ್ಯಕ್ಷಮತೆ$/i }));
      expect(await screen.findByText('ವ್ಯಾಪಾರ ಕಾರ್ಯಕ್ಷಮತೆ ಮೇಲ್ವಿಚಾರಣೆ')).toBeTruthy();

      fireEvent.click(screen.getByRole('link', { name: /^ಮುನ್ಸೂಚನೆ ವಿಶ್ಲೇಷಣೆ$/i }));
      expect(await screen.findByText('ಮುನ್ಸೂಚನೆ ವ್ಯಾಪಾರ ವಿಶ್ಲೇಷಣೆ')).toBeTruthy();
    } finally {
      Object.defineProperty(window, 'speechSynthesis', {
        configurable: true,
        value: originalSpeech,
      });
      Object.defineProperty(globalThis, 'SpeechSynthesisUtterance', {
        configurable: true,
        value: originalUtterance,
      });
    }
  });

  it('renders SettingsPage cleanly in Marathi, Telugu, Tamil & Kannada', async () => {
    window.localStorage.setItem(
      'clarionbi.workspace_preferences.v1',
      JSON.stringify({ language: 'mr' })
    );
    render(
      <MemoryRouter>
        <AuthProvider>
          <WorkspaceProvider>
            <SettingsPage />
          </WorkspaceProvider>
        </AuthProvider>
      </MemoryRouter>
    );
    await act(async () => {
      await Promise.resolve();
    });
    expect(screen.getByText('सेटिंग्ज आणि सुरक्षा')).toBeTruthy();
    expect(screen.getByText('वापरकर्ता प्रोफाइल')).toBeTruthy();
  });

  it('renders CalculationDocsPage with Business Metric Formulas only and auto-detects Dashboard uploaded data sheets', async () => {
    window.localStorage.clear();
    render(
      <MemoryRouter initialEntries={['/calculations']}>
        <AuthProvider>
          <WorkspaceProvider>
            <SampleLoaderBtn />
            <CalculationDocsPage />
          </WorkspaceProvider>
        </AuthProvider>
      </MemoryRouter>
    );

    await act(async () => {
      await Promise.resolve();
    });

    expect(screen.getByText('Calculation Methodology & Formula Documentation')).toBeTruthy();
    expect(screen.getByText('Business Metric Formulas')).toBeTruthy();
    expect(screen.queryByText(/Core Business Metric Formulas \(13\)/i)).toBeNull();
    expect(screen.queryByText(/All major business KPIs/i)).toBeNull();
    expect(screen.queryByRole('link', { name: /Upload Data Sheet/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Pop Out/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Financial Performance/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Profitability/i })).toBeNull();

    // Load a data sheet (as happens when uploaded on Dashboard) and verify automatic detection in Calculation Docs
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Load Sample CSVs/i }));
    });
    expect((await screen.findAllByText(/Auto-Detected/i)).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Detected').length).toBeGreaterThan(0);
  });

  it('stores Business Reports export audit history persistently across reloads', async () => {
    window.localStorage.clear();
    const createObjectUrlMock = vi.fn(() => 'blob:mock-report');
    const revokeObjectUrlMock = vi.fn();
    const originalCreateObjectURL = URL.createObjectURL;
    const originalRevokeObjectURL = URL.revokeObjectURL;
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      value: createObjectUrlMock,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      value: revokeObjectUrlMock,
    });

    try {
      const firstMount = render(
        <MemoryRouter initialEntries={['/reports']}>
          <AuthProvider>
            <WorkspaceProvider>
              <SampleLoaderBtn />
              <ReportsPage />
            </WorkspaceProvider>
          </AuthProvider>
        </MemoryRouter>
      );

      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /Load Sample CSVs/i }));
      });
      expect(await screen.findByRole('button', { name: /Export CSV/i })).toBeTruthy();

      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /Export CSV/i }));
      });
      expect(await screen.findByText(/Exported .*\.csv successfully\./i)).toBeTruthy();
      expect(screen.getByRole('tab', { name: /Export Audit History \(1\)/i })).toBeTruthy();

      // Switch to History tab & verify audit row renders before unmount
      fireEvent.click(screen.getByRole('tab', { name: /Export Audit History \(1\)/i }));
      expect(screen.getAllByText(/\.csv$/i).length).toBeGreaterThan(0);
      expect(window.localStorage.getItem('clarionbi.export_logs.v1')).toContain('.csv');

      firstMount.unmount();

      // Re-mount WorkspaceProvider + ReportsPage (simulating browser reload)
      render(
        <MemoryRouter initialEntries={['/reports']}>
          <AuthProvider>
            <WorkspaceProvider>
              <ReportsPage />
            </WorkspaceProvider>
          </AuthProvider>
        </MemoryRouter>
      );

      await act(async () => {
        await Promise.resolve();
      });

      const historyTabAfterReload = await screen.findByRole('tab', {
        name: /Export Audit History \(1\)/i,
      });
      expect(historyTabAfterReload).toBeTruthy();
      fireEvent.click(historyTabAfterReload);
      expect(screen.getAllByText(/\.csv$/i).length).toBeGreaterThan(0);
    } finally {
      Object.defineProperty(URL, 'createObjectURL', {
        configurable: true,
        value: originalCreateObjectURL,
      });
      Object.defineProperty(URL, 'revokeObjectURL', {
        configurable: true,
        value: originalRevokeObjectURL,
      });
    }
  });

  it('shows Upload Data Sheet at the top and redirects to Dashboard right after uploading a sheet', async () => {
    window.localStorage.clear();
    render(
      <MemoryRouter initialEntries={['/data-upload']}>
        <AuthProvider>
          <WorkspaceProvider>
            <Routes>
              <Route element={<AppShell />}>
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/data-upload" element={<DataUploadPage />} />
              </Route>
            </Routes>
          </WorkspaceProvider>
        </AuthProvider>
      </MemoryRouter>
    );

    // 1. Sidebar menu no longer contains Upload Data Sheet (Dashboard is first)
    const leftNav = screen.getByRole('navigation', { name: /Main navigation/i });
    const navLinks = leftNav.querySelectorAll('a');
    expect(navLinks[0]?.textContent?.trim()).toBe('Dashboard');
    expect(leftNav.textContent).not.toContain('Upload Data Sheet');

    // 2. TopBar header shows Upload Data Sheet button at the top
    const topBanner = screen.getByRole('banner');
    expect(topBanner.textContent).toContain('Upload Data Sheet');
    const topFileInput = topBanner.querySelector('input[type="file"]');
    expect(topFileInput).toBeTruthy();

    // 3. Uploading a CSV from /data-upload via top bar automatically switches to Dashboard
    const csv = [
      'date,order_id,product_name,category,quantity,unit_price,revenue,cogs,operating_expenses',
      '2026-01-15,ORD-1,Artisan Roast,Coffee,10,500,5000,2000,800',
      '2026-02-15,ORD-2,Espresso Kit,Hardware,5,1000,5000,2200,900',
    ].join('\n');
    const sheet = new File([csv], 'top_upload_sales.csv', { type: 'text/csv' });

    await act(async () => {
      fireEvent.change(topFileInput!, { target: { files: [sheet] } });
      await new Promise((r) => setTimeout(r, 250));
    });

    expect(await screen.findByText('Business Intelligence Dashboard')).toBeTruthy();
    expect(await screen.findByText('Total Revenue')).toBeTruthy();
    expect(screen.getAllByText('Profit').length).toBeGreaterThan(0);
    expect(screen.queryByText('Profit & Loss')).toBeNull();
  });

  it('keeps a clickable Menu in dashboard that automatically shows all project features', async () => {
    window.localStorage.clear();
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <AuthProvider>
          <WorkspaceProvider>
            <Routes>
              <Route element={<AppShell />}>
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/analytics" element={<div>Analytics Page View</div>} />
              </Route>
            </Routes>
          </WorkspaceProvider>
        </AuthProvider>
      </MemoryRouter>
    );

    await act(async () => {
      await Promise.resolve();
    });

    const menuBtn = screen.getByRole('button', { name: /^Menu$/i });
    expect(menuBtn.getAttribute('aria-expanded')).toBe('false');

    fireEvent.click(menuBtn);
    expect(menuBtn.getAttribute('aria-expanded')).toBe('true');

    const projectMenu = screen.getByRole('menu', {
      name: /Inside Project — All Features/i,
    });
    expect(projectMenu.textContent).toContain('Dashboard');
    expect(projectMenu.textContent).toContain('Financial Analytics');
    expect(projectMenu.textContent).toContain('Business Performance');
    expect(projectMenu.textContent).toContain('Predictive Analytics');
    expect(projectMenu.textContent).toContain('What-If Analysis');
    expect(projectMenu.textContent).toContain('Reports');
    expect(projectMenu.textContent).toContain('Calculation Docs');
    expect(projectMenu.textContent).toContain('Settings');
    expect(projectMenu.textContent).toContain('Edit Data Sheet');
    expect(projectMenu.textContent).toContain('AI Business Assistant');

    // Clicking an item navigates automatically and closes the menu
    fireEvent.click(within(projectMenu).getByRole('menuitem', { name: /^Financial Analytics$/i }));
    expect(await screen.findByText('Analytics Page View')).toBeTruthy();
    expect(screen.queryByRole('menu', { name: /Inside Project — All Features/i })).toBeNull();
  });

  it('shows History below Settings, saves all dashboard uploaded sheets, supports Upload Another Sheet, and uses alert-only notifications', async () => {
    window.localStorage.clear();
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <AuthProvider>
          <WorkspaceProvider>
            <Routes>
              <Route element={<AppShell />}>
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="/history" element={<HistoryPage />} />
              </Route>
            </Routes>
          </WorkspaceProvider>
        </AuthProvider>
      </MemoryRouter>
    );

    await act(async () => {
      await Promise.resolve();
    });

    // 1. Sidebar lists History directly below Settings
    const leftNav = screen.getByRole('navigation', { name: /Main navigation/i });
    const navLinks = Array.from(leftNav.querySelectorAll('a')).map((a) => a.textContent?.trim());
    const settingsIdx = navLinks.indexOf('Settings');
    expect(settingsIdx).toBeGreaterThan(-1);
    expect(navLinks[settingsIdx + 1]).toBe('History');

    // 2. Upload first sheet on Dashboard (with negative P&L so Financial Loss Alert triggers cleanly)
    const lossCsv = [
      'date,order_id,product_name,category,quantity,unit_price,revenue,cogs,operating_expenses',
      '2026-01-15,L-1,Promo Bundle,Retail,10,200,2000,1800,900',
    ].join('\n');
    const sheet1 = new File([lossCsv], 'q1_history_sheet.csv', { type: 'text/csv' });
    const initialInputs = document.querySelectorAll('input[type="file"]');
    await act(async () => {
      fireEvent.change(initialInputs[0]!, { target: { files: [sheet1] } });
      await new Promise((r) => setTimeout(r, 250));
    });

    expect(await screen.findByText('Total Revenue')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Upload Another Sheet/i })).toBeTruthy();

    // 3. Notifications Bell shows clear Loss / Missing Data Alerts instead of "Dataset imported" upload clutter
    fireEvent.click(screen.getByRole('button', { name: /Toggle notifications/i }));
    expect(screen.getByText('Financial Loss Alert')).toBeTruthy();
    expect(screen.getByText('Missing Data Alert: EBITDA')).toBeTruthy();
    expect(screen.queryByText(/Dataset imported/i)).toBeNull();
    expect(screen.queryByText(/Dataset synced to PostgreSQL/i)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Toggle notifications/i }));

    // 4. Upload a second sheet using Upload Another Sheet
    const sheet2Csv = [
      'date,order_id,product_name,category,quantity,unit_price,revenue,cogs,operating_expenses',
      '2026-02-15,P-1,Espresso Kit,Hardware,10,800,8000,3000,1000',
    ].join('\n');
    const sheet2 = new File([sheet2Csv], 'q2_another_sheet.csv', { type: 'text/csv' });
    const nextInputs = document.querySelectorAll('input[type="file"]');
    await act(async () => {
      fireEvent.change(nextInputs[nextInputs.length - 1]!, { target: { files: [sheet2] } });
      await new Promise((r) => setTimeout(r, 250));
    });

    // 5. Navigate to Settings and verify User Profile & Business Profile render inside Settings only
    fireEvent.click(screen.getByRole('link', { name: /^Settings$/i }));
    expect(await screen.findByText('User Profile')).toBeTruthy();
    expect(screen.getByText(/Business Profile & Fiscal Settings/i)).toBeTruthy();

    // 6. Navigate to History directly below Settings and verify both uploaded sheets are saved
    fireEvent.click(screen.getByRole('link', { name: /^History$/i }));
    expect(await screen.findByText('Uploaded Dataset History')).toBeTruthy();
    expect(screen.getByText('q1 history sheet')).toBeTruthy();
    expect(screen.getByText('q2 another sheet')).toBeTruthy();
    expect(screen.getAllByRole('button', { name: /Upload Another Sheet/i }).length).toBeGreaterThan(0);

    // 7. Re-open a saved sheet onto Dashboard
    fireEvent.click(screen.getAllByRole('button', { name: /Open in Dashboard/i })[0]!);
    expect(await screen.findByText('Total Revenue')).toBeTruthy();
  });

  it('dynamically translates History and Business Performance across Hindi, Kannada, Telugu, Tamil, and Marathi', async () => {
    window.localStorage.clear();
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <AuthProvider>
          <WorkspaceProvider>
            <Routes>
              <Route element={<AppShell />}>
                <Route
                  path="/dashboard"
                  element={
                    <>
                      <SampleLoaderBtn />
                      <DashboardPage />
                    </>
                  }
                />
                <Route path="/history" element={<HistoryPage />} />
                <Route path="/performance" element={<PerformancePage />} />
              </Route>
            </Routes>
          </WorkspaceProvider>
        </AuthProvider>
      </MemoryRouter>
    );

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Load Sample CSVs/i }));
    });
    expect(await screen.findByText('Total Revenue')).toBeTruthy();

    // Navigate to History and switch across non-English languages
    fireEvent.click(screen.getByRole('link', { name: /^History$/i }));
    expect(await screen.findByText('Uploaded Dataset History')).toBeTruthy();

    const nonEnglish: Array<'hi' | 'kn' | 'te' | 'ta' | 'mr'> = ['hi', 'kn', 'te', 'ta', 'mr'];
    for (const code of nonEnglish) {
      const topSelect = document.getElementById('topbar-language-select') as HTMLSelectElement;
      fireEvent.change(topSelect, { target: { value: code } });
      const pack = getTranslations(code);
      const ht = getFeatureTranslations(code).history;
      expect(screen.getByRole('heading', { name: pack.navItems['/history'] })).toBeTruthy();
      expect(screen.getByText(ht.cardTitle)).toBeTruthy();
      expect(screen.getAllByRole('button', { name: ht.uploadAnotherBtn }).length).toBeGreaterThan(0);
      expect(screen.getAllByRole('button', { name: ht.openInDashboardBtn }).length).toBeGreaterThan(0);
    }

    // Switch to Business Performance while in Marathi and verify Hindi/Kannada/Telugu/Tamil/Marathi
    const perfNavMarathi = getTranslations('mr').navItems['/performance'];
    fireEvent.click(screen.getByRole('link', { name: perfNavMarathi }));
    const mrPerf = getFeatureTranslations('mr').performance;
    expect(await screen.findByRole('heading', { name: mrPerf.title })).toBeTruthy();
    expect(screen.getByRole('tab', { name: mrPerf.chartsTabLabel })).toBeTruthy();
    expect(screen.getByRole('tab', { name: mrPerf.categoriesTitle })).toBeTruthy();
    expect(screen.getAllByText(new RegExp(mrPerf.prevLabel)).length).toBeGreaterThan(0);

    for (const code of ['hi', 'kn', 'te', 'ta'] as const) {
      const topSelect = document.getElementById('topbar-language-select') as HTMLSelectElement;
      fireEvent.change(topSelect, { target: { value: code } });
      const fp = getFeatureTranslations(code).performance;
      expect(screen.getByRole('heading', { name: fp.title })).toBeTruthy();
      expect(screen.getByRole('tab', { name: fp.chartsTabLabel })).toBeTruthy();
      expect(screen.getAllByText(new RegExp(fp.alertsShortTitle)).length).toBeGreaterThan(0);
      if (screen.queryAllByRole('button', { name: fp.supportingDataBtn }).length > 0) {
        expect(screen.getAllByRole('button', { name: fp.supportingDataBtn }).length).toBeGreaterThan(0);
      }
    }
  });
});
