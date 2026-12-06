import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '@/context/AuthContext';
import { WorkspaceProvider } from '@/context/WorkspaceContext';
import {
  formatDisplayDate,
  formatFiscalYearWindow,
  formatMetricValue,
} from '@/lib/formatters';
import { sanitizePublicErrorMessage } from '@/lib/security/errorSanitizer';
import { SettingsPage } from '@/pages/SettingsPage';
import {
  fetchBusinessDatasetsFromDb,
  renameDatasetInDb,
  updateUserProfileInDb,
} from '@/services/supabaseService';
import {
  businessSettingsSchema,
  MAX_CSV_FILE_BYTES,
  sanitizeCsvCell,
  sanitizePlainText,
  userProfileSettingsSchema,
  validateUploadFileSecurity,
} from '@/validation/inputSanitizer';

function collectSourceFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (entry === 'tests' || entry === 'node_modules') continue;
    const st = statSync(full);
    if (st.isDirectory()) {
      results.push(...collectSourceFiles(full));
    } else if (full.endsWith('.ts') || full.endsWith('.tsx')) {
      results.push(full);
    }
  }
  return results;
}

describe('Stage 12: Security, RLS Audit, Input Sanitization & Settings', () => {
  it('contains zero exposed server secrets or LLM/service-role keys in client source code', () => {
    const srcRoot = resolve(process.cwd(), 'src');
    const files = collectSourceFiles(srcRoot);
    expect(files.length).toBeGreaterThan(20);

    const forbiddenPatterns = [
      /VITE_SUPABASE_SERVICE_ROLE/,
      /VITE_LLM_API_KEY/,
      /VITE_OPENAI_API_KEY/,
      /VITE_GEMINI_API_KEY/,
      /\bAIza[0-9A-Za-z_-]{30,}\b/,
      /\bsk-proj-[0-9A-Za-z_-]{20,}\b/,
    ];

    for (const file of files) {
      const content = readFileSync(file, 'utf8');
      for (const pattern of forbiddenPatterns) {
        expect(content, `Unexpected secret pattern ${pattern} in ${file}`).not.toMatch(pattern);
      }
    }
  });

  it('enforces RLS and auth.uid() ownership policies on every table created in supabase/migrations', () => {
    const migrationsDir = resolve(process.cwd(), 'supabase', 'migrations');
    const sqlFiles = readdirSync(migrationsDir)
      .filter((f) => f.endsWith('.sql'))
      .sort()
      .map((f) => readFileSync(join(migrationsDir, f), 'utf8'))
      .join('\n');

    const createdTables = Array.from(
      sqlFiles.matchAll(/CREATE TABLE IF NOT EXISTS public\.([a-z0-9_]+)/gi),
      (m) => m[1]
    );
    expect(createdTables.length).toBe(19);

    for (const table of createdTables) {
      const rlsRegex = new RegExp(
        `ALTER TABLE public\\.${table} ENABLE ROW LEVEL SECURITY;`,
        'i'
      );
      expect(sqlFiles, `Missing ENABLE ROW LEVEL SECURITY on ${table}`).toMatch(rlsRegex);

      const policyRegex = new RegExp(`ON public\\.${table}\\s+FOR`, 'i');
      expect(sqlFiles, `Missing RLS CREATE POLICY on ${table}`).toMatch(policyRegex);
    }

    expect(sqlFiles).toContain('b.owner_id = auth.uid()');
    expect(sqlFiles).toContain('CREATE OR REPLACE FUNCTION public.check_ai_rate_limit');
  });

  it('enforces server-side JWT verification, payload bounds, and rate limits in ai-assistant Edge Function', () => {
    const edgePath = resolve(process.cwd(), 'supabase', 'functions', 'ai-assistant', 'index.ts');
    const edgeCode = readFileSync(edgePath, 'utf8');

    expect(edgeCode).toContain('userClient.auth.getUser()');
    expect(edgeCode).toContain("userClient.rpc('check_ai_rate_limit'");
    expect(edgeCode).toContain('429');
    expect(edgeCode).toContain('Retry-After');
    expect(edgeCode).toContain('MAX_BODY_BYTES');
    expect(edgeCode).toContain("Deno.env.get('LLM_API_KEY')");
    expect(edgeCode).toContain('ALLOWED_ORIGIN');
  });

  it('verifies production deployment config files (no seeded dev data, SPA security headers, JWT verified)', () => {
    const supabaseConfig = readFileSync(resolve(process.cwd(), 'supabase', 'config.toml'), 'utf8');
    expect(supabaseConfig).toContain('verify_jwt = true');
    expect(supabaseConfig).toContain('minimum_password_length = 8');
    expect(supabaseConfig).toContain('/reset-password');

    const vercelConfig = readFileSync(resolve(process.cwd(), 'vercel.json'), 'utf8');
    expect(vercelConfig).toContain('X-Frame-Options');
    expect(vercelConfig).toContain('X-Content-Type-Options');
    expect(vercelConfig).toContain('/index.html');

    const envProdExample = readFileSync(resolve(process.cwd(), '.env.production.example'), 'utf8');
    expect(envProdExample).toContain('VITE_APP_ENV="production"');
    expect(envProdExample).not.toMatch(/^VITE_.*(SERVICE_ROLE|LLM_API_KEY|SECRET)/im);
  });

  it('validates uploaded CSV files, sanitizes CSV formula cells, and redacts sensitive errors', () => {
    expect(
      validateUploadFileSecurity({ name: 'sales.csv', size: 2048, type: 'text/csv' }).valid
    ).toBe(true);
    expect(
      validateUploadFileSecurity({ name: 'payload.exe', size: 1024, type: 'application/octet-stream' })
        .valid
    ).toBe(false);
    expect(
      validateUploadFileSecurity({ name: 'empty.csv', size: 0, type: 'text/csv' }).valid
    ).toBe(false);
    expect(
      validateUploadFileSecurity({
        name: 'huge.csv',
        size: MAX_CSV_FILE_BYTES + 1,
        type: 'text/csv',
      }).valid
    ).toBe(false);

    expect(sanitizeCsvCell("=cmd|'/C calc'!A0")).toBe("'=cmd|'/C calc'!A0");
    expect(sanitizeCsvCell('@SUM(1,1)')).toBe("'@SUM(1,1)");
    expect(sanitizeCsvCell('+cmd|test')).toBe("'+cmd|test");
    expect(sanitizeCsvCell('-2824')).toBe('-2824');
    expect(sanitizeCsvCell('+10.5%')).toBe('+10.5%');

    expect(sanitizePlainText('  Hello\u0000\u0007World  ')).toBe('Hello World');
    expect(
      sanitizePublicErrorMessage('Failed with Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.abc.xyz')
    ).not.toContain('eyJhbGci');
    expect(
      sanitizePublicErrorMessage('new row violates row-level security policy for table "datasets"')
    ).toMatch(/Access denied/i);
  });

  it('scopes DB dataset queries to business_id and sanitizes cross-user RLS failures', async () => {
    const eqSpy = vi.fn().mockReturnValue({
      order: vi.fn().mockResolvedValue({ data: [], error: null }),
    });
    const selectSpy = vi.fn().mockReturnValue({ eq: eqSpy });
    const mockClient = {
      from: vi.fn().mockReturnValue({
        select: selectSpy,
        update: vi.fn().mockReturnValue({
          eq: vi.fn().mockResolvedValue({
            error: {
              message: 'new row violates row-level security policy for table "datasets"',
            },
          }),
        }),
      }),
    };

    const datasets = await fetchBusinessDatasetsFromDb(
      'biz-owner-1',
      mockClient as unknown as Parameters<typeof fetchBusinessDatasetsFromDb>[1]
    );
    expect(datasets).toEqual([]);
    expect(eqSpy).toHaveBeenCalledWith('business_id', 'biz-owner-1');

    await expect(
      renameDatasetInDb(
        'other-user-dataset',
        'Hijacked',
        mockClient as unknown as Parameters<typeof renameDatasetInDb>[2]
      )
    ).rejects.toThrow(/Access denied/i);

    await expect(
      updateUserProfileInDb(
        'user-1',
        'A',
        mockClient as unknown as Parameters<typeof updateUserProfileInDb>[2]
      )
    ).rejects.toThrow(/at least 2 characters/i);
  });

  it('formats dates, fiscal years, and metric precision according to workspace settings', () => {
    expect(formatDisplayDate('2026-11-30', 'YYYY-MM-DD')).toBe('2026-11-30');
    expect(formatDisplayDate('2026-11-30', 'DD/MM/YYYY')).toBe('30/11/2026');
    expect(formatDisplayDate('2026-11-30', 'MM/DD/YYYY')).toBe('11/30/2026');
    expect(formatDisplayDate('2026-11-30', 'MMM DD, YYYY')).toBe('Nov 30, 2026');

    expect(formatFiscalYearWindow(1)).toBe('Jan – Dec');
    expect(formatFiscalYearWindow(4)).toBe('Apr – Mar');

    expect(
      formatMetricValue(125430, 'currency', 'USD', { compactNumbers: true, decimalPlaces: 1 })
    ).toBe('$125.4K');
    expect(formatMetricValue(50.37, 'percent', 'USD', { decimalPlaces: 2 })).toBe('50.37%');

    expect(userProfileSettingsSchema.safeParse({ fullName: '  ' }).success).toBe(false);
    expect(
      businessSettingsSchema.safeParse({
        businessName: 'Oakwood Goods',
        industry: 'Retail',
        currency: 'USD',
        fiscalYearStart: 13,
        dateFormat: 'YYYY-MM-DD',
      }).success
    ).toBe(false);
  });

  it('renders complete Stage 12 SettingsPage, validates forms, and uses confirmation dialogs', async () => {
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

    expect(screen.getByText('Settings & Security')).toBeTruthy();
    expect(screen.getByText('User Profile')).toBeTruthy();
    expect(screen.getByText(/Business Profile & Fiscal Settings/i)).toBeTruthy();
    expect(screen.getByText('Metric Display Preferences')).toBeTruthy();
    expect(screen.getByText('Notification Preferences')).toBeTruthy();
    expect(screen.getByText('AI Configuration Status')).toBeTruthy();
    expect(screen.getByText(/Security Verification & Limitations/i)).toBeTruthy();

    // Test accessible validation error on invalid 1-char user name
    const fullNameInput = screen.getByLabelText(/Full Name/i);
    fireEvent.change(fullNameInput, { target: { value: 'A' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Save User Profile/i }));
    });
    expect(screen.getByRole('alert').textContent).toMatch(/at least 2 characters/i);

    // Fix user name and save cleanly
    fireEvent.change(fullNameInput, { target: { value: 'Anita Sharma' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Save User Profile/i }));
    });
    expect(screen.getByText('User profile saved')).toBeTruthy();

    // Open confirmation dialog for Reset Preferences and confirm
    fireEvent.click(screen.getByRole('button', { name: /Reset Preferences/i }));
    expect(screen.getByRole('dialog').textContent).toMatch(
      /Reset Display & Notification Preferences\?/i
    );
    fireEvent.click(screen.getAllByRole('button', { name: /Reset Preferences/i })[1]);
    expect(screen.getByText(/Display & notification preferences reset/i)).toBeTruthy();
  });
});
