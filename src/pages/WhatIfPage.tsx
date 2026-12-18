import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  deriveRecommendedWhatIfAssumptions,
  runWhatIfSimulationFromInputs,
} from '@/analytics/whatIfEngine';
import { EmptyDatasetState } from '@/components/dashboard/EmptyDatasetState';
import { PageHeader } from '@/components/layout';
import {
  AlertBanner,
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DataTable,
  FeaturePopOutModal,
  FrameTabs,
  type TableColumn,
} from '@/components/ui';
import { useWorkspace } from '@/context/useWorkspace';
import { getFeatureTranslations } from '@/i18n/featureTranslations';
import { getChartSeriesLabels } from '@/i18n/metricTranslations';
import { formatCurrency, formatDeltaPercent, formatMetricValue } from '@/lib/formatters';
import type { WhatIfAssumptions, WhatIfComparisonRow } from '@/types/bi';

const LEVERS: Array<{
  key: keyof WhatIfAssumptions;
  label: string;
  min: number;
  max: number;
  helper: string;
}> = [
  {
    key: 'priceChangePct',
    label: 'Product Selling Price (%)',
    min: -50,
    max: 100,
    helper: 'Tests raising or lowering average selling prices (-95% to +200%).',
  },
  {
    key: 'volumeChangePct',
    label: 'Sales Volume (%)',
    min: -60,
    max: 150,
    helper: 'Tests unit sales growth or contraction (-100% to +300%).',
  },
  {
    key: 'opexChangePct',
    label: 'Operating Expenses (%)',
    min: -60,
    max: 100,
    helper: 'Negative % tests operating cost reductions (-95% to +200%).',
  },
  {
    key: 'cogsChangePct',
    label: 'Product Cost / COGS (%)',
    min: -50,
    max: 100,
    helper: 'Tests supplier unit cost changes (-95% to +200%).',
  },
  {
    key: 'marketingChangePct',
    label: 'Marketing Expenses (%)',
    min: -80,
    max: 150,
    helper: 'Tests marketing budget scaling (-100% to +300%).',
  },
  {
    key: 'inventoryChangePct',
    label: 'Inventory Level Adjustment (%)',
    min: -70,
    max: 150,
    helper: 'Tests holding higher or leaner inventory (-95% to +300%).',
  },
];

