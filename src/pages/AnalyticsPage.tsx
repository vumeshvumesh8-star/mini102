import { useMemo, useState } from 'react';
import { Info } from 'lucide-react';
import { CORE_BUSINESS_METRIC_IDS } from '@/analytics/metricCatalog';
import { EmptyDatasetState } from '@/components/dashboard/EmptyDatasetState';
import { MetricExplainModal } from '@/components/dashboard/MetricExplainModal';
import { PageHeader } from '@/components/layout';
import {
  Badge,
  Card,
} from '@/components/ui';
import { useWorkspace } from '@/context/useWorkspace';
import { getFeatureTranslations } from '@/i18n/featureTranslations';
import { getLocalizedMetricName } from '@/i18n/metricTranslations';
import { formatDeltaPercent, formatMetricValue } from '@/lib/formatters';
import type { MetricResult } from '@/types/bi';

export function AnalyticsPage() {
  const {
    activeDataset,
    userDatasets,
    businessProfile,
    computedMetrics,
    workspacePreferences,
  } = useWorkspace();
  const ft = getFeatureTranslations(workspacePreferences.language).analytics;

  const [selectedMetric, setSelectedMetric] = useState<MetricResult | null>(null);

  const hasAnyData = Boolean(activeDataset) || userDatasets.length > 0;

  const coreMetrics = useMemo(
    () =>
      computedMetrics
        .filter((m) => CORE_BUSINESS_METRIC_IDS.has(m.id))
        .map((m, idx) => ({ metric: m, displayIndex: idx + 1 })),
    [computedMetrics]
  );

  const computedCount = coreMetrics.filter(({ metric }) => metric.status === 'computed').length;

  return (
    <div
      data-testid="analytics-no-scroll-shell"
      className="flex flex-col gap-2.5 lg:h-full lg:min-h-0 lg:overflow-hidden"
    >
      <div className="shrink-0">
        <PageHeader
          compact
          hidePopOut
          title={ft.title}
          description=""
          badge={
            hasAnyData ? (
              <Badge tone="brand">
                {computedCount} / {coreMetrics.length} {ft.computedSuffix}
              </Badge>
            ) : undefined
          }
        />
      </div>

      {!hasAnyData ? (
        <div className="min-h-0 flex-1 overflow-y-auto">
          <EmptyDatasetState />
        </div>
      ) : (
        <div className="grid min-h-0 flex-1 content-start gap-2.5 lg:overflow-hidden sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {coreMetrics.map(({ metric, displayIndex }) => {
            const isSelected = selectedMetric?.id === metric.id;
            return (
              <button
                key={metric.id}
                type="button"
                onClick={() => setSelectedMetric(metric)}
                aria-label={`Inspect ${metric.name}`}
                className="flex cursor-pointer text-left flex-col justify-between rounded-2xl border border-slate-200 bg-white p-2.5 transition-all hover:border-[var(--bi-brand-primary)] hover:shadow-sm"
              >
                <Card
                  padding="sm"
                  className={[
                    'flex w-full h-full flex-col justify-between border-0 p-0 shadow-none',
                    isSelected ? 'ring-2 ring-[var(--bi-brand-primary)]/20' : '',
                  ].join(' ')}
                >
                  <div className="flex items-start justify-between gap-1.5">
                    <div className="min-w-0">
                      <div className="mb-1 flex items-center gap-1">
                        <Badge tone={metric.valueKind === 'actual' ? 'brand' : 'warning'}>
                          {metric.valueKind === 'actual' ? ft.actualBadge : ft.estimateBadge}
                        </Badge>
                      </div>
                      <p className="truncate text-xs font-semibold text-slate-900">
                        #{displayIndex}{' '}
                        {getLocalizedMetricName(
                          metric.id,
                          metric.name,
                          workspacePreferences.language
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="mt-1.5 flex items-baseline justify-between rounded-lg bg-slate-50 px-2.5 py-1.5">
                    <span className="text-base font-bold text-slate-900">
                      {metric.status === 'computed'
                        ? formatMetricValue(metric.value, metric.unit, businessProfile.currency)
                        : 'N/A'}
                    </span>
                    {metric.status === 'computed' && metric.deltaPct !== null && (
                      <Badge tone={metric.deltaPct >= 0 ? 'success' : 'danger'}>
                        {formatDeltaPercent(metric.deltaPct)}
                      </Badge>
                    )}
                  </div>

                  <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-[var(--bi-brand-primary)]">
                    <Info className="h-3 w-3" />
                    Inspect Formula
                  </span>
                </Card>
              </button>
            );
          })}
        </div>
      )}

      <MetricExplainModal
        metric={selectedMetric}
        currency={businessProfile.currency}
        onClose={() => setSelectedMetric(null)}
      />
    </div>
  );
}
