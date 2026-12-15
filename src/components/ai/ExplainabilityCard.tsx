import { useState } from 'react';
import { Check, Copy, HelpCircle, Info, Lightbulb, ShieldCheck, Square, Volume2 } from 'lucide-react';
import { Badge, Button } from '@/components/ui';
import type { AiStatementType, ExplainableAiResponse } from '@/types/ai';

export interface ExplainabilityCardProps {
  payload: ExplainableAiResponse;
  onSelectClarification?: (question: string) => void;
  isSpeaking?: boolean;
  onToggleSpeak?: () => void;
}

const STATEMENT_BADGE: Record<AiStatementType, { label: string; tone: 'brand' | 'warning' | 'success' | 'neutral' }> = {
  fact: { label: 'Verified Fact', tone: 'success' },
  estimate: { label: 'Estimate', tone: 'warning' },
  forecast: { label: 'Statistical Forecast', tone: 'brand' },
  hypothetical: { label: 'Hypothetical Scenario', tone: 'warning' },
  clarification_needed: { label: 'Clarification Needed', tone: 'neutral' },
  insufficient_data: { label: 'Insufficient Data', tone: 'warning' },
};

function buildCopyText(payload: ExplainableAiResponse): string {
  const parts: string[] = [payload.directAnswer];
  if (payload.evidence.length > 0) {
    parts.push(
      '\nEvidence:\n' +
        payload.evidence
          .map(
            (e) =>
              `- ${e.metricName}: ${e.value} (${e.kind}, period: ${e.comparisonPeriod}, source: ${e.sourceDataset})`
          )
          .join('\n')
    );
  }
  if (payload.recommendations.length > 0) {
    parts.push(
      '\nRecommendations:\n' +
        payload.recommendations
          .map(
            (r) =>
              `- Issue: ${r.observedIssue} | Metric: ${r.supportingMetric} | Action: ${r.suggestedAction} | Limitations: ${r.assumptionsAndLimitations}`
          )
          .join('\n')
    );
  }
  return parts.join('\n');
}

export function ExplainabilityCard({
  payload,
  onSelectClarification,
  isSpeaking = false,
  onToggleSpeak,
}: ExplainabilityCardProps) {
  const [copied, setCopied] = useState(false);
  const badgeInfo = STATEMENT_BADGE[payload.statementType];

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(buildCopyText(payload));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard denial in headless contexts
    }
  }

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-800 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={badgeInfo.tone}>{badgeInfo.label}</Badge>
          {payload.providerMetadata?.model && (
            <span className="font-mono text-[11px] text-slate-400">
              {payload.providerMetadata.provider} / {payload.providerMetadata.model}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          {onToggleSpeak && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onToggleSpeak}
              aria-label={isSpeaking ? 'Stop voice answer' : 'Play voice answer'}
              leftIcon={
                isSpeaking ? (
                  <Square className="h-3.5 w-3.5 text-[var(--bi-brand-primary)]" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5" />
                )
              }
            >
              {isSpeaking ? 'Stop Voice' : 'Listen'}
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => void handleCopy()}
            leftIcon={copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
          >
            {copied ? 'Copied' : 'Copy'}
          </Button>
        </div>
      </div>

      <p className="whitespace-pre-wrap leading-relaxed text-slate-900">
        {payload.directAnswer}
      </p>

      {/* Clarifying questions */}
      {payload.clarifyingQuestions.length > 0 && (
        <div className="rounded-lg border border-blue-100 bg-blue-50/70 p-3">
          <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-blue-900">
            <HelpCircle className="h-3.5 w-3.5" />
            Please clarify:
          </p>
          <div className="flex flex-wrap gap-1.5">
            {payload.clarifyingQuestions.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => onSelectClarification?.(q)}
                className="cursor-pointer rounded-full border border-blue-200 bg-white px-2.5 py-1 text-xs font-medium text-blue-800 hover:bg-blue-100"
              >
                {q}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Supporting Numerical Evidence */}
      {payload.evidence.length > 0 && (
        <div className="space-y-1.5">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            Verified Supporting Evidence
          </p>
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full border-collapse text-xs">
              <thead className="border-b border-slate-200 bg-slate-50">
                <tr>
                  <th className="px-2.5 py-1.5 text-left font-semibold text-slate-600">Metric</th>
                  <th className="px-2.5 py-1.5 text-right font-semibold text-slate-600">Value</th>
                  <th className="px-2.5 py-1.5 text-left font-semibold text-slate-600">Type</th>
                  <th className="px-2.5 py-1.5 text-left font-semibold text-slate-600">Period</th>
                  <th className="px-2.5 py-1.5 text-left font-semibold text-slate-600">Dataset</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payload.evidence.map((ev, idx) => (
                  <tr key={`ev-${idx}`}>
                    <td className="px-2.5 py-1.5 font-medium text-slate-900">{ev.metricName}</td>
                    <td className="px-2.5 py-1.5 text-right font-mono font-semibold text-slate-900">
                      {ev.value}
                    </td>
                    <td className="px-2.5 py-1.5 capitalize text-slate-600">{ev.kind}</td>
                    <td className="px-2.5 py-1.5 text-slate-600">{ev.comparisonPeriod}</td>
                    <td className="px-2.5 py-1.5 text-slate-600">{ev.sourceDataset}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Reasoning Steps */}
      {payload.reasoningSteps.length > 0 && (
        <div className="space-y-1">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <Info className="h-3.5 w-3.5 text-slate-500" />
            How Conclusions Were Reached
          </p>
          <ol className="list-decimal space-y-1 pl-5 text-xs text-slate-700">
            {payload.reasoningSteps.map((step, idx) => (
              <li key={`step-${idx}`}>{step}</li>
            ))}
          </ol>
        </div>
      )}

      {/* Structured 6-Part Recommendations */}
      {payload.recommendations.length > 0 && (
        <div className="space-y-2">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <Lightbulb className="h-3.5 w-3.5 text-amber-500" />
            Actionable Recommendations (For Owner Evaluation)
          </p>
          {payload.recommendations.map((rec, idx) => (
            <div
              key={`rec-${idx}`}
              className="space-y-1 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700"
            >
              <p>
                <strong className="text-slate-900">Observed Issue:</strong> {rec.observedIssue}
              </p>
              <p>
                <strong className="text-slate-900">Supporting Metric:</strong> {rec.supportingMetric}
              </p>
              <p>
                <strong className="text-slate-900">Period Evidence:</strong> {rec.periodEvidence}
              </p>
              <p>
                <strong className="text-slate-900">Possible Explanation:</strong> {rec.possibleExplanation}
              </p>
              <p>
                <strong className="text-slate-900">Suggested Action:</strong> {rec.suggestedAction}
              </p>
              <p className="text-slate-500">
                <strong>Assumptions &amp; Limitations:</strong> {rec.assumptionsAndLimitations}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Data Limitations */}
      {payload.dataLimitations.length > 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-900">
          <strong>Data Limitations:</strong> {payload.dataLimitations.join(' • ')}
        </div>
      )}
    </div>
  );
}
