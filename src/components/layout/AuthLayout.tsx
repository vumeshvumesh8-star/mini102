import { type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Globe, Moon, Sparkles, Sun } from 'lucide-react';
import { envConfig } from '@/config/env';
import { useOptionalWorkspace } from '@/context/useWorkspace';
import { getTranslations, SUPPORTED_LANGUAGES } from '@/i18n/translations';
import type { LanguageCode } from '@/types/bi';
import { AuthBrandShowcase } from './AuthBrandShowcase';

export interface AuthLayoutProps {
  title: string;
  subtitle: string;
  screenReaderContext?: string;
  maxWidth?: 'md' | 'lg';
  variant?: 'centered' | 'split';
  children: ReactNode;
}

/**
 * Authentication layout supporting both the single-card setup screens and the
 * split brand-showcase login card with 6-language selector and Light/Dark toggle.
 */
export function AuthLayout({
  title,
  subtitle,
  screenReaderContext,
  maxWidth = 'md',
  variant = 'centered',
  children,
}: AuthLayoutProps) {
  const widthClass =
    variant === 'split'
      ? 'max-w-[920px]'
      : maxWidth === 'lg'
        ? 'max-w-2xl'
        : 'max-w-md';
  const workspace = useOptionalWorkspace();
  const language = workspace?.workspacePreferences.language ?? 'en';
  const isDark = (workspace?.workspacePreferences.theme ?? 'dark') === 'dark';
  const t = getTranslations(language);

  return (
    <div
      className={[
        'relative flex min-h-screen flex-col justify-between overflow-hidden px-4 py-4 sm:px-6 sm:py-6',
        isDark
          ? 'bg-[var(--bi-bg-canvas)]'
          : 'bg-gradient-to-br from-[#eef1ff] via-[#f7f8ff] to-[#e9e5ff]',
      ].join(' ')}
    >
      {/* Subtle decorative corner shapes matching visual showcase */}
      <div
        aria-hidden="true"
        className={[
          'pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full blur-xs',
          isDark ? 'bg-indigo-600/15' : 'bg-[#dcd6ff]/80',
        ].join(' ')}
      />
      <div
        aria-hidden="true"
        className={[
          'pointer-events-none absolute -bottom-28 -left-24 h-80 w-80 rounded-full blur-xs',
          isDark ? 'bg-violet-600/12' : 'bg-[#e3dfff]/85',
        ].join(' ')}
      />

      {/* Compact Top Utility Strip */}
      <div className={`relative z-10 mx-auto flex w-full ${widthClass} flex-wrap items-center justify-between gap-2`}>
        <Link to="/login" className="flex items-center gap-2 text-slate-900">
          <div className="bi-brand-gradient flex h-8 w-8 items-center justify-center rounded-lg text-white shadow-xs">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          </div>
          <span className="text-sm font-bold tracking-tight">{envConfig.appName}</span>
        </Link>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white/90 px-2 py-1 shadow-2xs backdrop-blur-xs">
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

          <button
            type="button"
            onClick={() =>
              workspace?.updateWorkspacePreferences({ theme: isDark ? 'light' : 'dark' })
            }
            disabled={!workspace}
            aria-label={isDark ? t.common.lightMode : t.common.darkMode}
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white/90 px-2 py-1 text-xs font-medium text-slate-700 shadow-2xs backdrop-blur-xs hover:bg-slate-100"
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
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200/70 bg-white/75 px-2.5 py-1 text-xs font-medium text-slate-600 backdrop-blur-xs hover:text-slate-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Connection</span>
          </Link>
        </div>
      </div>

      {/* Main Auth Card Container */}
      <main className={`relative z-10 mx-auto my-4 w-full ${widthClass}`}>
        {variant === 'split' ? (
          <div className="grid overflow-hidden rounded-[22px] border border-slate-200/80 bg-white shadow-[0_24px_64px_rgba(32,20,96,0.12)] md:grid-cols-12">
            <div className="md:col-span-5">
              <AuthBrandShowcase
                taglineTop={t.login.taglineTop}
                taglineBottom={t.login.taglineBottom}
              />
            </div>
            <div className="flex flex-col justify-center p-6 sm:p-9 md:col-span-7 md:px-11 md:py-10">
              {screenReaderContext && <span className="sr-only">{screenReaderContext}</span>}
              <h1 className="text-[28px] leading-tight font-bold tracking-tight text-slate-900 sm:text-[31px]">
                {title}
              </h1>
              <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
              <div className="mt-6">{children}</div>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            {screenReaderContext && <span className="sr-only">{screenReaderContext}</span>}
            <h1 className="text-xl font-bold tracking-tight text-slate-900">{title}</h1>
            <p className="mt-1 text-sm text-slate-600">{subtitle}</p>
            <div className="mt-4">{children}</div>
          </div>
        )}
      </main>

      <footer className="relative z-10 text-center text-xs text-slate-500">
        Explainable Generative AI Business Intelligence &amp; Decision Support System
      </footer>
    </div>
  );
}
