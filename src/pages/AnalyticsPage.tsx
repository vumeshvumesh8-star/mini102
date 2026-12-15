import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Info, Search, SlidersHorizontal } from 'lucide-react';
import { METRIC_DOMAIN_LABELS } from '@/analytics/metricCatalog';
import { EmptyDatasetState } from '@/components/dashboard/EmptyDatasetState';
import { MetricExplainModal } from '@/components/dashboard/MetricExplainModal';
import { PageHeader } from '@/components/layout';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  FeaturePopOutModal,
  Input,
  PopOutButton,
  Select,
} from '@/components/ui';
import { useWorkspace } from '@/context/useWorkspace';
import { formatDeltaPercent, formatMetricValue } from '@/lib/formatters';
import type { MetricDomain, MetricResult } from '@/types/bi';

export function AnalyticsPage() {
  const {
    activeDataset,
    userDatasets,
    businessProfile,
    computedMetrics,
    financialInputs,
    clvAssumptions,
    setClvAssumptions,
  } = useWorkspace();

  const [domainFilter, setDomainFilter] = useState<'all' | MetricDomain>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'computed' | 'unavailable'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMetric, setSelectedMetric] = useState<MetricResult | null>(null);
  const [popOutMetricsOpen, setPopOutMetricsOpen] = useState(false);

  const hasAnyData = Boolean(activeDataset) || userDatasets.length > 0;

  const filteredMetrics = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return computedMetrics.filter((m) => {
      if (domainFilter !== 'all' && m.domain !== domainFilter) return false;
      if (statusFilter !== 'all' && m.status !== statusFilter) return false;
      if (
        q &&
        !m.name.toLowerCase().includes(q) &&
        !m.description.toLowerCase().includes(q) &&
        !m.formula.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [computedMetrics, domainFilter, statusFilter, searchQuery]);

  const computedCount = computedMetrics.filter((m) => m.status === 'computed').length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Financial Analytics (25 Metrics)"
        description={`Calculation period: ${financialInputs.calculationPeriod}. Every metric defines required inputs and returns N/A when data is insufficient.`}
        badge={
          hasAnyData ? (
            <Badge tone="brand">
              {computedCount} / {computedMetrics.length} Computed
            </Badge>
          ) : undefined
        }
        actions={
          <Link to="/calculations">
            <Button variant="outline" size="sm" leftIcon={<BookOpen className="h-4 w-4" />}>
              Formula Documentation
            </Button>
          </Link>
        }
      />

      {!hasAnyData ? (
        <EmptyDatasetState />
      ) : (
        <>
          {/* Configurable CLV Assumptions */}
          <Card padding="sm">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <div className="flex items-start gap-2.5">
                <SlidersHorizontal className="mt-0.5 h-4 w-4 shrink-0 text-[var(--bi-brand-primary)]" />
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    CLV Model Assumptions (Estimated Metric #20)
                  </p>
                  <p className="text-xs text-slate-600">
                    CLV = Avg Purchase Value × Purchase Frequency/Yr × Lifespan (Yrs) × Margin Weight %
                  </p>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:w-96">
                <Input
                  label="Customer Lifespan (Years)"
                  type="number"
                  min={0.5}
                  max={20}
                  step={0.5}
                  value={clvAssumptions.customerLifespanYears}
                  onChange={(e) =>
                    setClvAssumptions({
                      ...clvAssumptions,
                      customerLifespanYears: Math.max(0.5, Number(e.target.value) || 1),
                    })
                  }
                />
                <Input
                  label="Margin Weight (%)"
                  type="number"
                  min={5}
                  max={100}
                  step={5}
                  value={clvAssumptions.grossMarginWeightPct}
                  onChange={(e) =>
                    setClvAssumptions({
                      ...clvAssumptions,
                      grossMarginWeightPct: Math.min(100, Math.max(1, Number(e.target.value) || 100)),
                    })
                  }
                />
              </div>
            </div>
          </Card>

          <Card padding="sm">
            <div className="grid gap-3 md:grid-cols-4">
              <Input
                placeholder="Search metric name or formula..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                leftIcon={<Search className="h-4 w-4" />}
              />
              <Select
                value={domainFilter}
                onChange={(e) => setDomainFilter(e.target.value as 'all' | MetricDomain)}
                options={[
                  { label: 'All 5 Categories', value: 'all' },
                  ...Object.entries(METRIC_DOMAIN_LABELS).map(([value, label]) => ({
                    value,
                    label,
                  })),
                ]}
              />
              <Select
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as 'all' | 'computed' | 'unavailable')
                }
                options={[
                  { label: 'All Availability States', value: 'all' },
                  { label: 'Computed Only', value: 'computed' },
                  { label: 'N/A (Insufficient Data)', value: 'unavailable' },
                ]}
              />
              <div className="flex items-center justify-end">
                <PopOutButton
                  onClick={() => setPopOutMetricsOpen(true)}
                  label="Pop Out Metrics View"
                />
              </div>
            </div>
          </Card>

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filteredMetrics.map((metric) => (
              <Card key={metric.id} className="flex flex-col justify-between">
                <CardHeader className="mb-2">
                  <div>
                    <div className="mb-2 flex flex-wrap items-center gap-1.5">
                      <Badge tone="neutral">{METRIC_DOMAIN_LABELS[metric.domain]}</Badge>
                      <Badge tone={metric.valueKind === 'actual' ? 'brand' : 'warning'}>
                        {metric.valueKind === 'actual' ? 'Actual' : 'Estimate'}
                      </Badge>
                    </div>
                    <CardTitle>
                      #{metric.number} {metric.name}
                    </CardTitle>
                    <CardDescription className="mt-1">{metric.description}</CardDescription>
                  </div>
                  <PopOutButton
                    iconOnly
                    onClick={() => setSelectedMetric(metric)}
                    ariaLabel={`Pop out ${metric.name}`}
                    label={`Pop Out ${metric.name}`}
                  />
                </CardHeader>

                <CardContent className="space-y-3">
                  <div className="flex items-baseline justify-between rounded-lg bg-slate-50 px-3.5 py-2.5">
                    <span className="text-xl font-bold text-slate-900">
                      {metric.status === 'computed'
                        ? formatMetricValue(metric.value, metric.unit, businessProfile.currency)
                        : 'N/A'}
                    </span>
                    {metric.status === 'computed' && metric.deltaPct !== null && (
                      <Badge tone={metric.deltaPct >= 0 ? 'success' : 'danger'}>
                        {formatDeltaPercent(metric.deltaPct)}
                      </Badge>
                    )}
                    {metric.status === 'unavailable' && (
                      <Badge tone="warning">Insufficient Data</Badge>
                    )}
                  </div>

                  <div className="space-y-1 text-[11px] text-slate-500">
                    <p className="truncate font-mono" title={metric.formula}>
                      Formula: {metric.formula}
                    </p>
                    <p>Period: {metric.calculationPeriod}</p>
                    {metric.status === 'unavailable' && (
                      <p className="font-medium text-amber-800">{metric.unavailableReason}</p>
                    )}
                  </div>

                  <Button
                    variant="outline"
                    size="sm"
                    fullWidth
                    leftIcon={<Info className="h-3.5 w-3.5" />}
                    onClick={() => setSelectedMetric(metric)}
                  >
                    Inspect Formula &amp; Inputs
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}

      <MetricExplainModal
        metric={selectedMetric}
        currency={businessProfile.currency}
        onClose={() => setSelectedMetric(null)}
      />

      <FeaturePopOutModal
        isOpen={popOutMetricsOpen}
        onClose={() => setPopOutMetricsOpen(false)}
        title={`Financial Analytics (${filteredMetrics.length} Metrics)`}
        description={`Period: ${financialInputs.calculationPeriod}`}
        popoutPath="/analytics"
      >
        <div className="grid gap-3 md:grid-cols-2">
          {filteredMetrics.map((metric) => (
            <div
              key={`pop-${metric.id}`}
              className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-900">
                  #{metric.number} {metric.name}
                </p>
                <p className="mt-0.5 font-mono text-[11px] text-slate-500">{metric.formula}</p>
              </div>
              <div className="shrink-0 text-right">
                <p className="text-sm font-bold text-slate-900">
                  {metric.status === 'computed'
                    ? formatMetricValue(metric.value, metric.unit, businessProfile.currency)
                    : 'N/A'}
                </p>
                {metric.status === 'computed' && metric.deltaPct !== null && (
                  <p className="text-[11px] font-medium text-slate-600">
                    {formatDeltaPercent(metric.deltaPct)}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      </FeaturePopOutModal>
    </div>
  );
}
