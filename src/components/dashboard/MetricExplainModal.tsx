import { METRIC_DOMAIN_LABELS } from '@/analytics/metricCatalog';
import { formatDeltaPercent, formatMetricValue } from '@/lib/formatters';
import type { CurrencyCode, MetricResult } from '@/types/bi';
import { Badge, Button, Modal } from '@/components/ui';

export interface MetricExplainModalProps {
  metric: MetricResult | null;
  currency: CurrencyCode;
  onClose: () => void;
}

export function MetricExplainModal({ metric, currency, onClose }: MetricExplainModalProps) {
  if (!metric) return null;

  return (
    <Modal
      isOpen={Boolean(metric)}
      onClose={onClose}
      title={`#${metric.number} ${metric.name}`}
      description={metric.description}
      footer={
        <Button variant="primary" size="sm" onClick={onClose}>
          Close
        </Button>
      }
    >
      <div className="space-y-4 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="brand">{METRIC_DOMAIN_LABELS[metric.domain]}</Badge>
          <Badge tone={metric.valueKind === 'actual' ? 'neutral' : 'warning'}>
            {metric.valueKind === 'actual' ? 'Actual Value' : 'Estimated Metric'}
          </Badge>
          <Badge tone={metric.status === 'computed' ? 'success' : 'warning'}>
            {metric.status === 'computed' ? 'Computed' : 'N/A — Insufficient Data'}
          </Badge>
        </div>

        <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-3">
          <div>
            <p className="text-xs font-medium text-slate-500">Value</p>
            <p className="mt-0.5 text-lg font-bold text-slate-900">
              {formatMetricValue(metric.value, metric.unit, currency)}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Prior Period Change</p>
            <p className="mt-0.5 text-lg font-semibold text-slate-800">
              {formatDeltaPercent(metric.deltaPct)}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Calculation Period</p>
            <p className="mt-0.5 text-xs font-semibold text-slate-800">
              {metric.calculationPeriod}
            </p>
          </div>
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Formula
          </p>
          <p className="mt-1 rounded-lg bg-slate-900 px-3 py-2 font-mono text-xs text-slate-100">
            {metric.formula}
          </p>
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Inputs &amp; Calculation Trace
          </p>
          <p className="mt-1 text-slate-700">{metric.inputsSummary}</p>
          <p className="mt-1 text-xs text-slate-500">
            Required inputs: {metric.requiredFields.join(', ')}
          </p>
        </div>

        {(metric.assumptionsUsed || metric.caveats) && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            <p className="font-semibold">Definitions, Assumptions &amp; Guardrails</p>
            {metric.assumptionsUsed && <p className="mt-1">{metric.assumptionsUsed}</p>}
            {metric.caveats && <p className="mt-1">{metric.caveats}</p>}
          </div>
        )}
      </div>
    </Modal>
  );
}
