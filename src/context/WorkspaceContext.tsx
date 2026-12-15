import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { DEFAULT_CLV_ASSUMPTIONS } from '@/analytics/calculators';
import {
  extractFinancialInputsFromDatasets,
  filterSalesRecordsByDateRange,
} from '@/analytics/inputExtractor';
import { computeAll25Metrics } from '@/analytics/metricEngine';
import { useAuth } from '@/context/useAuth';
import {
  setActiveCurrencyConversion,
  type CurrencyConversionConfig,
} from '@/lib/formatters';
import { supabase } from '@/lib/supabase';
import {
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
  DatasetInfo,
  DateRangeFilter,
  ExportLogItem,
  NotificationItem,
  SavedScenario,
  UserProfileInfo,
  WorkspacePreferences,
} from '@/types/bi';
import { WorkspaceContext, type WorkspaceContextValue } from './useWorkspace';

const INITIAL_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'notif-welcome',
    title: 'Workspace initialized',
    description:
      'Upload a business data sheet to calculate your 25 explainable metrics and apply insights across every module.',
    timestamp: new Date().toISOString(),
    read: false,
    tone: 'info',
  },
];

export const ALL_USER_DATASETS_ID = '__all_user_datasets__';
const LOCAL_PREFS_STORAGE_KEY = 'clarionbi.workspace_preferences.v1';
const LOCAL_PROFILE_STORAGE_KEY = 'clarionbi.business_profile.v1';
const LOCAL_CURRENCY_CONV_STORAGE_KEY = 'clarionbi.currency_conversion.v1';
const LOCAL_DATASETS_STORAGE_KEY = 'clarionbi.local_datasets.v1';
const LOCAL_SELECTED_DS_KEY = 'clarionbi.selected_dataset.v1';
const VALID_THEMES = new Set(['dark', 'light', 'ocean', 'emerald', 'sunset']);
const VALID_CURRENCIES = new Set<CurrencyCode>(['INR', 'USD', 'EUR', 'GBP']);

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

function readStoredPreferences(): WorkspacePreferences {
  if (typeof window === 'undefined') return DEFAULT_WORKSPACE_PREFERENCES;
  try {
    const raw = window.localStorage.getItem(LOCAL_PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_WORKSPACE_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<WorkspacePreferences>;
    const resolvedTheme =
      parsed.theme && VALID_THEMES.has(parsed.theme)
        ? parsed.theme
        : DEFAULT_WORKSPACE_PREFERENCES.theme;
    return {
      language: parsed.language ?? DEFAULT_WORKSPACE_PREFERENCES.language,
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
  const [selectedUserDatasetId, setSelectedUserDatasetId] = useState<string | null>(() =>
    user ? null : readStoredSelectedDatasetId()
  );

  const [dateRange, setDateRange] = useState<DateRangeFilter>({
    preset: 'all',
    startDate: '',
    endDate: '',
  });
  const [clvAssumptions, setClvAssumptions] = useState(DEFAULT_CLV_ASSUMPTIONS);

  const [notifications, setNotifications] = useState<NotificationItem[]>(INITIAL_NOTIFICATIONS);
  const [savedScenarios, setSavedScenarios] = useState<SavedScenario[]>([]);
  const [exportLogs, setExportLogs] = useState<ExportLogItem[]>([]);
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
      setNotifications((prev) => [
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
            language: remotePrefs.language ?? prev.language,
            theme: remotePrefs.theme ?? prev.theme,
            dateFormat: remotePrefs.dateFormat ?? prev.dateFormat,
            metrics: { ...prev.metrics, ...(remotePrefs.metrics ?? {}) },
            notifications: { ...prev.notifications, ...(remotePrefs.notifications ?? {}) },
          }));
        }

        setUserDatasets(datasets);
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
        setExportLogs(reports);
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

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const clearNotifications = useCallback(() => {
    setNotifications([]);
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
    document.documentElement.classList.toggle('dark', activeTheme !== 'light');
    document.documentElement.setAttribute('data-theme', activeTheme);
    document.documentElement.lang = workspacePreferences.language;
  }, [workspacePreferences.theme, workspacePreferences.language]);

  const updateWorkspacePreferences = useCallback(
    (next: Partial<WorkspacePreferences>) => {
      setWorkspacePreferences((prev) => {
        const merged: WorkspacePreferences = {
          language: next.language ?? prev.language,
          theme: next.theme ?? prev.theme,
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

          if (workspacePreferences.notifications.uploadValidation) {
            addNotification({
              title: 'Dataset synced to PostgreSQL',
              description: `${persisted.name} (${persisted.importedRows.length} imported, ${persisted.validationSummary.rejectedRows} rejected).`,
              tone: 'success',
            });
          }
          return { ok: true };
        } catch (err) {
          const message =
            err instanceof Error ? err.message : 'Failed to save dataset to Supabase.';
          addNotification({
            title: 'Database import failed',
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

      if (workspacePreferences.notifications.uploadValidation) {
        addNotification({
          title: replaceExistingId ? 'Dataset replaced' : 'Dataset imported',
          description: `${taggedDataset.name}: ${taggedDataset.importedRows.length} imported, ${taggedDataset.validationSummary.rejectedRows} rejected.`,
          tone: 'success',
        });
      }
      return { ok: true };
    },
    [
      user,
      activeBusinessId,
      clvAssumptions,
      addNotification,
      workspacePreferences.notifications.uploadValidation,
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
      addNotification({
        title: 'Dataset renamed',
        description: `Renamed dataset to "${trimmed}".`,
        tone: 'info',
      });
      return { ok: true };
    },
    [userDatasets, user, addNotification]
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

      if (user && supabase) {
        void deleteDatasetFromDb(datasetId).catch((err: unknown) => {
          addNotification({
            title: 'Database delete failed',
            description: err instanceof Error ? err.message : 'Could not delete dataset.',
            tone: 'warning',
          });
        });
      }

      addNotification({
        title: 'Dataset removed',
        description: 'The selected user dataset was deleted.',
        tone: 'warning',
      });
    },
    [selectedUserDatasetId, user, addNotification]
  );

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
      setExportLogs((prev) => [
        {
          ...log,
          id: `exp-${Date.now()}`,
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);

      if (user && activeBusinessId && supabase) {
        const dbDatasetId =
          activeDataset && activeDataset.source === 'user' ? activeDataset.id : null;
        void recordReportToDb(activeBusinessId, user.id, dbDatasetId, log).catch(() => undefined);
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
  }, []);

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
      markAllNotificationsRead,
      clearNotifications,
      addNotification,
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
      dateRange,
      clvAssumptions,
      financialInputs,
      filteredRecords,
      previousRecords,
      computedMetrics,
      notifications,
      unreadNotificationCount,
      markAllNotificationsRead,
      clearNotifications,
      addNotification,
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
