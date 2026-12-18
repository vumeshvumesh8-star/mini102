import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { DEFAULT_CLV_ASSUMPTIONS } from '@/analytics/calculators';
import {
  extractFinancialInputsFromDatasets,
  filterSalesRecordsByDateRange,
} from '@/analytics/inputExtractor';
import { computeAll25Metrics } from '@/analytics/metricEngine';
import { analyzeBusinessPerformance, DEFAULT_MONITORING_THRESHOLDS } from '@/analytics/performanceMonitor';
import { buildAutoWhatIfScenarios } from '@/analytics/whatIfEngine';
import { useAuth } from '@/context/useAuth';
import {
  formatMetricValue,
  setActiveCurrencyConversion,
  type CurrencyConversionConfig,
} from '@/lib/formatters';
import { supabase } from '@/lib/supabase';
import {
  clearReportsFromDb,
  deleteDatasetFromDb,
  deleteScenarioFromDb,
  ensureUserBusiness,
  fetchBusinessDatasetsFromDb,
  fetchReportsFromDb,
  fetchScenariosFromDb,
  fetchUserProfileFromDb,
  persistDatasetToDb,
  recordReportToDb,
  renameDatasetInDb,
  renameScenarioInDb,
  saveScenarioToDb,
  updateBusinessInDb,
  updateUserPreferencesInDb,
  updateUserProfileInDb,
} from '@/services/supabaseService';
import {
  DEFAULT_WORKSPACE_PREFERENCES,
  sanitizePlainText,
} from '@/validation/inputSanitizer';
import type {
  BusinessProfile,
  CurrencyCode,
  DatasetHistoryEntry,
  DatasetInfo,
  DateRangeFilter,
  ExportLogItem,
  LanguageCode,
  NotificationItem,
  SavedScenario,
  UserProfileInfo,
  WorkspacePreferences,
} from '@/types/bi';
import { WorkspaceContext, type WorkspaceContextValue } from './useWorkspace';

const INITIAL_NOTIFICATIONS: NotificationItem[] = [];

export const ALL_USER_DATASETS_ID = '__all_user_datasets__';
const LOCAL_PREFS_STORAGE_KEY = 'clarionbi.workspace_preferences.v1';
const LOCAL_PROFILE_STORAGE_KEY = 'clarionbi.business_profile.v1';
const LOCAL_CURRENCY_CONV_STORAGE_KEY = 'clarionbi.currency_conversion.v1';
const LOCAL_DATASETS_STORAGE_KEY = 'clarionbi.local_datasets.v1';
const LOCAL_DATASET_HISTORY_KEY = 'clarionbi.dataset_history.v1';
const LOCAL_SELECTED_DS_KEY = 'clarionbi.selected_dataset.v1';
const LOCAL_EXPORT_LOGS_KEY = 'clarionbi.export_logs.v1';
const MAX_STORED_EXPORT_LOGS = 100;
const MAX_STORED_HISTORY_ENTRIES = 50;
const VALID_THEMES = new Set(['light', 'dark']);
const VALID_CURRENCIES = new Set<CurrencyCode>(['INR', 'USD', 'EUR', 'GBP']);
const VALID_LANGUAGES = new Set<LanguageCode>(['en', 'hi', 'kn', 'te', 'ta', 'mr']);

const DEFAULT_BUSINESS_PROFILE: BusinessProfile = {
  businessName: 'Clarion Retail Studio',
  industry: 'Small Business & Retail',
  currency: 'INR',
  fiscalYearStart: 1,
};

const DEFAULT_CURRENCY_CONVERSION: CurrencyConversionConfig = {
  enabled: true,
  sourceCurrency: 'INR',
  usdToInrRate: 86,
};

function readStoredCurrencyConversion(): CurrencyConversionConfig {
  if (typeof window === 'undefined') return DEFAULT_CURRENCY_CONVERSION;
  try {
    const raw = window.localStorage.getItem(LOCAL_CURRENCY_CONV_STORAGE_KEY);
    if (!raw) return DEFAULT_CURRENCY_CONVERSION;
    const parsed = JSON.parse(raw) as Partial<CurrencyConversionConfig>;
    const src =
      parsed.sourceCurrency && VALID_CURRENCIES.has(parsed.sourceCurrency)
        ? parsed.sourceCurrency
        : DEFAULT_CURRENCY_CONVERSION.sourceCurrency;
    const rate =
      typeof parsed.usdToInrRate === 'number' &&
      Number.isFinite(parsed.usdToInrRate) &&
      parsed.usdToInrRate > 0
        ? parsed.usdToInrRate
        : DEFAULT_CURRENCY_CONVERSION.usdToInrRate;
    return {
      enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : true,
      sourceCurrency: src,
      usdToInrRate: rate,
    };
  } catch {
    return DEFAULT_CURRENCY_CONVERSION;
  }
}

function readStoredBusinessProfile(): BusinessProfile {
  if (typeof window === 'undefined') return DEFAULT_BUSINESS_PROFILE;
  try {
    const raw = window.localStorage.getItem(LOCAL_PROFILE_STORAGE_KEY);
    if (!raw) return DEFAULT_BUSINESS_PROFILE;
    const parsed = JSON.parse(raw) as Partial<BusinessProfile>;
    const currency =
      parsed.currency && VALID_CURRENCIES.has(parsed.currency)
        ? parsed.currency
        : DEFAULT_BUSINESS_PROFILE.currency;
    return {
      businessName: parsed.businessName?.trim() || DEFAULT_BUSINESS_PROFILE.businessName,
      industry: parsed.industry?.trim() || DEFAULT_BUSINESS_PROFILE.industry,
      currency,
      fiscalYearStart: parsed.fiscalYearStart ?? DEFAULT_BUSINESS_PROFILE.fiscalYearStart,
    };
  } catch {
    return DEFAULT_BUSINESS_PROFILE;
  }
}

