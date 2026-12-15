import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Globe, Moon, Palette, Sparkles, Sun } from 'lucide-react';
import { envConfig } from '@/config/env';
import { useOptionalWorkspace } from '@/context/useWorkspace';
import { getTranslations, SUPPORTED_LANGUAGES, SUPPORTED_THEMES } from '@/i18n/translations';
import type { LanguageCode, ThemeMode } from '@/types/bi';

export interface AuthLayoutProps {
  title: string;
  subtitle: string;
  maxWidth?: 'md' | 'lg';
  children: ReactNode;
}

/**
 * Centered authentication layout for /login, /register, /forgot-password,
 * /reset-password, and /connection-test routes with 6-language & Dark/Light toggle.
 */
export function AuthLayout({
  title,
  subtitle,
  maxWidth = 'md',
  children,
}: AuthLayoutProps) {
  const widthClass = maxWidth === 'lg' ? 'max-w-2xl' : 'max-w-md';
  const workspace = useOptionalWorkspace();
  const language = workspace?.workspacePreferences.language ?? 'en';
  const currentTheme = workspace?.workspacePreferences.theme ?? 'dark';
  const isDark = currentTheme !== 'light';
  const t = getTranslations(language);

  return (
    <div className="flex min-h-screen flex-col justify-between bg-[var(--bi-bg-canvas)] px-4 py-4 sm:px-6 sm:py-6">
      <div className={`mx-auto flex w-full ${widthClass} flex-wrap items-center justify-between gap-2`}>
        <Link to="/login" className="flex items-center gap-2 text-slate-900">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--bi-brand-primary)] text-white">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          </div>
          <span className="text-sm font-bold tracking-tight">{envConfig.appName}</span>
        </Link>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1">
            <Globe className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            <label htmlFor="auth-language-select" className="sr-only">
              {t.common.language}
            </label>
            <select
              id="auth-language-select"
              value={language}
              onChange={(e) =>
                workspace?.updateWorkspacePreferences({ language: e.target.value as LanguageCode })
              }
              disabled={!workspace}
              className="cursor-pointer bg-transparent text-xs font-medium text-slate-700 focus:outline-none"
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.nativeLabel}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1">
            <Palette className="h-3.5 w-3.5 text-[var(--bi-brand-primary)]" aria-hidden="true" />
            <label htmlFor="auth-theme-select" className="sr-only">
              {t.common.themeLabel}
            </label>
            <select
              id="auth-theme-select"
              aria-label={t.common.themeLabel}
              value={currentTheme}
              onChange={(e) =>
                workspace?.updateWorkspacePreferences({ theme: e.target.value as ThemeMode })
              }
              disabled={!workspace}
              className="cursor-pointer bg-transparent text-xs font-medium text-slate-700 focus:outline-none"
            >
              {SUPPORTED_THEMES.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {t.themes[opt.id]}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() =>
              workspace?.updateWorkspacePreferences({ theme: isDark ? 'light' : 'dark' })
            }
            disabled={!workspace}
            aria-label={isDark ? t.common.lightMode : t.common.darkMode}
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            {isDark ? (
              <Sun className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
            ) : (
              <Moon className="h-3.5 w-3.5 text-slate-600" aria-hidden="true" />
            )}
            <span>{isDark ? t.common.lightMode : t.common.darkMode}</span>
          </button>

          <Link
            to="/connection-test"
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Connection</span>
          </Link>
        </div>
      </div>

      <main className={`mx-auto my-4 w-full ${widthClass}`}>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <h1 className="text-xl font-bold tracking-tight text-slate-900">{title}</h1>
          <p className="mt-1 text-sm text-slate-600">{subtitle}</p>
          <div className="mt-4">{children}</div>
        </div>
      </main>

      <footer className="text-center text-xs text-slate-500">
        Explainable Generative AI Business Intelligence &amp; Decision Support System
      </footer>
    </div>
  );
}
