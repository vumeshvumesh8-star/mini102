import type { LanguageCode } from '@/types/bi';

export type AiStatementType =
  | 'fact'
  | 'estimate'
  | 'forecast'
  | 'hypothetical'
  | 'clarification_needed'
  | 'insufficient_data';

export interface AiEvidenceItem {
  metricName: string;
  value: string;
  comparisonPeriod: string;
  sourceDataset: string;
  kind: 'actual' | 'estimate' | 'forecast' | 'hypothetical';
}

export interface AiRecommendationItem {
  observedIssue: string;
  supportingMetric: string;
  periodEvidence: string;
  possibleExplanation: string;
  suggestedAction: string;
  assumptionsAndLimitations: string;
}

export interface ExplainableAiResponse {
  directAnswer: string;
  statementType: AiStatementType;
  clarifyingQuestions: string[];
  reasoningSteps: string[];
  evidence: AiEvidenceItem[];
  recommendations: AiRecommendationItem[];
  dataLimitations: string[];
  providerMetadata?: {
    provider?: string;
    model?: string;
    fallbackUsed?: boolean;
  };
}

export interface DeterministicLookupEntry {
  label: string;
  value: string;
  detail: string;
  kind?: string;
}

export interface DeterministicLookupResult {
  summary: string;
  entries: DeterministicLookupEntry[];
  sourceDataset: string;
  period: string;
}

export interface AiChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'error';
  content: string;
  explainability?: ExplainableAiResponse;
  deterministicLookup?: DeterministicLookupResult;
  errorCode?: string;
  timestamp: string;
}

export interface AiConversationThread {
  id: string;
  title: string;
  datasetContextId: string;
  createdAt: string;
  updatedAt: string;
  messages: AiChatMessage[];
}

export interface GroundedMetricItem {
  id: string;
  name: string;
  value: string;
  kind: 'actual' | 'estimate';
  comparisonPeriod: string;
  deltaPct: string;
  formula: string;
  sourceDataset: string;
}

export interface GroundedAiContext {
  businessName: string;
  currency: string;
  preferredLanguage?: LanguageCode;
  sourceDatasetName: string;
  isDemoData: boolean;
  calculationPeriod: string;
  computedMetrics: GroundedMetricItem[];
  missingMetrics: Array<{ name: string; reason: string }>;
  topProductsByRevenue: Array<{ productName: string; revenue: string; marginPct: number }>;
  lowestMarginProducts: Array<{ productName: string; revenue: string; marginPct: number }>;
  latestVsPriorPeriod: {
    latestLabel: string;
    priorLabel: string;
    latestRevenue: string;
    priorRevenue: string;
    revenueDeltaPct: string;
    latestNetProfit: string;
    priorNetProfit: string;
  } | null;
  performanceAlerts: Array<{
    metricName: string;
    severity: string;
    observedValue: string;
    comparisonValue: string;
    timePeriod: string;
    reason: string;
  }>;
  hypotheticalSimulation: {
    assumptionDescription: string;
    projectedRevenue: string;
    projectedGrossProfit: string;
    projectedOperatingProfit: string;
    projectedGrossMargin: string;
  } | null;
  forecastSummary: {
    targetLabel: string;
    modelUsed: string;
    dataPeriodUsed: string;
    nextPeriodEstimate: string;
    holdoutMae: string;
    holdoutRmse: string;
  } | null;
  datasetSummary?: {
    totalDatasets: number;
    datasetTypes: string[];
    totalRows: number;
    availableColumns: string[];
  };
  categoryBreakdown?: Array<{
    category: string;
    revenue: string;
    grossProfit: string;
    marginPct: number;
    sharePct: number;
    orders: number;
  }>;
  topCustomers?: Array<{
    customerLabel: string;
    revenue: string;
    orders: number;
  }>;
  inventoryItems?: Array<{
    label: string;
    inventoryValue: string;
    quantityOnHand: number | null;
    reorderLevel: number | null;
  }>;
  periodTrends?: Array<{
    period: string;
    revenue: string;
    cogs: string;
    operatingExpenses: string;
    grossProfit: string;
    netProfit: string;
  }>;
}
