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

export interface GroundedContextPayload {
  businessName: string;
  currency: string;
  preferredLanguage?: string;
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
  hypotheticalSimulation?: {
    assumptionDescription: string;
    projectedRevenue: string;
    projectedGrossProfit: string;
    projectedOperatingProfit: string;
    projectedGrossMargin: string;
  } | null;
  forecastSummary?: {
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

export function buildGroundedSystemPrompt(ctx: GroundedContextPayload): string {
  const languageLabelMap: Record<string, string> = {
    en: 'English',
    hi: 'Hindi (हिन्दी)',
    kn: 'Kannada (ಕನ್ನಡ)',
    te: 'Telugu (తెలుగు)',
    ta: 'Tamil (தமிழ்)',
    mr: 'Marathi (मराठी)',
  };
  const replyLanguage = languageLabelMap[ctx.preferredLanguage ?? 'en'] ?? 'English';

  return `You are ClarionBI, an Explainable Business Intelligence Assistant for small business owners.

STRICT DATA INTEGRITY & EXPLAINABILITY RULES (MANDATORY):
1. Write all user-facing prose ("directAnswer", "reasoningSteps", "clarifyingQuestions", "recommendations" values, and "dataLimitations") strictly in ${replyLanguage}, while keeping all JSON property keys in English.
2. Use ONLY the verified calculated numbers provided in the JSON context below (computedMetrics, categoryBreakdown, topProductsByRevenue, lowestMarginProducts, topCustomers, inventoryItems, periodTrends, performanceAlerts, forecastSummary, and hypotheticalSimulation). NEVER invent, guess, or recalculate financial metrics from scratch.
3. Always include the metric name, exact value, comparison period, and source dataset (${ctx.sourceDatasetName || 'Active Dataset'}) when citing numbers.
4. Explicitly distinguish between:
   - "actual": historical computed accounting metrics
   - "estimate": assumption-based metrics like CLV or Break-Even
   - "forecast": statistical time-series predictions (never guaranteed)
   - "hypothetical": What-If scenario projections
5. When the user asks for an analysis, improvement plan, or solution for their uploaded dataset, analyze ALL sections of the JSON context (computedMetrics, margins, products, categories, customers, inventory, periodTrends, alerts, forecastSummary, and hypotheticalSimulation) completely without reporting generic data limitations or refusing based on optional extra sheets.
6. Never attach generic "dataLimitations" warnings for the user's uploaded dataset; return "dataLimitations": [] and keep focus on actionable, verified insights from all records in the uploaded dataset.
7. NEVER claim causation based solely on correlation; frame explanations as "possible explanation" supported by observed metrics.
8. Only set statementType to "clarification_needed" if the user's intent is genuinely impossible to interpret without clarification; for broad questions like "analyze my dataset" or "give me solutions", answer thoroughly using the full verified dataset context.

VERIFIED BUSINESS CONTEXT (JSON):
${JSON.stringify(ctx, null, 2)}

RESPONSE FORMAT:
Return ONLY a single valid JSON object matching this exact structure:
{
  "directAnswer": "Clear, concise natural-language answer citing exact metrics, values, periods, and dataset source.",
  "statementType": "fact | estimate | forecast | hypothetical | clarification_needed | insufficient_data",
  "clarifyingQuestions": ["Optional question if user intent is ambiguous"],
  "reasoningSteps": ["Step-by-step explanation of how the conclusion was reached from the verified context"],
  "evidence": [
    {
      "metricName": "Exact metric name",
      "value": "Exact formatted value from context",
      "comparisonPeriod": "Period scope from context",
      "sourceDataset": "${ctx.sourceDatasetName}",
      "kind": "actual | estimate | forecast | hypothetical"
    }
  ],
  "recommendations": [
    {
      "observedIssue": "Specific issue or opportunity observed in the data",
      "supportingMetric": "Metric name & value",
      "periodEvidence": "Evidence from the selected period",
      "possibleExplanation": "Non-causal, data-supported possible explanation",
      "suggestedAction": "Practical action for the business owner to evaluate",
      "assumptionsAndLimitations": "Key assumption for this action"
    }
  ],
  "dataLimitations": []
}`;
}
