import { useOptionalWorkspace } from '@/context/useWorkspace';
import {
  getLocalizedDomainLabel,
  getLocalizedMetricName,
  getMetricModalLabels,
} from '@/i18n/metricTranslations';
import { formatDeltaPercent, formatMetricValue } from '@/lib/formatters';
import type { CurrencyCode, MetricResult } from '@/types/bi';
import { Badge, Button, Modal } from '@/components/ui';

export interface MetricExplainModalProps {
  metric: MetricResult | null;
  currency: CurrencyCode;
  onClose: () => void;
}

export function MetricExplainModal({ metric, currency, onClose }: MetricExplainModalProps) {
  const workspace = useOptionalWorkspace();
  const language = workspace?.workspacePreferences.language ?? 'en';
  const labels = getMetricModalLabels(language);

  if (!metric) return null;

  const localizedName = getLocalizedMetricName(metric.id, metric.name, language);
  const localizedDomain = getLocalizedDomainLabel(metric.domain, language);

  return (
    <Modal
      isOpen={Boolean(metric)}
      onClose={onClose}
      title={`#${metric.number} ${localizedName}`}
      description={metric.description}
      footer={
        <Button variant="primary" size="sm" onClick={onClose}>
          {labels.closeBtn}
        </Button>
      }
    >
      <div className="space-y-4 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="brand">{localizedDomain}</Badge>
          <Badge tone={metric.valueKind === 'actual' ? 'neutral' : 'warning'}>
            {metric.valueKind === 'actual' ? labels.actualValue : labels.estimatedMetric}
          </Badge>
          <Badge tone={metric.status === 'computed' ? 'success' : 'warning'}>
            {metric.status === 'computed' ? labels.computed : labels.insufficientData}
          </Badge>
        </div>

        <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-3">
          <div>
            <p className="text-xs font-medium text-slate-500">{labels.valueLabel}</p>
            <p className="mt-0.5 text-lg font-bold text-slate-900">
              {formatMetricValue(metric.value, metric.unit, currency)}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">{labels.priorChangeLabel}</p>
            <p className="mt-0.5 text-lg font-semibold text-slate-800">
              {formatDeltaPercent(metric.deltaPct)}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">{labels.periodLabel}</p>
            <p className="mt-0.5 text-xs font-semibold text-slate-800">
              {metric.calculationPeriod}
            </p>
          </div>
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {labels.formulaLabel}
          </p>
          <p className="mt-1 rounded-lg bg-slate-900 px-3 py-2 font-mono text-xs text-slate-100">
            {metric.formula}
          </p>
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {labels.traceLabel}
          </p>
          <p className="mt-1 text-slate-700">{metric.inputsSummary}</p>
          <p className="mt-1 text-xs text-slate-500">
            {labels.requiredInputsLabel} {metric.requiredFields.join(', ')}
          </p>
        </div>

        {(metric.assumptionsUsed || metric.caveats) && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            <p className="font-semibold">{labels.guardrailsTitle}</p>
            {metric.assumptionsUsed && <p className="mt-1">{metric.assumptionsUsed}</p>}
            {metric.caveats && <p className="mt-1">{metric.caveats}</p>}
          </div>
        )}
      </div>
    </Modal>
  );
}
