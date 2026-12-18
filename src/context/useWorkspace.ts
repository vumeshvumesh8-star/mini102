import { createContext, useContext } from 'react';
import type { CurrencyConversionConfig } from '@/lib/formatters';
import type {
  BusinessProfile,
  BusinessRecord,
  ClvAssumptions,
  DatasetHistoryEntry,
  DatasetInfo,
  DateRangeFilter,
  ExportLogItem,
  FinancialInputs,
  MetricResult,
  NotificationItem,
  SavedScenario,
  UserProfileInfo,
  WorkspacePreferences,
} from '@/types/bi';

export interface WorkspaceContextValue {
  userProfile: UserProfileInfo;
  updateUserProfile: (next: Partial<UserProfileInfo>) => Promise<{ ok: boolean; error?: string }>;

  businessProfile: BusinessProfile;
  updateBusinessProfile: (next: Partial<BusinessProfile>) => void;

  currencyConversion: CurrencyConversionConfig;
  updateCurrencyConversion: (next: Partial<CurrencyConversionConfig>) => void;

  workspacePreferences: WorkspacePreferences;
  updateWorkspacePreferences: (next: Partial<WorkspacePreferences>) => void;
  resetWorkspacePreferences: () => void;

  /** Actual user-uploaded datasets only. */
  userDatasets: DatasetInfo[];

  activeBusinessId: string | null;
  activeDataset: DatasetInfo | null;
  activeAnalysisDatasets: DatasetInfo[];
  isAllUserDatasetsSelected: boolean;
  selectDataset: (datasetId: string) => void;
  addUserDataset: (
    dataset: DatasetInfo,
    replaceExistingId?: string,
    onProgress?: (pct: number, stageLabel: string) => void
  ) => Promise<{ ok: boolean; error?: string }>;
  renameUserDataset: (datasetId: string, newName: string) => Promise<{ ok: boolean; error?: string }>;
  deleteUserDataset: (datasetId: string) => void;
  datasetHistory: DatasetHistoryEntry[];
  restoreDatasetFromHistory: (historyId: string) => void;
  deleteDatasetHistoryEntry: (historyId: string) => void;
  clearDatasetHistory: () => void;

  dateRange: DateRangeFilter;
  setDateRange: (next: DateRangeFilter) => void;
  clvAssumptions: ClvAssumptions;
  setClvAssumptions: (next: ClvAssumptions) => void;
  financialInputs: FinancialInputs;
  filteredRecords: BusinessRecord[];
  previousRecords: BusinessRecord[];
  computedMetrics: MetricResult[];

  notifications: NotificationItem[];
  unreadNotificationCount: number;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  clearNotifications: () => void;
  addNotification: (item: Omit<NotificationItem, 'id' | 'timestamp' | 'read'>) => void;

  requestedGraphPopOut: string | null;
  setRequestedGraphPopOut: (graphId: string | null) => void;

  savedScenarios: SavedScenario[];
  saveScenario: (scenario: Omit<SavedScenario, 'id' | 'createdAt'>) => void;
  renameScenario: (id: string, newName: string) => Promise<{ ok: boolean; error?: string }>;
  deleteScenario: (id: string) => void;

  exportLogs: ExportLogItem[];
  recordExportLog: (log: Omit<ExportLogItem, 'id' | 'createdAt'>) => void;
  clearExportLogs: () => void;

  isRightAiOpen: boolean;
  setRightAiOpen: (open: boolean | ((prev: boolean) => boolean)) => void;
  isMobileAiOpen: boolean;
  setIsMobileAiOpen: (open: boolean | ((prev: boolean) => boolean)) => void;
  openRightAiPanel: () => void;
}

export const WorkspaceContext = createContext<WorkspaceContextValue | undefined>(undefined);

export function useOptionalWorkspace(): WorkspaceContextValue | undefined {
  return useContext(WorkspaceContext);
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error('useWorkspace must be used inside a WorkspaceProvider');
  }
  return ctx;
}