export function WhatIfPage() {
  const {
    activeAnalysisDatasets,
    financialInputs,
    businessProfile,
    workspacePreferences,
  } = useWorkspace();
  const ft = getFeatureTranslations(workspacePreferences.language).whatIf;
  const charts = getChartSeriesLabels(workspacePreferences.language);

  const [customAssumptions, setCustomAssumptions] = useState<WhatIfAssumptions | null>(null);
  const recommendedAssumptions = useMemo(
    () => deriveRecommendedWhatIfAssumptions(financialInputs),
    [financialInputs]
  );
  const assumptions = customAssumptions ?? recommendedAssumptions;
  const [activeTab, setActiveTab] = useState<'simulation' | 'breakdown'>('simulation');
  const [popOutSection, setPopOutSection] = useState<'comparison' | 'breakdown' | null>(null);

  const currency = businessProfile.currency;

  const simulation = useMemo(
    () => runWhatIfSimulationFromInputs(financialInputs, assumptions),
    [financialInputs, assumptions]
  );

  const chartData = useMemo(
    () =>
      simulation.rows
        .filter((r) => r.unit === 'currency' && r.baseline !== null && r.projected !== null)
        .map((r) => ({
          metric: r.metric
            .replace('Projected ', '')
            .replace('Adjusted ', '')
            .replace(' (EBIT)', ''),
          Baseline: Number(r.baseline!.toFixed(2)),
          Hypothetical: Number(r.projected!.toFixed(2)),
        })),
    [simulation.rows]
  );

  function updateLever(key: keyof WhatIfAssumptions, rawValue: string) {
    const num = rawValue === '' ? 0 : Number(rawValue);
    setCustomAssumptions((prev) => ({ ...(prev ?? recommendedAssumptions), [key]: num }));
  }

  const comparisonColumns: TableColumn<WhatIfComparisonRow>[] = [
    {
      key: 'metric',
      header: 'Metric & Formula',
      sortValue: (r) => r.metric,
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900">{r.metric}</p>
          <p className="font-mono text-[11px] text-slate-500">{r.formula}</p>
        </div>
      ),
    },
    {
      key: 'baseline',
      header: 'Baseline',
      align: 'right',
      render: (r) => formatMetricValue(r.baseline, r.unit, currency),
    },
    {
      key: 'projected',
      header: 'Hypothetical',
      align: 'right',
      render: (r) =>
        r.projected !== null ? (
          <span className="font-semibold text-[var(--bi-brand-primary)]">
            {formatMetricValue(r.projected, r.unit, currency)}
          </span>
        ) : (
          <span className="text-xs text-amber-700" title={r.unavailableReason}>
            N/A
          </span>
        ),
    },
    {
      key: 'delta',
      header: '% Difference',
      align: 'right',
      sortValue: (r) => r.deltaPct ?? -999999,
      render: (r) =>
        r.deltaPct === null ? (
          <Badge tone="neutral">N/A</Badge>
        ) : (
          <Badge tone={r.deltaPct >= 0 ? 'success' : 'warning'}>
            {formatDeltaPercent(r.deltaPct)}
          </Badge>
        ),
    },
  ];

  return (
    <div
      data-testid="whatif-no-scroll-shell"
      className="flex flex-col gap-2.5 lg:h-full lg:min-h-0 lg:overflow-hidden"
    >
      <div className="shrink-0">
        <PageHeader
          compact
          title={ft.title}
          description=""
          hidePopOut
        />
      </div>

      {activeAnalysisDatasets.length === 0 ? (
        <div className="min-h-0 flex-1 overflow-y-auto">
          <EmptyDatasetState />
        </div>
      ) : !simulation.hasRequiredInputs ? (
        <AlertBanner
          tone="warning"
          title="Simulation inputs missing"
          description={simulation.missingReason}
        />
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-2.5 lg:overflow-hidden">
          <FrameTabs
            ariaLabel="What-If analysis categories"
            activeTab={activeTab}
            onChange={setActiveTab}
            tabs={[
              { id: 'simulation', label: ft.comparisonTitle },
              { id: 'breakdown', label: ft.breakdownTitle },
            ]}
          />

          {activeTab === 'simulation' && (
            <div className="grid min-h-0 flex-1 gap-4 lg:grid-cols-5 lg:overflow-hidden">
              <Card padding="sm" className="flex min-h-0 flex-col justify-between lg:col-span-2">
                <CardHeader className="mb-2 shrink-0">
                  <CardTitle className="text-sm">{ft.assumptionsTitle}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2.5">
                  {LEVERS.map((lever) => {
                    const val = assumptions[lever.key];
                    const err = simulation.validationErrors[lever.key];
                    return (
                      <div key={lever.key} className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <label htmlFor={`num-${lever.key}`} className="font-medium text-slate-700">
                            {lever.label}
                          </label>
                          <input
                            id={`num-${lever.key}`}
                            type="number"
                            value={Number.isNaN(val) ? '' : val}
                            onChange={(e) => updateLever(lever.key, e.target.value)}
                            className="h-6 w-16 rounded border border-slate-300 px-1.5 text-right font-mono text-xs font-semibold text-slate-900"
                          />
                        </div>
                        <input
                          aria-label={lever.label}
                          type="range"
                          min={lever.min}
                          max={lever.max}
                          step={1}
                          value={Number.isFinite(val) ? Math.min(lever.max, Math.max(lever.min, val)) : 0}
                          onChange={(e) => updateLever(lever.key, e.target.value)}
                          className="w-full cursor-pointer accent-[var(--bi-brand-primary)]"
                        />
                        {err && (
                          <p className="text-[11px] font-medium text-red-600" role="alert">
                            {err}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </CardContent>
              </Card>

              <Card padding="sm" className="flex min-h-0 flex-col lg:col-span-3">
                <CardHeader className="mb-2 shrink-0">
                  <div>
                    <CardTitle className="text-sm">{ft.comparisonTitle}</CardTitle>
                    <CardDescription className="text-xs">{ft.comparisonDesc}</CardDescription>
                  </div>
                </CardHeader>
                <CardContent
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    if (simulation.isValid) setPopOutSection('comparison');
                  }}
                  onKeyDown={(e) => {
                    if ((e.key === 'Enter' || e.key === ' ') && simulation.isValid) {
                      e.preventDefault();
                      setPopOutSection('comparison');
                    }
                  }}
                  aria-label={`Open full-size ${ft.comparisonTitle}`}
                  className="min-h-[240px] flex-1 cursor-pointer rounded-xl transition-all hover:ring-2 hover:ring-[var(--bi-brand-primary)]/30"
                >
                  {!simulation.isValid ? (
                    <div className="flex h-full items-center justify-center text-sm text-red-600">
                      Fix invalid scenario input values on the left to view projections.
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="metric" tick={{ fontSize: 10, fill: '#64748b' }} />
                        <YAxis
                          tick={{ fontSize: 11, fill: '#64748b' }}
                          tickFormatter={(v: number) => formatCurrency(v, currency, true)}
                        />
                        <Tooltip
                          formatter={(val) =>
                            typeof val === 'number' ? formatCurrency(val, currency) : String(val)
                          }
                        />
                        <Legend wrapperStyle={{ fontSize: '12px' }} />
                        <Bar dataKey="Baseline" name={charts.baseline} fill="#94a3b8" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="Hypothetical" name={charts.hypothetical} fill="#254de4" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </CardContent>
              </Card>
            </div>
          )}

          {activeTab === 'breakdown' && (
            <Card padding="sm" className="flex min-h-0 flex-1 flex-col overflow-hidden">
              <CardHeader className="mb-2 shrink-0">
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setPopOutSection('breakdown')}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setPopOutSection('breakdown');
                    }
                  }}
                  aria-label={`Open full-size ${ft.breakdownTitle}`}
                  className="cursor-pointer rounded-lg p-1 transition-colors hover:bg-slate-50"
                >
                  <CardTitle>{ft.breakdownTitle}</CardTitle>
                </div>
              </CardHeader>
              <CardContent className="min-h-0 flex-1 overflow-hidden">
                <DataTable columns={comparisonColumns} data={simulation.rows} rowKey={(r) => r.id} />
              </CardContent>
            </Card>
          )}

        </div>
      )}

      <FeaturePopOutModal
        isOpen={popOutSection !== null}
        onClose={() => setPopOutSection(null)}
        title={
          popOutSection === 'comparison'
            ? `${ft.comparisonTitle} — Pop-Out View`
            : `${ft.breakdownTitle} — Pop-Out View`
        }
        description="Interactive scenario projection computed from your active dataset inputs."
        popoutPath="/what-if"
      >
        {popOutSection === 'comparison' && (
          <div className="h-[60vh] min-h-[360px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="metric" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  tickFormatter={(v: number) => formatCurrency(v, currency, true)}
                />
                <Tooltip
                  formatter={(val) =>
                    typeof val === 'number' ? formatCurrency(val, currency) : String(val)
                  }
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="Baseline" name={charts.baseline} fill="#94a3b8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Hypothetical" name={charts.hypothetical} fill="#254de4" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
        {popOutSection === 'breakdown' && (
          <DataTable columns={comparisonColumns} data={simulation.rows} rowKey={(r) => `pop-${r.id}`} />
        )}
      </FeaturePopOutModal>
    </div>
  );
}
