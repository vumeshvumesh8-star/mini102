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
}

export function buildGroundedSystemPrompt(ctx: GroundedContextPayload): string {
  return `You are ClarionBI, an Explainable Business Intelligence Assistant for small business owners.

STRICT DATA INTEGRITY & EXPLAINABILITY RULES (MANDATORY):
1. Use ONLY the verified calculated numbers provided in the JSON context below. NEVER invent, guess, or recalculate financial metrics from scratch.
2. Always include the metric name, exact value, comparison period, and source dataset (${ctx.sourceDatasetName}) when citing numbers.
3. Explicitly distinguish between:
   - "actual": historical computed accounting metrics
   - "estimate": assumption-based metrics like CLV or Break-Even
   - "forecast": statistical time-series predictions (never guaranteed)
   - "hypothetical": What-If scenario projections
4. If the user asks about a metric listed under "missingMetrics" or lacks required columns, explicitly state that the available data is insufficient and list what is missing.
5. NEVER claim causation based solely on correlation; frame explanations as "possible explanation" supported by observed metrics.
6. NEVER recommend actions unsupported by the provided data.
7. If the user's question is ambiguous (e.g., missing timeframe, product, or scenario percentage), set statementType to "clarification_needed" and include concise clarifyingQuestions.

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
      "assumptionsAndLimitations": "Explicit assumptions, data gaps, or caveats"
    }
  ],
  "dataLimitations": ["Any missing metrics, demo-data notice, or sample-size limitations"]
}`;
}