function readStoredDatasets(): DatasetInfo[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_DATASETS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as DatasetInfo[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function readStoredSelectedDatasetId(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(LOCAL_SELECTED_DS_KEY);
  } catch {
    return null;
  }
}

function readStoredDatasetHistory(): DatasetHistoryEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_DATASET_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as DatasetHistoryEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeStoredDatasetHistory(entries: DatasetHistoryEntry[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      LOCAL_DATASET_HISTORY_KEY,
      JSON.stringify(entries.slice(0, MAX_STORED_HISTORY_ENTRIES))
    );
  } catch {
    // Ignore localStorage quota exceeded on very large data sheets
  }
}

function readStoredExportLogs(): ExportLogItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_EXPORT_LOGS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is ExportLogItem => {
        if (!item || typeof item !== 'object') return false;
        const candidate = item as Partial<ExportLogItem>;
        return (
          typeof candidate.id === 'string' &&
          typeof candidate.filename === 'string' &&
          (candidate.format === 'CSV' ||
            candidate.format === 'PDF' ||
            candidate.format === 'EXCEL') &&
          typeof candidate.datasetName === 'string' &&
          typeof candidate.createdAt === 'string' &&
          typeof candidate.rowCount === 'number'
        );
      })
      .slice(0, MAX_STORED_EXPORT_LOGS);
  } catch {
    return [];
  }
}

function writeStoredExportLogs(logs: ExportLogItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      LOCAL_EXPORT_LOGS_KEY,
      JSON.stringify(logs.slice(0, MAX_STORED_EXPORT_LOGS))
    );
  } catch {
    // ignore localStorage quota errors
  }
}

