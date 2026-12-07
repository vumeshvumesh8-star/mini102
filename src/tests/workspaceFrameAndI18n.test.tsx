import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppShell } from '@/components/layout';
import { AuthProvider } from '@/context/AuthContext';
import { useWorkspace } from '@/context/useWorkspace';
import { ALL_USER_DATASETS_ID, WorkspaceProvider } from '@/context/WorkspaceContext';
import { getTranslations, SUPPORTED_LANGUAGES, SUPPORTED_THEMES } from '@/i18n/translations';
import { DashboardPage } from '@/pages/DashboardPage';
import { LoginPage } from '@/pages/LoginPage';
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

describe('Reference Dashboard, 7 Languages (incl. Kannada), Dark Theme, Right AI & Left Logout', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });
  it('provides complete translations across all 7 configured languages including Kannada', () => {
    expect(SUPPORTED_LANGUAGES.map((l) => l.code)).toEqual([
      'en',
      'hi',
      'kn',
      'ta',
      'te',
      'es',
      'fr',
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
    }
    expect(SUPPORTED_THEMES.map((t) => t.id)).toEqual([
      'dark',
      'light',
      'ocean',
      'emerald',
      'sunset',
    ]);
    expect(getTranslations('kn').navItems['/dashboard']).toBe('ಡ್ಯಾಶ್‌ಬೋರ್ಡ್');
    expect(getTranslations('kn').dashboard.title).toBe('ವ್ಯಾಪಾರ ಬುದ್ಧಿಮತ್ತೆ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್');
  });

  it('switches language to Kannada & Hindi and toggles Dark/Light theme from LoginPage', () => {
    render(
      <MemoryRouter initialEntries={['/login']}>
        <AuthProvider>
          <WorkspaceProvider>
            <LoginPage />
          </WorkspaceProvider>
        </AuthProvider>
      </MemoryRouter>
    );

    expect(screen.getByText('Sign in to your workspace')).toBeTruthy();

    // Switch language to Kannada
    const langSelect = screen.getByLabelText(/Language/i);
    fireEvent.change(langSelect, { target: { value: 'kn' } });
    expect(screen.getByText('ನಿಮ್ಮ ಕಾರ್ಯಕ್ಷೇತ್ರಕ್ಕೆ ಸೈನ್ ಇನ್ ಮಾಡಿ')).toBeTruthy();

    // Restore English & toggle Light/Dark theme cleanly
    fireEvent.change(screen.getByLabelText(/ಭಾಷೆ|Language/i), { target: { value: 'en' } });
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: /Light/i }));
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: /Dark/i }));
    expect(document.documentElement.classList.contains('dark')).toBe(true);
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

    // Load CSV datasets and verify Reference Overview + Circular Donut + Key Metrics + Recent Insights
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Load Sample CSVs/i }));
    });
    expect(await screen.findByText('Business Performance Overview')).toBeTruthy();
    expect(screen.getByText('Key Metrics (25 Business Metrics)')).toBeTruthy();
    expect(screen.getByText('Recent Insights')).toBeTruthy();
    expect(screen.getByText('Financial Split Circle')).toBeTruthy();
    expect(screen.getByText('Profitability Circle Rings')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Pop out Financial Split Circle/i }));
    expect(screen.getByRole('dialog').textContent).toMatch(/Financial Split Circle — Pop-Out View/i);

    // Close popout modal cleanly
    fireEvent.click(screen.getByRole('button', { name: /Close modal/i }));

    // Test multi-theme switcher across new themes (ocean, emerald, sunset, light, dark)
    const themeSelect = screen.getByLabelText(/Theme/i);
    fireEvent.change(themeSelect, { target: { value: 'ocean' } });
    expect(document.documentElement.getAttribute('data-theme')).toBe('ocean');
    expect(document.documentElement.classList.contains('dark')).toBe(true);

    fireEvent.change(themeSelect, { target: { value: 'emerald' } });
    expect(document.documentElement.getAttribute('data-theme')).toBe('emerald');

    fireEvent.change(themeSelect, { target: { value: 'sunset' } });
    expect(document.documentElement.getAttribute('data-theme')).toBe('sunset');

    fireEvent.change(themeSelect, { target: { value: 'light' } });
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);

    fireEvent.change(themeSelect, { target: { value: 'dark' } });

    // Switch dashboard language to Kannada inside AppShell and verify Dashboard & AI Panel translate
    const langSelect = screen.getByLabelText(/Language/i);
    fireEvent.change(langSelect, { target: { value: 'kn' } });
    expect(screen.getByText('ವ್ಯಾಪಾರ ಬುದ್ಧಿಮತ್ತೆ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್')).toBeTruthy();
    expect(screen.getAllByText('ಒಟ್ಟು ಆದಾಯ').length).toBeGreaterThan(0);
    expect(screen.getByText('ಪ್ರಮುಖ ಮೆಟ್ರಿಕ್‌ಗಳು (25 ವ್ಯಾಪಾರ ಮೆಟ್ರಿಕ್‌ಗಳು)')).toBeTruthy();
    expect(screen.getByText('ನನ್ನ ಒಟ್ಟು ಆದಾಯ ಎಷ್ಟು?')).toBeTruthy();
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
    await screen.findByText('Business Performance Overview');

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

    // Stays on Dashboard (did NOT navigate to /data-upload) and immediately displays live overview + 25 metrics
    expect(screen.queryByText('Data Upload Route')).toBeNull();
    expect(await screen.findByText('Business Performance Overview')).toBeTruthy();
    expect(screen.getByText('Key Metrics (25 Business Metrics)')).toBeTruthy();
    expect(screen.getAllByText(/₹11,000/).length).toBeGreaterThan(0);

    // Left sidebar no longer includes AI Business Assistant link, while Right AI panel has Mic button
    const leftNav = screen.getByRole('navigation', { name: /Main navigation/i });
    expect(leftNav.textContent).not.toMatch(/AI Business Assistant/i);
    expect(screen.getByRole('button', { name: /Start voice microphone/i })).toBeTruthy();

    // Switching from INR to USD converts ₹11,000 -> $127.9 (at default rate 86)
    fireEvent.click(screen.getByRole('button', { name: /\$ USD/i }));
    expect(screen.getAllByText(/\$127\.9|\$128/).length).toBeGreaterThan(0);
    expect(screen.getByLabelText(/USD to INR rate/i)).toBeTruthy();
  });
});
