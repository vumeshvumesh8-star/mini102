import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  Bot,
  Calendar,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Coins,
  Database,
  ExternalLink,
  Globe,
  LogOut,
  Menu,
  Moon,
  Pencil,
  Sparkles,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import { RightAiPanel } from '@/components/ai/RightAiPanel';
import { QuickDataSheetUpload } from '@/components/upload/QuickDataSheetUpload';
import { Button, Input, Modal } from '@/components/ui';
import { envConfig } from '@/config/env';
import { ALL_USER_DATASETS_ID } from '@/context/WorkspaceContext';
import { useAuth } from '@/context/useAuth';
import { useWorkspace } from '@/context/useWorkspace';
import { getTranslations, SUPPORTED_LANGUAGES } from '@/i18n/translations';
import { buildWorkspaceReturnPath, openFeaturePopoutWindow } from '@/lib/popout';
import type { CurrencyCode, DateRangePreset, LanguageCode } from '@/types/bi';
import { APP_NAV_ITEMS } from './navigation';

const SECTIONS: Array<'core' | 'intelligence' | 'system'> = [
  'core',
  'intelligence',
  'system',
];

const DATE_PRESET_VALUES: DateRangePreset[] = ['all', '30d', '90d', '6m', 'ytd', 'custom'];

export function AppShell() {
  const [openMenuPath, setOpenMenuPath] = useState<string | null>(null);
  const [projectMenuOpen, setProjectMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [customDateModalOpen, setCustomDateModalOpen] = useState(false);
  const [draftStartDate, setDraftStartDate] = useState('');
  const [draftEndDate, setDraftEndDate] = useState('');

  const notifRef = useRef<HTMLDivElement>(null);
  const projectMenuRef = useRef<HTMLDivElement>(null);

  const navigate = useNavigate();
  const location = useLocation();
  const { user, exitLocalPreview, signOut } = useAuth();
  const {
    businessProfile,
    updateBusinessProfile,
    userDatasets,
    activeDataset,
    isAllUserDatasetsSelected,
    selectDataset,
    dateRange,
    setDateRange,
    notifications,
    unreadNotificationCount,
    markNotificationRead,
    markAllNotificationsRead,
    clearNotifications,
    setRequestedGraphPopOut,
    workspacePreferences,
    updateWorkspacePreferences,
    isRightAiOpen: rightAiOpen,
    setRightAiOpen,
    isMobileAiOpen: mobileAiOpen,
    setIsMobileAiOpen: setMobileAiOpen,
  } = useWorkspace();

  const t = getTranslations(workspacePreferences.language);
  const isDark = workspacePreferences.theme === 'dark';
  const mobileMenuOpen = openMenuPath === location.pathname;
  const isPopoutWindow = new URLSearchParams(location.search).get('popout') === '1';

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      const target = event.target as Node;
      if (notifRef.current && !notifRef.current.contains(target)) {
        setNotificationsOpen(false);
      }
      if (projectMenuRef.current && !projectMenuRef.current.contains(target)) {
        setProjectMenuOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpenMenuPath(null);
        setProjectMenuOpen(false);
        setNotificationsOpen(false);
        setMobileAiOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [setMobileAiOpen]);

  function handlePresetChange(nextPreset: DateRangePreset) {
    if (nextPreset === 'custom') {
      setDraftStartDate(dateRange.startDate || activeDataset?.dateRangeStart || '');
      setDraftEndDate(dateRange.endDate || activeDataset?.dateRangeEnd || '');
      setCustomDateModalOpen(true);
      return;
    }
    setDateRange({ preset: nextPreset, startDate: '', endDate: '' });
  }

  function applyCustomDateRange() {
    if (!draftStartDate || !draftEndDate) return;
    const start = draftStartDate <= draftEndDate ? draftStartDate : draftEndDate;
    const end = draftStartDate <= draftEndDate ? draftEndDate : draftStartDate;
    setDateRange({ preset: 'custom', startDate: start, endDate: end });
    setCustomDateModalOpen(false);
  }

  function handlePopOutWindow(targetPath?: string) {
    const pathToOpen = targetPath ?? `${location.pathname}${location.search}`;
    const opened = openFeaturePopoutWindow(pathToOpen, `clarionbi_${targetPath ?? location.pathname}`);
    if (!opened) {
      if (targetPath && targetPath !== location.pathname) {
        const params = new URLSearchParams();
        params.set('popout', '1');
        navigate(`${targetPath}?${params.toString()}`);
      } else {
        setRightAiOpen(true);
      }
    }
  }

  async function handleSidebarLogout() {
    setOpenMenuPath(null);
    if (user) {
      await signOut();
    } else {
      exitLocalPreview();
    }
    navigate('/login', { replace: true });
  }

  const sidebarContent = (isCollapsedDesktop: boolean) => (
    <div className="flex h-full flex-col justify-between border-r border-slate-200 bg-white text-slate-900">
      {/* Top Brand + Scrollable Menu */}
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 px-4">
          <Link to="/dashboard" className="flex items-center gap-2.5 overflow-hidden">
            <div className="bi-brand-gradient flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white shadow-sm">
              <Sparkles className="h-4.5 w-4.5" aria-hidden="true" />
            </div>
            {!isCollapsedDesktop && (
              <div className="min-w-0">
                <span className="block truncate text-sm font-bold tracking-tight text-slate-900">
                  {envConfig.appName}
                </span>
                <span className="block truncate text-[11px] font-medium text-slate-500">
                  Smarter Decisions
                </span>
              </div>
            )}
          </Link>

          <button
            type="button"
            onClick={() => setOpenMenuPath(null)}
            aria-label="Close navigation menu"
            className="cursor-pointer rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={() => setSidebarCollapsed((prev) => !prev)}
            aria-label={isCollapsedDesktop ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden cursor-pointer rounded-lg border border-slate-200 p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 lg:inline-flex"
          >
            {isCollapsedDesktop ? (
              <ChevronRight className="h-3.5 w-3.5" />
            ) : (
              <ChevronLeft className="h-3.5 w-3.5" />
            )}
          </button>
        </div>

        <nav aria-label="Main navigation" className="flex-1 space-y-4 overflow-y-auto px-2.5 py-4">
          {SECTIONS.map((section) => {
            const items = APP_NAV_ITEMS.filter((item) => item.section === section);
            return (
              <div key={section}>
                {!isCollapsedDesktop && (
                  <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    {t.navSections[section]}
                  </p>
                )}
                <ul className="space-y-0.5">
                  {items.map((item) => {
                    const Icon = item.icon;
                    const itemLabel = t.navItems[item.path] ?? item.label;
                    return (
                      <li key={item.path} className="group flex items-center gap-1">
                        <NavLink
                          to={item.path}
                          title={itemLabel}
                          onClick={() => setOpenMenuPath(null)}
                          className={({ isActive }) =>
                            [
                              'flex min-w-0 flex-1 items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium transition-all',
                              isCollapsedDesktop ? 'justify-center px-2' : '',
                              isActive
                                ? 'bi-brand-gradient text-white shadow-sm'
                                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
                            ].join(' ')
                          }
                        >
                          <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                          {!isCollapsedDesktop && (
                            <span className="truncate">{itemLabel}</span>
                          )}
                        </NavLink>
                        {!isCollapsedDesktop && (
                          <button
                            type="button"
                            onClick={() => handlePopOutWindow(item.path)}
                            aria-label={`Pop out ${itemLabel}`}
                            title={`${t.common.popOut}: ${itemLabel}`}
                            className="cursor-pointer rounded-lg p-1.5 text-slate-400 opacity-75 transition-all hover:bg-slate-100 hover:text-[var(--bi-brand-primary)] group-hover:opacity-100 focus:opacity-100"
                          >
                            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </nav>
      </div>

      {/* Pinned Logout Button (Last on left side) */}
      <div className="shrink-0 border-t border-slate-200 p-3">
        <button
          type="button"
          onClick={() => void handleSidebarLogout()}
          title={user ? t.common.logout : t.common.exitPreview}
          className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-red-400/30 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-500 transition-colors hover:bg-red-500/20"
        >
          <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
          {!isCollapsedDesktop && <span>{user ? t.common.logout : t.common.exitPreview}</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bi-bg-canvas)] text-slate-900 lg:h-screen lg:flex-row lg:overflow-hidden">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-[var(--bi-brand-primary)] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg"
      >
        Skip to main content
      </a>

      {/* Desktop Left Sidebar inside All-in-One Frame (hidden in ?popout=1 window) */}
      {!isPopoutWindow && (
        <aside
          className={[
            'hidden shrink-0 transition-all duration-200 lg:block lg:h-screen',
            sidebarCollapsed ? 'w-16' : 'w-60',
          ].join(' ')}
        >
          {sidebarContent(sidebarCollapsed)}
        </aside>
      )}

      {/* Mobile/tablet slide-over left sidebar */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
        >
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setOpenMenuPath(null)}
          />
          <aside className="relative z-50 h-full w-72 max-w-[85vw]">
            {sidebarContent(false)}
          </aside>
        </div>
      )}

      {/* Center + Right All-in-One Frame */}
      <div className="flex min-w-0 flex-1 flex-col lg:h-screen lg:overflow-hidden">
        {/* Executive Topbar Matching Reference */}
        <header className="relative z-30 shrink-0 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
          <div className="flex min-h-16 flex-wrap items-center justify-between gap-2.5 px-4 py-2 sm:px-5">
            {/* Left: Clickable Project Menu + Upload Data Sheet + Active Dataset Selector Pill */}
            <div className="flex flex-1 flex-wrap items-center gap-2.5">
              {/* Mobile slide-over trigger */}
              <button
                type="button"
                onClick={() => setOpenMenuPath(location.pathname)}
                aria-label="Open navigation menu"
                className="cursor-pointer rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>

              {/* Clickable Dashboard / Project Menu (All Features Inside Our Project) */}
              <div className="relative" ref={projectMenuRef}>
                <button
                  type="button"
                  onClick={() => setProjectMenuOpen((prev) => !prev)}
                  aria-expanded={projectMenuOpen}
                  aria-haspopup="menu"
                  aria-label={t.common.menu}
                  className={[
                    'inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors',
                    projectMenuOpen
                      ? 'border-[var(--bi-brand-primary)] bg-[var(--bi-brand-primary)] text-white shadow-xs'
                      : 'border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100',
                  ].join(' ')}
                >
                  <Menu className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{t.common.menu}</span>
                </button>

                {projectMenuOpen && (
                  <div
                    role="menu"
                    aria-label={t.common.projectMenuTitle}
                    className="absolute left-0 top-full z-50 mt-2 w-80 max-w-[92vw] rounded-2xl border border-slate-200 bg-white p-3 shadow-xl"
                  >
                    <div className="mb-2 flex items-center justify-between border-b border-slate-200 pb-2">
                      <p className="text-xs font-bold text-slate-900">{t.common.projectMenuTitle}</p>
                      <button
                        type="button"
                        onClick={() => setProjectMenuOpen(false)}
                        aria-label="Close project menu"
                        className="cursor-pointer rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="max-h-[70vh] space-y-3 overflow-y-auto pr-0.5">
                      {SECTIONS.map((section) => {
                        const items = APP_NAV_ITEMS.filter((item) => item.section === section);
                        return (
                          <div key={`menu-${section}`}>
                            <p className="mb-1 px-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                              {t.navSections[section]}
                            </p>
                            <div className="space-y-0.5">
                              {items.map((item) => {
                                const Icon = item.icon;
                                const itemLabel = t.navItems[item.path] ?? item.label;
                                return (
                                  <div
                                    key={`menu-item-${item.path}`}
                                    className="flex items-center gap-1 rounded-xl hover:bg-slate-100"
                                  >
                                    <NavLink
                                      to={item.path}
                                      role="menuitem"
                                      onClick={() => setProjectMenuOpen(false)}
                                      className={({ isActive }) =>
                                        [
                                          'flex min-w-0 flex-1 items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium transition-colors',
                                          isActive
                                            ? 'bi-brand-gradient text-white shadow-xs'
                                            : 'text-slate-700 hover:text-slate-900',
                                        ].join(' ')
                                      }
                                    >
                                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                                      <span className="truncate">{itemLabel}</span>
                                    </NavLink>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setProjectMenuOpen(false);
                                        handlePopOutWindow(item.path);
                                      }}
                                      aria-label={`Menu pop out ${itemLabel}`}
                                      title={`${t.common.popOut}: ${itemLabel}`}
                                      className="mr-1 cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-[var(--bi-brand-primary)]"
                                    >
                                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                                    </button>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}

                      <div className="space-y-1 border-t border-slate-200 pt-2">
                        <NavLink
                          to="/data-upload"
                          role="menuitem"
                          onClick={() => setProjectMenuOpen(false)}
                          className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                        >
                          <Pencil className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
                          <span>{t.common.editDataSheet}</span>
                        </NavLink>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setProjectMenuOpen(false);
                            setRightAiOpen(true);
                          }}
                          className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                        >
                          <Bot className="h-4 w-4 shrink-0 text-[var(--bi-brand-primary)]" aria-hidden="true" />
                          <span>{t.common.aiAssistant}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Top-Bar Quick Upload Data Sheet */}
              <QuickDataSheetUpload variant="button" buttonLabel={t.emptyState.uploadCsv} />

              {/* Dataset Selector Pill (Email workspace & global search removed) */}
              <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5">
                <Database
                  className="h-3.5 w-3.5 shrink-0 text-[var(--bi-brand-primary)]"
                  aria-hidden="true"
                />
                <label htmlFor="topbar-dataset-select" className="sr-only">
                  Current dataset selector
                </label>
                <select
                  id="topbar-dataset-select"
                  value={
                    isAllUserDatasetsSelected
                      ? ALL_USER_DATASETS_ID
                      : activeDataset?.id ?? ''
                  }
                  onChange={(e) => selectDataset(e.target.value)}
                  className="max-w-[160px] cursor-pointer bg-transparent text-xs font-medium text-slate-700 focus:outline-none sm:max-w-[210px]"
                >
                  {userDatasets.length === 0 && (
                    <option value="">No Dataset</option>
                  )}
                  {userDatasets.length > 1 && (
                    <option value={ALL_USER_DATASETS_ID}>
                      {t.common.datasetsAll} ({userDatasets.length})
                    </option>
                  )}
                  {userDatasets.map((ds) => (
                    <option key={ds.id} value={ds.id}>
                      {ds.name} ({ds.importedRows.length})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Right: Date Range, 7-Language Dropdown, Dark/Light Theme, Pop-Out, AI, Bell, Profile */}
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              {/* Date Range Selector */}
              <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2 py-1.5">
                <Calendar className="h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
                <label htmlFor="topbar-date-select" className="sr-only">
                  Date range selector
                </label>
                <select
                  id="topbar-date-select"
                  value={dateRange.preset}
                  onChange={(e) => handlePresetChange(e.target.value as DateRangePreset)}
                  className="cursor-pointer bg-transparent text-xs font-medium text-slate-800 focus:outline-none"
                >
                  {DATE_PRESET_VALUES.map((preset) => (
                    <option key={preset} value={preset}>
                      {preset === 'custom' && dateRange.preset === 'custom' && dateRange.startDate
                        ? `${dateRange.startDate} → ${dateRange.endDate}`
                        : t.datePresets[preset]}
                    </option>
                  ))}
                </select>
              </div>

              {/* Currency Option: Rupees (INR) & Dollars (USD) */}
              <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2 py-1.5">
                <Coins className="h-3.5 w-3.5 shrink-0 text-amber-500" aria-hidden="true" />
                <label htmlFor="topbar-currency-select" className="sr-only">
                  Currency
                </label>
                <select
                  id="topbar-currency-select"
                  aria-label="Currency"
                  value={businessProfile.currency}
                  onChange={(e) =>
                    updateBusinessProfile({ currency: e.target.value as CurrencyCode })
                  }
                  className="cursor-pointer bg-transparent text-xs font-medium text-slate-800 focus:outline-none"
                >
                  <option value="INR">₹ INR (Rupees)</option>
                  <option value="USD">$ USD (Dollars)</option>
                </select>
              </div>

              {/* 6-Language Selector (English, Hindi, Kannada, Telugu, Tamil, Marathi) */}
              <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5">
                <Globe className="h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
                <label htmlFor="topbar-language-select" className="sr-only">
                  {t.common.language}
                </label>
                <select
                  id="topbar-language-select"
                  value={workspacePreferences.language}
                  onChange={(e) =>
                    updateWorkspacePreferences({ language: e.target.value as LanguageCode })
                  }
                  className="cursor-pointer bg-transparent text-xs font-medium text-slate-800 focus:outline-none"
                >
                  {SUPPORTED_LANGUAGES.map((lang) => (
                    <option key={lang.code} value={lang.code}>
                      {lang.nativeLabel}
                    </option>
                  ))}
                </select>
              </div>

              {/* Quick Light / Dark Mode Switch (Only Two Background Modes) */}
              <button
                type="button"
                onClick={() => updateWorkspacePreferences({ theme: isDark ? 'light' : 'dark' })}
                aria-label={isDark ? t.common.lightMode : t.common.darkMode}
                title={isDark ? `Switch to ${t.common.lightMode}` : `Switch to ${t.common.darkMode}`}
                className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100"
              >
                {isDark ? (
                  <Sun className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                ) : (
                  <Moon className="h-3.5 w-3.5 text-[var(--bi-brand-primary)]" aria-hidden="true" />
                )}
                <span className="hidden sm:inline">
                  {isDark ? t.common.lightMode : t.common.darkMode}
                </span>
              </button>

              {/* Return to Full Workspace Button when in ?popout=1 mode */}
              {isPopoutWindow && (
                <button
                  type="button"
                  onClick={() => navigate(buildWorkspaceReturnPath(location.pathname, location.search))}
                  className="flex cursor-pointer items-center gap-1 rounded-xl border border-indigo-400/40 bg-indigo-500/10 px-2.5 py-1.5 text-xs font-semibold text-[var(--bi-brand-primary)] hover:bg-indigo-500/20"
                >
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Full Workspace</span>
                </button>
              )}

              {/* Toggle Right AI Assistant Panel */}
              <button
                type="button"
                onClick={() => {
                  if (window.innerWidth >= 1024) {
                    setRightAiOpen((prev) => !prev);
                  } else {
                    setMobileAiOpen((prev) => !prev);
                  }
                }}
                aria-label={t.common.openAiPanel}
                className={[
                  'flex cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-colors',
                  rightAiOpen
                    ? 'border-indigo-500/50 bg-indigo-500/15 text-[var(--bi-brand-primary)]'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100',
                ].join(' ')}
              >
                <Bot className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden xl:inline">{t.common.openAiPanel}</span>
              </button>

              {/* Notification area (Graph & Performance Alerts + Click-to-Open) */}
              <div className="relative" ref={notifRef}>
                <button
                  type="button"
                  onClick={() => setNotificationsOpen((prev) => !prev)}
                  aria-label="Toggle notifications"
                  aria-expanded={notificationsOpen}
                  className="relative cursor-pointer rounded-xl border border-slate-200 bg-slate-50 p-2 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
                >
                  <Bell className="h-4 w-4" />
                  {unreadNotificationCount > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
                      {unreadNotificationCount}
                    </span>
                  )}
                </button>

                {notificationsOpen && (
                  <div className="absolute right-0 z-40 mt-2 w-88 rounded-xl border border-slate-200 bg-white p-3 shadow-lg">
                    <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-2">
                      <span className="text-xs font-semibold text-slate-900">
                        {t.common.notifications} ({unreadNotificationCount})
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={markAllNotificationsRead}
                          className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium text-[var(--bi-brand-primary)] hover:underline"
                        >
                          <CheckCheck className="h-3.5 w-3.5" />
                          {t.common.markAllRead}
                        </button>
                        {notifications.length > 0 && (
                          <button
                            type="button"
                            onClick={clearNotifications}
                            aria-label="Clear all notifications"
                            className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-red-500"
                          >
                            <Trash2 className="h-3 w-3" />
                            Clear
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="max-h-72 space-y-2 overflow-y-auto">
                      {notifications.length === 0 ? (
                        <p className="py-4 text-center text-xs text-slate-500">
                          {t.common.noNotifications}
                        </p>
                      ) : (
                        notifications.slice(0, 10).map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              markNotificationRead(n.id);
                              if (n.graphId) {
                                setRequestedGraphPopOut(n.graphId);
                              }
                              if (n.actionPath) {
                                navigate(n.actionPath);
                              }
                              setNotificationsOpen(false);
                            }}
                            className={[
                              'w-full cursor-pointer rounded-lg border p-2.5 text-left text-xs transition-colors hover:border-[var(--bi-brand-primary)]',
                              n.read
                                ? 'border-slate-100 bg-white text-slate-600'
                                : 'border-indigo-500/30 bg-indigo-500/10 text-slate-800',
                            ].join(' ')}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <p className="font-semibold text-slate-900">{n.title}</p>
                              <span
                                className={[
                                  'shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold',
                                  n.tone === 'warning'
                                    ? 'bg-amber-500/15 text-amber-600'
                                    : n.tone === 'success'
                                      ? 'bg-emerald-500/15 text-emerald-600'
                                      : 'bg-indigo-500/15 text-[var(--bi-brand-primary)]',
                                ].join(' ')}
                              >
                                {n.tone === 'warning'
                                  ? 'Warning Alert'
                                  : n.tone === 'success'
                                    ? 'Healthy Alert'
                                    : 'Alert'}
                              </span>
                            </div>
                            <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600">
                              {n.description}
                            </p>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

        </header>

        {/* All-in-One Non-Scrolling Frame Body + Right-Side Docked AI Assistant */}
        <div className="flex min-h-0 flex-1 overflow-hidden">
          <main
            id="main-content"
            tabIndex={-1}
            className="min-w-0 flex-1 overflow-y-auto p-3 focus:outline-none sm:p-4 lg:flex lg:flex-col lg:overflow-hidden"
          >
            <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col lg:min-h-0 lg:overflow-hidden">
              <Outlet />
            </div>
          </main>

          {/* Right-Side AI Assistant Panel inside same frame (Desktop) */}
          {rightAiOpen && (
            <aside
              aria-label="Right AI Business Assistant"
              className="hidden h-full w-76 shrink-0 lg:block xl:w-88"
            >
              <RightAiPanel onClose={() => setRightAiOpen(false)} />
            </aside>
          )}
        </div>
      </div>

      {/* Mobile / Tablet Slide-Over Right AI Assistant Drawer */}
      {mobileAiOpen && (
        <div
          className="fixed inset-0 z-40 flex justify-end lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="AI Assistant Drawer"
        >
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileAiOpen(false)}
          />
          <aside className="relative z-50 h-full w-80 max-w-[90vw]">
            <RightAiPanel onClose={() => setMobileAiOpen(false)} />
          </aside>
        </div>
      )}

      {/* Custom Date Range Modal */}
      <Modal
        isOpen={customDateModalOpen}
        onClose={() => setCustomDateModalOpen(false)}
        title="Select Custom Date Range"
        description="Filter all KPIs, charts, and forecasts to a custom period."
        size="sm"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setCustomDateModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={!draftStartDate || !draftEndDate}
              onClick={applyCustomDateRange}
            >
              Apply Range
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Start Date"
            type="date"
            value={draftStartDate}
            onChange={(e) => setDraftStartDate(e.target.value)}
          />
          <Input
            label="End Date"
            type="date"
            value={draftEndDate}
            onChange={(e) => setDraftEndDate(e.target.value)}
          />
        </div>
      </Modal>
    </div>
  );
}