function readStoredPreferences(): WorkspacePreferences {
  if (typeof window === 'undefined') return DEFAULT_WORKSPACE_PREFERENCES;
  try {
    const raw = window.localStorage.getItem(LOCAL_PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_WORKSPACE_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<WorkspacePreferences>;
    const resolvedTheme =
      parsed.theme === 'light' || parsed.theme === 'dark'
        ? parsed.theme
        : DEFAULT_WORKSPACE_PREFERENCES.theme;
    const resolvedLanguage =
      parsed.language && VALID_LANGUAGES.has(parsed.language)
        ? parsed.language
        : DEFAULT_WORKSPACE_PREFERENCES.language;
    return {
      language: resolvedLanguage,
      theme: resolvedTheme,
      dateFormat: parsed.dateFormat ?? DEFAULT_WORKSPACE_PREFERENCES.dateFormat,
      metrics: {
        ...DEFAULT_WORKSPACE_PREFERENCES.metrics,
        ...(parsed.metrics ?? {}),
      },
      notifications: {
        ...DEFAULT_WORKSPACE_PREFERENCES.notifications,
        ...(parsed.notifications ?? {}),
      },
    };
  } catch {
    return DEFAULT_WORKSPACE_PREFERENCES;
  }
}

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();

  const [activeBusinessId, setActiveBusinessId] = useState<string | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfileInfo>(() => ({
    fullName:
      typeof user?.user_metadata?.full_name === 'string' && user.user_metadata.full_name.trim()
        ? user.user_metadata.full_name.trim()
        : 'Business Owner',
    email: user?.email ?? 'offline-preview@local',
    roleLabel: user ? 'Authenticated Owner' : 'Offline Preview Mode',
  }));
  const [businessProfile, setBusinessProfile] = useState<BusinessProfile>(() =>
    readStoredBusinessProfile()
  );
  const [currencyConversion, setCurrencyConversion] = useState<CurrencyConversionConfig>(() => {
    const initial = readStoredCurrencyConversion();
    setActiveCurrencyConversion(initial);
    return initial;
  });
  const [workspacePreferences, setWorkspacePreferences] = useState<WorkspacePreferences>(() =>
    readStoredPreferences()
  );

  const [userDatasets, setUserDatasets] = useState<DatasetInfo[]>(() =>
    user ? [] : readStoredDatasets()
  );
  const [datasetHistory, setDatasetHistory] = useState<DatasetHistoryEntry[]>(() => {
    const stored = readStoredDatasetHistory();
    if (stored.length > 0) return stored;
    if (!user) {
      return readStoredDatasets().map((ds) => ({
        historyId: `hist-${ds.id}`,
        datasetId: ds.id,
        name: ds.name,
        filename: ds.filename,
        datasetType: ds.datasetType,
        uploadedAt: ds.uploadedAt,
        rowCount: ds.importedRows.length,
        rejectedRows: ds.validationSummary.rejectedRows,
        dateRangeStart: ds.dateRangeStart,
        dateRangeEnd: ds.dateRangeEnd,
        status: 'active',
        snapshot: ds,
      }));
    }
    return [];
  });
  const [selectedUserDatasetId, setSelectedUserDatasetId] = useState<string | null>(() =>
    user ? null : readStoredSelectedDatasetId()
  );

  const [dateRange, setDateRange] = useState<DateRangeFilter>({
    preset: 'all',
    startDate: '',
    endDate: '',
  });
  const [clvAssumptions, setClvAssumptions] = useState(DEFAULT_CLV_ASSUMPTIONS);

  const [eventNotifications, setEventNotifications] = useState<NotificationItem[]>(
    INITIAL_NOTIFICATIONS
  );
  const [readNotificationIds, setReadNotificationIds] = useState<string[]>([]);
  const [dismissedNotificationIds, setDismissedNotificationIds] = useState<string[]>([]);
  const [requestedGraphPopOut, setRequestedGraphPopOut] = useState<string | null>(null);
  const [savedScenarios, setSavedScenarios] = useState<SavedScenario[]>([]);
  const [exportLogs, setExportLogs] = useState<ExportLogItem[]>(() => readStoredExportLogs());
  const [isRightAiOpen, setRightAiOpen] = useState<boolean>(true);
  const [isMobileAiOpen, setIsMobileAiOpen] = useState<boolean>(false);

  const openRightAiPanel = useCallback(() => {
    setRightAiOpen(true);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setIsMobileAiOpen(true);
    }
    if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
      window.requestAnimationFrame(() => {
        document.getElementById('right-ai-input')?.focus();
      });
    }
  }, []);

  const addNotification = useCallback(
    (item: Omit<NotificationItem, 'id' | 'timestamp' | 'read'>) => {
      setEventNotifications((prev) => [
        {
          ...item,
          id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: new Date().toISOString(),
          read: false,
        },
        ...prev,
      ]);
    },
    []
  );

  useEffect(() => {
    if (!user || !supabase) {
      return;
    }

    let isMounted = true;

    async function hydrateFromSupabase() {
      if (!user) return;
      try {
        const storedProfile = readStoredBusinessProfile();
        const business = await ensureUserBusiness(user, {
          businessName: 'My Small Business',
          industry: 'Small Business & Retail',
          currency: storedProfile.currency,
        });
        if (!isMounted || !business) return;

        setActiveBusinessId(business.id);
        setBusinessProfile({
          businessName: business.name,
          industry: business.industry ?? 'Small Business & Retail',
          currency: business.currency ?? 'USD',
          fiscalYearStart: business.fiscal_year_start ?? 1,
        });

        const [profileRow, datasets, scenarios, reports] = await Promise.all([
          fetchUserProfileFromDb(user.id).catch(() => null),
          fetchBusinessDatasetsFromDb(business.id),
          fetchScenariosFromDb(business.id),
          fetchReportsFromDb(business.id),
        ]);

        if (!isMounted) return;
        setUserProfile({
          fullName:
            profileRow?.full_name?.trim() ||
            (typeof user.user_metadata?.full_name === 'string'
              ? user.user_metadata.full_name
              : user.email?.split('@')[0] || 'Business Owner'),
          email: profileRow?.email || user.email || '',
          roleLabel: 'Authenticated Owner',
        });

        if (profileRow?.user_preferences && typeof profileRow.user_preferences === 'object') {
          const remotePrefs = profileRow.user_preferences as Partial<WorkspacePreferences>;
          setWorkspacePreferences((prev) => ({
            language:
              remotePrefs.language && VALID_LANGUAGES.has(remotePrefs.language)
                ? remotePrefs.language
                : prev.language,
            theme:
              remotePrefs.theme === 'light' || remotePrefs.theme === 'dark'
                ? remotePrefs.theme
                : prev.theme,
            dateFormat: remotePrefs.dateFormat ?? prev.dateFormat,
            metrics: { ...prev.metrics, ...(remotePrefs.metrics ?? {}) },
            notifications: { ...prev.notifications, ...(remotePrefs.notifications ?? {}) },
          }));
        }

        setUserDatasets(datasets);
        setDatasetHistory((prev) => {
          const existingIds = new Set(prev.map((h) => h.datasetId));
          const mergedFromRemote: DatasetHistoryEntry[] = datasets
            .filter((d) => !existingIds.has(d.id))
            .map((ds) => ({
              historyId: `hist-${ds.id}`,
              datasetId: ds.id,
              name: ds.name,
              filename: ds.filename,
              datasetType: ds.datasetType,
              uploadedAt: ds.uploadedAt,
              rowCount: ds.importedRows.length,
              rejectedRows: ds.validationSummary.rejectedRows,
              dateRangeStart: ds.dateRangeStart,
              dateRangeEnd: ds.dateRangeEnd,
              status: 'active',
              snapshot: ds,
            }));
          const updated = [...mergedFromRemote, ...prev].map((h) => ({
            ...h,
            status: (datasets.some((d) => d.id === h.datasetId) ? 'active' : 'archived') as
              | 'active'
              | 'archived',
          }));
          writeStoredDatasetHistory(updated);
          return updated;
        });
        const storedId = readStoredSelectedDatasetId();
        const isStoredValid =
          storedId &&
          (storedId === ALL_USER_DATASETS_ID || datasets.some((d) => d.id === storedId));
        setSelectedUserDatasetId(
          isStoredValid
            ? storedId
            : datasets.length > 1
              ? ALL_USER_DATASETS_ID
              : datasets[0]?.id ?? null
        );
        setSavedScenarios(scenarios);

        const localStoredLogs = readStoredExportLogs();
        const unsyncedLocal = localStoredLogs.filter(
          (localItem) =>
            localItem.id.startsWith('exp-') &&
            !reports.some(
              (r) =>
                r.filename === localItem.filename &&
                r.datasetName === localItem.datasetName &&
                Math.abs(Date.parse(r.createdAt) - Date.parse(localItem.createdAt)) < 60_000
            )
        );
        const mergedReports = [...unsyncedLocal, ...reports].slice(0, MAX_STORED_EXPORT_LOGS);
        writeStoredExportLogs(mergedReports);
        setExportLogs(mergedReports);

        if (unsyncedLocal.length > 0) {
          void Promise.all(
            unsyncedLocal.map((entry) =>
              recordReportToDb(business.id, user.id, null, {
                filename: entry.filename,
                format: entry.format,
                datasetName: entry.datasetName,
                rowCount: entry.rowCount,
              }).catch(() => undefined)
            )
          );
        }
      } catch (err) {
        if (!isMounted) return;
        addNotification({
          title: 'Database sync notice',
          description:
            err instanceof Error
              ? err.message
              : 'Could not load Supabase tables. Verify SQL migrations are applied.',
          tone: 'warning',
        });
      }
    }

    void hydrateFromSupabase();
    return () => {
      isMounted = false;
    };
  }, [user, addNotification]);

  const markNotificationRead = useCallback((id: string) => {
    setReadNotificationIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    setEventNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setEventNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const clearNotifications = useCallback(() => {
    setEventNotifications([]);
  }, []);

  const updateUserProfile = useCallback(
    async (next: Partial<UserProfileInfo>): Promise<{ ok: boolean; error?: string }> => {
      const nextName =
        next.fullName !== undefined
          ? sanitizePlainText(next.fullName, 80)
          : userProfile.fullName;

      if (nextName.length < 2) {
        return { ok: false, error: 'Full name must be at least 2 characters.' };
      }

      if (user && supabase) {
        try {
          await updateUserProfileInDb(user.id, nextName);
        } catch (err) {
          return {
            ok: false,
            error: err instanceof Error ? err.message : 'Failed to update user profile.',
          };
        }
      }

      setUserProfile((prev) => ({
        ...prev,
        ...next,
        fullName: nextName,
      }));
      return { ok: true };
    },
    [user, userProfile.fullName]
  );

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const activeTheme = VALID_THEMES.has(workspacePreferences.theme)
      ? workspacePreferences.theme
      : 'dark';
    document.documentElement.classList.toggle('dark', activeTheme === 'dark');
    document.documentElement.setAttribute('data-theme', activeTheme);
    document.documentElement.lang = workspacePreferences.language;
  }, [workspacePreferences.theme, workspacePreferences.language]);

  const updateWorkspacePreferences = useCallback(
    (next: Partial<WorkspacePreferences>) => {
      setWorkspacePreferences((prev) => {
        const nextTheme =
          next.theme === 'light' || next.theme === 'dark' ? next.theme : prev.theme;
        const merged: WorkspacePreferences = {
          language: next.language ?? prev.language,
          theme: nextTheme,
          dateFormat: next.dateFormat ?? prev.dateFormat,
          metrics: { ...prev.metrics, ...(next.metrics ?? {}) },
          notifications: { ...prev.notifications, ...(next.notifications ?? {}) },
        };
        try {
          window.localStorage.setItem(LOCAL_PREFS_STORAGE_KEY, JSON.stringify(merged));
        } catch {
          // ignore localStorage quota errors
        }
        if (user && supabase) {
          void updateUserPreferencesInDb(user.id, merged).catch(() => undefined);
        }
        return merged;
      });
    },
    [user]
  );

  const resetWorkspacePreferences = useCallback(() => {
    setWorkspacePreferences(DEFAULT_WORKSPACE_PREFERENCES);
    try {
      window.localStorage.setItem(
        LOCAL_PREFS_STORAGE_KEY,
        JSON.stringify(DEFAULT_WORKSPACE_PREFERENCES)
      );
    } catch {
      // ignore
    }
    if (user && supabase) {
      void updateUserPreferencesInDb(user.id, DEFAULT_WORKSPACE_PREFERENCES).catch(
        () => undefined
      );
    }
  }, [user]);

  const updateBusinessProfile = useCallback(
    (next: Partial<BusinessProfile>) => {
      setBusinessProfile((prev) => {
        const merged = { ...prev, ...next };
        try {
          window.localStorage.setItem(LOCAL_PROFILE_STORAGE_KEY, JSON.stringify(merged));
        } catch {
          // ignore localStorage errors
        }
        if (activeBusinessId && supabase) {
          void updateBusinessInDb(activeBusinessId, merged).catch((err: unknown) => {
            addNotification({
              title: 'Failed to save business settings',
              description: err instanceof Error ? err.message : 'Database update failed.',
              tone: 'warning',
            });
          });
        }
        return merged;
      });
    },
    [activeBusinessId, addNotification]
  );

  const updateCurrencyConversion = useCallback(
    (next: Partial<CurrencyConversionConfig>) => {
      setCurrencyConversion((prev) => {
        const merged: CurrencyConversionConfig = {
          enabled: next.enabled ?? prev.enabled,
          sourceCurrency: next.sourceCurrency ?? prev.sourceCurrency,
          usdToInrRate:
            typeof next.usdToInrRate === 'number' &&
            Number.isFinite(next.usdToInrRate) &&
            next.usdToInrRate > 0
              ? next.usdToInrRate
              : prev.usdToInrRate,
        };
        setActiveCurrencyConversion(merged);
        try {
          window.localStorage.setItem(LOCAL_CURRENCY_CONV_STORAGE_KEY, JSON.stringify(merged));
        } catch {
          // ignore
        }
        return merged;
      });
    },
    []
  );

  const selectDataset = useCallback((datasetId: string) => {
    const nextId = datasetId || null;
    setSelectedUserDatasetId(nextId);
    try {
      if (nextId) window.localStorage.setItem(LOCAL_SELECTED_DS_KEY, nextId);
      else window.localStorage.removeItem(LOCAL_SELECTED_DS_KEY);
    } catch {
      // ignore localStorage errors
    }
  }, []);

  const addUserDataset = useCallback(
    async (
      dataset: DatasetInfo,
      replaceExistingId?: string,
      onProgress?: (pct: number, stageLabel: string) => void
    ): Promise<{ ok: boolean; error?: string }> => {
      const taggedDataset: DatasetInfo = {
        ...dataset,
        businessId: activeBusinessId ?? 'local-business',
        userId: user?.id ?? 'local-preview',
      };

      if (user && activeBusinessId && supabase) {
        try {
          const metricsForStorage =
            taggedDataset.datasetType === 'sales_transactions'
              ? computeAll25Metrics(
                  extractFinancialInputsFromDatasets([taggedDataset], {
                    preset: 'all',
                    startDate: '',
                    endDate: '',
                  }).current,
                  null,
                  clvAssumptions
                )
              : [];

          const persisted = await persistDatasetToDb(
            activeBusinessId,
            user.id,
            taggedDataset,
            metricsForStorage,
            replaceExistingId,
            onProgress
          );

          setUserDatasets((prev) =>
            replaceExistingId
              ? prev.map((d) => (d.id === replaceExistingId ? persisted : d))
              : [persisted, ...prev]
          );
          setSelectedUserDatasetId((prevSel) => {
            if (replaceExistingId) {
              return prevSel === ALL_USER_DATASETS_ID ? ALL_USER_DATASETS_ID : persisted.id;
            }
            return prevSel ? ALL_USER_DATASETS_ID : persisted.id;
          });
          setDateRange({ preset: 'all', startDate: '', endDate: '' });

          const dsInputs = extractFinancialInputsFromDatasets([persisted], {
            preset: 'all',
            startDate: '',
            endDate: '',
          }).current;
          const autoScenarios = buildAutoWhatIfScenarios(persisted.id, persisted.name, dsInputs);
          if (autoScenarios.length > 0) {
            setSavedScenarios((prev) => [
              ...autoScenarios,
              ...prev.filter((s) => !s.id.startsWith(`scen-auto-${persisted.id}-`)),
            ]);
          }

          setDatasetHistory((prev) => {
            const entry: DatasetHistoryEntry = {
              historyId: `hist-${persisted.id}-${Date.now()}`,
              datasetId: persisted.id,
              name: persisted.name,
              filename: persisted.filename,
              datasetType: persisted.datasetType,
              uploadedAt: persisted.uploadedAt,
              rowCount: persisted.importedRows.length,
              rejectedRows: persisted.validationSummary.rejectedRows,
              dateRangeStart: persisted.dateRangeStart,
              dateRangeEnd: persisted.dateRangeEnd,
              status: 'active',
              snapshot: persisted,
            };
            const nextHistory = [
              entry,
              ...prev.map((item) =>
                item.datasetId === replaceExistingId
                  ? { ...item, status: 'archived' as const }
                  : item
              ),
            ].slice(0, MAX_STORED_HISTORY_ENTRIES);
            writeStoredDatasetHistory(nextHistory);
            return nextHistory;
          });
          return { ok: true };
        } catch (err) {
          const message =
            err instanceof Error ? err.message : 'Failed to save dataset to Supabase.';
          addNotification({
            title: 'Database Import Alert',
            description: message,
            tone: 'warning',
          });
          return { ok: false, error: message };
        }
      }

      // Offline / local preview persistence with simulated chunk progress for responsive feedback
      onProgress?.(40, 'Validating business & user association...');
      await new Promise((r) => setTimeout(r, 120));
      onProgress?.(100, 'Import complete');

      setUserDatasets((prev) => {
        const nextList = replaceExistingId
          ? prev.map((d) => (d.id === replaceExistingId ? taggedDataset : d))
          : [taggedDataset, ...prev];
        try {
          window.localStorage.setItem(LOCAL_DATASETS_STORAGE_KEY, JSON.stringify(nextList));
        } catch {
          // ignore localStorage quota errors for very large data sheets
        }
        return nextList;
      });
      setSelectedUserDatasetId((prevSel) => {
        const nextSelected = replaceExistingId
          ? prevSel === ALL_USER_DATASETS_ID
            ? ALL_USER_DATASETS_ID
            : taggedDataset.id
          : prevSel
            ? ALL_USER_DATASETS_ID
            : taggedDataset.id;
        try {
          window.localStorage.setItem(LOCAL_SELECTED_DS_KEY, nextSelected);
        } catch {
          // ignore
        }
        return nextSelected;
      });
      setDateRange({ preset: 'all', startDate: '', endDate: '' });

      const dsInputs = extractFinancialInputsFromDatasets([taggedDataset], {
        preset: 'all',
        startDate: '',
        endDate: '',
      }).current;
      const autoScenarios = buildAutoWhatIfScenarios(
        taggedDataset.id,
        taggedDataset.name,
        dsInputs
      );
      if (autoScenarios.length > 0) {
        setSavedScenarios((prev) => [
          ...autoScenarios,
          ...prev.filter((s) => !s.id.startsWith(`scen-auto-${taggedDataset.id}-`)),
        ]);
      }

      setDatasetHistory((prev) => {
        const entry: DatasetHistoryEntry = {
          historyId: `hist-${taggedDataset.id}-${Date.now()}`,
          datasetId: taggedDataset.id,
          name: taggedDataset.name,
          filename: taggedDataset.filename,
          datasetType: taggedDataset.datasetType,
          uploadedAt: taggedDataset.uploadedAt,
          rowCount: taggedDataset.importedRows.length,
          rejectedRows: taggedDataset.validationSummary.rejectedRows,
          dateRangeStart: taggedDataset.dateRangeStart,
          dateRangeEnd: taggedDataset.dateRangeEnd,
          status: 'active',
          snapshot: taggedDataset,
        };
        const nextHistory = [
          entry,
          ...prev.map((item) =>
            item.datasetId === replaceExistingId ? { ...item, status: 'archived' as const } : item
          ),
        ].slice(0, MAX_STORED_HISTORY_ENTRIES);
        writeStoredDatasetHistory(nextHistory);
        return nextHistory;
      });
      return { ok: true };
    },
    [
      user,
      activeBusinessId,
      clvAssumptions,
      addNotification,
    ]
  );

  const renameUserDataset = useCallback(
    async (datasetId: string, newName: string): Promise<{ ok: boolean; error?: string }> => {
      const trimmed = newName.trim();
      if (!trimmed) return { ok: false, error: 'Dataset name cannot be empty.' };

      const duplicate = userDatasets.some(
        (d) => d.id !== datasetId && d.name.trim().toLowerCase() === trimmed.toLowerCase()
      );
      if (duplicate) {
        return { ok: false, error: 'Another dataset in this business already uses that name.' };
      }

      if (user && supabase) {
        try {
          await renameDatasetInDb(datasetId, trimmed);
        } catch (err) {
          return {
            ok: false,
            error: err instanceof Error ? err.message : 'Failed to rename dataset.',
          };
        }
      }

      setUserDatasets((prev) => {
        const next = prev.map((d) => (d.id === datasetId ? { ...d, name: trimmed } : d));
        if (!user) {
          try {
            window.localStorage.setItem(LOCAL_DATASETS_STORAGE_KEY, JSON.stringify(next));
          } catch {
            // ignore
          }
        }
        return next;
      });
      setDatasetHistory((prev) => {
        const next = prev.map((h) => (h.datasetId === datasetId ? { ...h, name: trimmed } : h));
        writeStoredDatasetHistory(next);
        return next;
      });
      return { ok: true };
    },
    [userDatasets, user]
  );

  const deleteUserDataset = useCallback(
    (datasetId: string) => {
      setUserDatasets((prev) => {
        const remaining = prev.filter((d) => d.id !== datasetId);
        let nextSelected = selectedUserDatasetId;
        if (selectedUserDatasetId === datasetId || remaining.length <= 1) {
          nextSelected = remaining[0]?.id ?? null;
          setSelectedUserDatasetId(nextSelected);
        }
        if (!user) {
          try {
            window.localStorage.setItem(LOCAL_DATASETS_STORAGE_KEY, JSON.stringify(remaining));
            if (nextSelected) window.localStorage.setItem(LOCAL_SELECTED_DS_KEY, nextSelected);
            else window.localStorage.removeItem(LOCAL_SELECTED_DS_KEY);
          } catch {
            // ignore
          }
        }
        return remaining;
      });
      setDatasetHistory((prev) => {
        const next = prev.map((h) =>
          h.datasetId === datasetId ? { ...h, status: 'archived' as const } : h
        );
        writeStoredDatasetHistory(next);
        return next;
      });

      if (user && supabase) {
        void deleteDatasetFromDb(datasetId).catch((err: unknown) => {
          addNotification({
            title: 'Database Delete Alert',
            description: err instanceof Error ? err.message : 'Could not delete dataset.',
            tone: 'warning',
          });
        });
      }
    },
    [selectedUserDatasetId, user, addNotification]
  );

  const restoreDatasetFromHistory = useCallback(
    (historyId: string) => {
      const target = datasetHistory.find((h) => h.historyId === historyId);
      if (!target) return;
      const restored = target.snapshot;
      setUserDatasets((prev) => {
        const exists = prev.some((d) => d.id === restored.id);
        const nextList = exists ? prev : [restored, ...prev];
        if (!user) {
          try {
            window.localStorage.setItem(LOCAL_DATASETS_STORAGE_KEY, JSON.stringify(nextList));
          } catch {
            // ignore
          }
        }
        return nextList;
      });
      setSelectedUserDatasetId(restored.id);
      try {
        window.localStorage.setItem(LOCAL_SELECTED_DS_KEY, restored.id);
      } catch {
        // ignore
      }
      setDatasetHistory((prev) => {
        const next = prev.map((h) =>
          h.datasetId === restored.id ? { ...h, status: 'active' as const } : h
        );
        writeStoredDatasetHistory(next);
        return next;
      });
    },
    [datasetHistory, user]
  );

  const deleteDatasetHistoryEntry = useCallback((historyId: string) => {
    setDatasetHistory((prev) => {
      const next = prev.filter((h) => h.historyId !== historyId);
      writeStoredDatasetHistory(next);
      return next;
    });
  }, []);

  const clearDatasetHistory = useCallback(() => {
    setDatasetHistory([]);
    writeStoredDatasetHistory([]);
  }, []);

  const isAllUserDatasetsSelected =
    selectedUserDatasetId === ALL_USER_DATASETS_ID && userDatasets.length > 1;

  const activeDataset = useMemo<DatasetInfo | null>(() => {
    if (isAllUserDatasetsSelected) {
      return (
        userDatasets.find((d) => d.datasetType === 'sales_transactions') ?? userDatasets[0] ?? null
      );
    }
    if (!selectedUserDatasetId) {
      return userDatasets[0] ?? null;
    }
    return userDatasets.find((d) => d.id === selectedUserDatasetId) ?? userDatasets[0] ?? null;
  }, [isAllUserDatasetsSelected, selectedUserDatasetId, userDatasets]);

  const activeAnalysisDatasets = useMemo<DatasetInfo[]>(() => {
    if (isAllUserDatasetsSelected) return userDatasets;
    return activeDataset ? [activeDataset] : [];
  }, [isAllUserDatasetsSelected, userDatasets, activeDataset]);

  const { current: filteredRecords, previous: previousRecords } = useMemo(() => {
    const salesDatasets = activeAnalysisDatasets.filter(
      (d) => d.datasetType === 'sales_transactions'
    );
    const combined = salesDatasets.flatMap((d) => d.records);
    if (combined.length === 0) return { current: [], previous: [] };
    return filterSalesRecordsByDateRange(combined, dateRange);
  }, [activeAnalysisDatasets, dateRange]);

  const { current: financialInputs, previous: previousFinancialInputs } = useMemo(() => {
    if (activeAnalysisDatasets.length === 0) {
      return extractFinancialInputsFromDatasets([], dateRange);
    }
    return extractFinancialInputsFromDatasets(activeAnalysisDatasets, dateRange);
  }, [activeAnalysisDatasets, dateRange]);

  const computedMetrics = useMemo(() => {
    if (activeAnalysisDatasets.length === 0) return [];
    return computeAll25Metrics(financialInputs, previousFinancialInputs, clvAssumptions);
  }, [activeAnalysisDatasets, financialInputs, previousFinancialInputs, clvAssumptions]);

  const saveScenario = useCallback(
    (scenario: Omit<SavedScenario, 'id' | 'createdAt'>) => {
      const localScenario: SavedScenario = {
        ...scenario,
        id: `scen-${Date.now()}`,
        createdAt: new Date().toISOString(),
      };
      setSavedScenarios((prev) => [localScenario, ...prev]);

      if (user && activeBusinessId && supabase) {
        void saveScenarioToDb(activeBusinessId, user.id, scenario)
          .then((persisted) => {
            if (!persisted) return;
            setSavedScenarios((prev) =>
              prev.map((s) => (s.id === localScenario.id ? persisted : s))
            );
          })
          .catch((err: unknown) => {
            addNotification({
              title: 'Scenario save notice',
              description: err instanceof Error ? err.message : 'Could not persist scenario.',
              tone: 'warning',
            });
          });
      }

      addNotification({
        title: 'What-If scenario saved',
        description: `Saved "${localScenario.name}" for comparison.`,
        tone: 'success',
      });
    },
    [user, activeBusinessId, addNotification]
  );

  const renameScenario = useCallback(
    async (id: string, newName: string): Promise<{ ok: boolean; error?: string }> => {
      const trimmed = newName.trim();
      if (!trimmed) return { ok: false, error: 'Scenario name cannot be empty.' };

      if (user && supabase && !id.startsWith('scen-')) {
        try {
          await renameScenarioInDb(id, trimmed);
        } catch (err) {
          return {
            ok: false,
            error: err instanceof Error ? err.message : 'Failed to rename scenario.',
          };
        }
      }

      setSavedScenarios((prev) =>
        prev.map((s) => (s.id === id ? { ...s, name: trimmed } : s))
      );
      return { ok: true };
    },
    [user]
  );

  const deleteScenario = useCallback(
    (id: string) => {
      setSavedScenarios((prev) => prev.filter((s) => s.id !== id));
      if (user && supabase && !id.startsWith('scen-')) {
        void deleteScenarioFromDb(id).catch(() => undefined);
      }
    },
    [user]
  );

  const recordExportLog = useCallback(
    (log: Omit<ExportLogItem, 'id' | 'createdAt'>) => {
      const nextEntry: ExportLogItem = {
        ...log,
        id: `exp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        createdAt: new Date().toISOString(),
      };
      setExportLogs((prev) => {
        const next = [nextEntry, ...prev].slice(0, MAX_STORED_EXPORT_LOGS);
        writeStoredExportLogs(next);
        return next;
      });

      if (user && activeBusinessId && supabase) {
        const dbDatasetId =
          activeDataset && activeDataset.source === 'user' ? activeDataset.id : null;
        void recordReportToDb(activeBusinessId, user.id, dbDatasetId, log).catch(
          (err: unknown) => {
            addNotification({
              title: 'Export saved locally (cloud sync pending)',
              description:
                err instanceof Error
                  ? err.message
                  : 'Could not sync report audit log to Supabase.',
              tone: 'warning',
            });
          }
        );
      }

      if (workspacePreferences.notifications.reportExports) {
        addNotification({
          title: `${log.format} report exported`,
          description: `Downloaded ${log.filename}.`,
          tone: 'success',
        });
      }
    },
    [user, activeBusinessId, activeDataset, addNotification, workspacePreferences.notifications.reportExports]
  );

  const clearExportLogs = useCallback(() => {
    setExportLogs([]);
    writeStoredExportLogs([]);
    if (user && activeBusinessId && supabase) {
      void clearReportsFromDb(activeBusinessId).catch(() => undefined);
    }
  }, [user, activeBusinessId]);

  const graphPerformanceNotifications = useMemo<NotificationItem[]>(() => {
    if (
      activeAnalysisDatasets.length === 0 ||
      !workspacePreferences.notifications.performanceAlerts
    ) {
      return [];
    }

    const perf = analyzeBusinessPerformance(
      activeAnalysisDatasets,
      dateRange,
      computedMetrics,
      DEFAULT_MONITORING_THRESHOLDS,
      businessProfile.currency
    );

    const revMetric = computedMetrics.find((m) => m.id === 'revenue');
    const netMetric = computedMetrics.find((m) => m.id === 'net_profit');
    const gpMetric = computedMetrics.find((m) => m.id === 'gross_profit');
    const ebitdaMetric = computedMetrics.find((m) => m.id === 'ebitda');
    const totalCost =
      (financialInputs.cogs ?? 0) +
      (financialInputs.operatingExpenses ?? 0) +
      (financialInputs.marketingSpend ?? 0) +
      (financialInputs.interestExpense ?? 0) +
      (financialInputs.taxExpense ?? 0);
    const hasCosts = financialInputs.cogs !== null || financialInputs.operatingExpenses !== null;
    const profitLossVal =
      netMetric?.status === 'computed' && netMetric.value !== null
        ? netMetric.value
        : revMetric?.status === 'computed' && revMetric.value !== null && hasCosts
          ? revMetric.value - totalCost
          : null;

    const revText =
      revMetric?.status === 'computed'
        ? formatMetricValue(
            revMetric.value,
            revMetric.unit,
            businessProfile.currency,
            workspacePreferences.metrics
          )
        : 'N/A';
    const gpText =
      gpMetric?.status === 'computed'
        ? formatMetricValue(
            gpMetric.value,
            gpMetric.unit,
            businessProfile.currency,
            workspacePreferences.metrics
          )
        : 'N/A';

    const alerts: NotificationItem[] = [];

    // 1. Data validation alert if any rows were rejected
    const totalRejected = activeAnalysisDatasets.reduce(
      (sum, ds) => sum + ds.validationSummary.rejectedRows,
      0
    );
    if (totalRejected > 0) {
      alerts.push({
        id: `alert-validation-${activeDataset?.id ?? 'all'}`,
        title: 'Data Validation Alert',
        description: `${totalRejected} invalid row${totalRejected === 1 ? '' : 's'} skipped during validation. Check History for dataset details.`,
        timestamp: activeDataset?.uploadedAt ?? 'active',
        read: false,
        tone: 'warning',
        category: 'performance',
        actionPath: '/history',
      });
    }

    // 2. Operating / Net Loss alert
    if (profitLossVal !== null && profitLossVal < 0) {
      alerts.push({
        id: `alert-loss-${activeDataset?.id ?? 'all'}`,
        title: 'Financial Loss Alert',
        description: `Operating costs exceed revenue by ${formatMetricValue(
          Math.abs(profitLossVal),
          'currency',
          businessProfile.currency,
          workspacePreferences.metrics
        )}. Review expenses in Business Performance.`,
        timestamp: activeDataset?.uploadedAt ?? 'active',
        read: false,
        tone: 'warning',
        category: 'performance',
        actionPath: '/performance',
      });
    }

    // 3. Missing column alert for EBITDA when D&A isn't provided
    if (ebitdaMetric?.status === 'unavailable' && revMetric?.status === 'computed') {
      alerts.push({
        id: `alert-ebitda-missing-${activeDataset?.id ?? 'all'}`,
        title: 'Missing Data Alert: EBITDA',
        description: `Missing columns (${ebitdaMetric.missingFields.join(', ')}) required to calculate EBITDA.`,
        timestamp: activeDataset?.uploadedAt ?? 'active',
        read: false,
        tone: 'info',
        category: 'performance',
        actionPath: '/analytics',
      });
    }

    // 4. Performance & anomaly alerts from performanceMonitor
    for (const alert of perf.alerts.slice(0, 5)) {
      alerts.push({
        id: `perf-alert-${alert.id}`,
        title: `${alert.metricName} Alert (${alert.observedValue})`,
        description: alert.reason,
        timestamp: alert.timePeriod || 'active',
        read: false,
        tone:
          alert.severity === 'positive'
            ? 'success'
            : alert.severity === 'critical' || alert.severity === 'warning'
              ? 'warning'
              : 'info',
        category: 'performance',
        actionPath: '/performance',
      });
    }

    // 5. Healthy summary alert when no negative anomalies/missing alerts fired
    if (alerts.length === 0) {
      alerts.push({
        id: `alert-healthy-${activeDataset?.id ?? 'all'}`,
        title: 'Financial Alert: All Checks Healthy',
        description: `No anomalies detected. Revenue: ${revText} • Gross Profit: ${gpText}.`,
        timestamp: activeDataset?.uploadedAt ?? 'active',
        read: false,
        tone: 'success',
        category: 'performance',
        actionPath: '/dashboard',
      });
    }

    return alerts;
  }, [
    activeAnalysisDatasets,
    activeDataset,
    businessProfile.currency,
    computedMetrics,
    dateRange,
    financialInputs.cogs,
    financialInputs.interestExpense,
    financialInputs.marketingSpend,
    financialInputs.operatingExpenses,
    financialInputs.taxExpense,
    workspacePreferences.metrics,
    workspacePreferences.notifications.performanceAlerts,
  ]);

  const notifications = useMemo<NotificationItem[]>(() => {
    const combined = [...graphPerformanceNotifications, ...eventNotifications].filter(
      (n) => !dismissedNotificationIds.includes(n.id)
    );
    return combined.map((n) => ({
      ...n,
      read: n.read || readNotificationIds.includes(n.id),
    }));
  }, [graphPerformanceNotifications, eventNotifications, dismissedNotificationIds, readNotificationIds]);

  const markAllNotificationsReadSynced = useCallback(() => {
    markAllNotificationsRead();
    setReadNotificationIds((prev) => {
      const next = new Set(prev);
      for (const n of notifications) next.add(n.id);
      return Array.from(next);
    });
  }, [markAllNotificationsRead, notifications]);

  const clearAllNotificationsSynced = useCallback(() => {
    clearNotifications();
    setDismissedNotificationIds((prev) => {
      const next = new Set(prev);
      for (const n of notifications) next.add(n.id);
      return Array.from(next);
    });
  }, [clearNotifications, notifications]);

  const unreadNotificationCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const value = useMemo<WorkspaceContextValue>(
    () => ({
      userProfile,
      updateUserProfile,
      businessProfile,
      updateBusinessProfile,
      currencyConversion,
      updateCurrencyConversion,
      workspacePreferences,
      updateWorkspacePreferences,
      resetWorkspacePreferences,
      userDatasets,
      activeBusinessId,
      activeDataset,
      activeAnalysisDatasets,
      isAllUserDatasetsSelected,
      selectDataset,
      addUserDataset,
      renameUserDataset,
      deleteUserDataset,
      datasetHistory,
      restoreDatasetFromHistory,
      deleteDatasetHistoryEntry,
      clearDatasetHistory,
      dateRange,
      setDateRange,
      clvAssumptions,
      setClvAssumptions,
      financialInputs,
      filteredRecords,
      previousRecords,
      computedMetrics,
      notifications,
      unreadNotificationCount,
      markNotificationRead,
      markAllNotificationsRead: markAllNotificationsReadSynced,
      clearNotifications: clearAllNotificationsSynced,
      addNotification,
      requestedGraphPopOut,
      setRequestedGraphPopOut,
      savedScenarios,
      saveScenario,
      renameScenario,
      deleteScenario,
      exportLogs,
      recordExportLog,
      clearExportLogs,
      isRightAiOpen,
      setRightAiOpen,
      isMobileAiOpen,
      setIsMobileAiOpen,
      openRightAiPanel,
    }),
    [
      userProfile,
      updateUserProfile,
      businessProfile,
      updateBusinessProfile,
      currencyConversion,
      updateCurrencyConversion,
      workspacePreferences,
      updateWorkspacePreferences,
      resetWorkspacePreferences,
      userDatasets,
      activeBusinessId,
      activeDataset,
      activeAnalysisDatasets,
      isAllUserDatasetsSelected,
      selectDataset,
      addUserDataset,
      renameUserDataset,
      deleteUserDataset,
      datasetHistory,
      restoreDatasetFromHistory,
      deleteDatasetHistoryEntry,
      clearDatasetHistory,
      dateRange,
      clvAssumptions,
      financialInputs,
      filteredRecords,
      previousRecords,
      computedMetrics,
      notifications,
      unreadNotificationCount,
      markNotificationRead,
      markAllNotificationsReadSynced,
      clearAllNotificationsSynced,
      addNotification,
      requestedGraphPopOut,
      savedScenarios,
      saveScenario,
      renameScenario,
      deleteScenario,
      exportLogs,
      recordExportLog,
      clearExportLogs,
      isRightAiOpen,
      isMobileAiOpen,
      openRightAiPanel,
    ]
  );

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}
