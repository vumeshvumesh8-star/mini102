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
import { Download, Pencil, RotateCcw, Save, Trash2 } from 'lucide-react';
import {
  DEFAULT_WHAT_IF_ASSUMPTIONS,
  runWhatIfSimulationFromInputs,
} from '@/analytics/whatIfEngine';
import { EmptyDatasetState } from '@/components/dashboard/EmptyDatasetState';
import { PageHeader } from '@/components/layout';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DataTable,
  FeaturePopOutModal,
  Input,
  Modal,
  PopOutButton,
  type TableColumn,
} from '@/components/ui';
import { useWorkspace } from '@/context/useWorkspace';
import {
  exportScenarioComparisonCsv,
  exportScenarioComparisonPdf,
} from '@/lib/export/reportExport';
import { formatCurrency, formatDeltaPercent, formatMetricValue } from '@/lib/formatters';
import type { SavedScenario, WhatIfAssumptions, WhatIfComparisonRow } from '@/types/bi';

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
    activeDataset,
    activeAnalysisDatasets,
    financialInputs,
    businessProfile,
    savedScenarios,
    saveScenario,
    renameScenario,
    deleteScenario,
    recordExportLog,
  } = useWorkspace();

  const [assumptions, setAssumptions] = useState<WhatIfAssumptions>(
    DEFAULT_WHAT_IF_ASSUMPTIONS
  );
  const [scenarioName, setScenarioName] = useState('');
  const [selectedCompareIds, setSelectedCompareIds] = useState<string[]>([]);
  const [renameTarget, setRenameTarget] = useState<SavedScenario | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [renameError, setRenameError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SavedScenario | null>(null);
  const [popOutSection, setPopOutSection] = useState<'chart' | 'breakdown' | 'scenarios' | null>(null);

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

  const scenariosToCompare = useMemo(() => {
    if (selectedCompareIds.length > 0) {
      return savedScenarios.filter((s) => selectedCompareIds.includes(s.id));
    }
    return savedScenarios.slice(0, 3);
  }, [savedScenarios, selectedCompareIds]);

  const multiScenarioChartData = useMemo(() => {
    if (scenariosToCompare.length === 0) return [];
    const baseRevenue = financialInputs.revenue ?? 0;
    const baseGp =
      financialInputs.revenue !== null && financialInputs.cogs !== null
        ? financialInputs.revenue - financialInputs.cogs
        : 0;
    const baseEbit =
      financialInputs.operatingExpenses !== null ? baseGp - financialInputs.operatingExpenses : 0;

    return [
      {
        name: 'Baseline (Actual)',
        Revenue: Number(baseRevenue.toFixed(2)),
        GrossProfit: Number(baseGp.toFixed(2)),
        OperatingProfit: Number(baseEbit.toFixed(2)),
      },
      ...scenariosToCompare.map((s) => ({
        name: s.name,
        Revenue: Number((s.projectedRevenue ?? 0).toFixed(2)),
        GrossProfit: Number((s.projectedGrossProfit ?? 0).toFixed(2)),
        OperatingProfit: Number((s.projectedOperatingProfit ?? 0).toFixed(2)),
      })),
    ];
  }, [scenariosToCompare, financialInputs]);

  function updateLever(key: keyof WhatIfAssumptions, rawValue: string) {
    const num = rawValue === '' ? 0 : Number(rawValue);
    setAssumptions((prev) => ({ ...prev, [key]: num }));
  }

  function handleSaveScenario() {
    if (!activeDataset || !scenarioName.trim() || !simulation.isValid) return;
    saveScenario({
      name: scenarioName.trim(),
      datasetId: activeDataset.id,
      assumptions: { ...assumptions },
      projectedRevenue: simulation.projectedRevenue,
      projectedGrossProfit: simulation.projectedGrossProfit,
      projectedOperatingProfit: simulation.projectedOperatingProfit,
      projectedEbitda: simulation.projectedEbitda,
      projectedGrossMarginPct: simulation.projectedGrossMarginPct,
      projectedBreakEvenUnits: simulation.projectedBreakEvenUnits,
      projectedNetProfit: simulation.projectedNetProfit,
    });
    setScenarioName('');
  }

  async function handleConfirmRename() {
    if (!renameTarget) return;
    const res = await renameScenario(renameTarget.id, renameValue);
    if (!res.ok) {
      setRenameError(res.error ?? 'Rename failed.');
      return;
    }
    setRenameTarget(null);
    setRenameError(null);
  }

  function toggleCompare(id: string) {
    setSelectedCompareIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function handleExportCsv() {
    if (scenariosToCompare.length === 0) return;
    const filename = exportScenarioComparisonCsv(scenariosToCompare, currency);
    recordExportLog({
      filename,
      format: 'CSV',
      datasetName: `${activeDataset?.name ?? 'Workspace'} (What-If Scenarios)`,
      rowCount: scenariosToCompare.length,
    });
  }

  function handleExportPdf() {
    if (scenariosToCompare.length === 0) return;
    const filename = exportScenarioComparisonPdf(
      scenariosToCompare,
      businessProfile.businessName,
      currency
    );
    recordExportLog({
      filename,
      format: 'PDF',
      datasetName: `${activeDataset?.name ?? 'Workspace'} (What-If Scenarios)`,
      rowCount: scenariosToCompare.length,
    });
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

  const scenarioColumns: TableColumn<SavedScenario>[] = [
    {
      key: 'compare',
      header: 'Compare',
      render: (s) => (
        <input
          type="checkbox"
          aria-label={`Select ${s.name} for comparison`}
          checked={selectedCompareIds.includes(s.id)}
          onChange={() => toggleCompare(s.id)}
          className="h-4 w-4 cursor-pointer accent-[var(--bi-brand-primary)]"
        />
      ),
    },
    {
      key: 'name',
      header: 'Scenario Name',
      sortValue: (s) => s.name,
      render: (s) => (
        <div>
          <p className="font-semibold text-slate-900">{s.name}</p>
          <p className="font-mono text-[11px] text-slate-500">
            P:{s.assumptions.priceChangePct}% V:{s.assumptions.volumeChangePct}% C:{s.assumptions.cogsChangePct}% O:{s.assumptions.opexChangePct}% M:{s.assumptions.marketingChangePct}% I:{s.assumptions.inventoryChangePct}%
          </p>
        </div>
      ),
    },
    {
      key: 'rev',
      header: 'Hyp. Revenue',
      align: 'right',
      sortValue: (s) => s.projectedRevenue ?? 0,
      render: (s) =>
        s.projectedRevenue !== null ? formatCurrency(s.projectedRevenue, currency) : 'N/A',
    },
    {
      key: 'ebit',
      header: 'Hyp. EBIT',
      align: 'right',
      sortValue: (s) => s.projectedOperatingProfit ?? -999999,
      render: (s) =>
        s.projectedOperatingProfit !== null
          ? formatCurrency(s.projectedOperatingProfit, currency)
          : 'N/A',
    },
    {
      key: 'margin',
      header: 'Hyp. Margin',
      align: 'right',
      render: (s) => formatMetricValue(s.projectedGrossMarginPct, 'percent', currency),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (s) => (
        <div className="flex justify-end gap-1.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setAssumptions({ ...s.assumptions })}
          >
            Load
          </Button>
          <Button
            variant="ghost"
            size="sm"
            aria-label={`Rename ${s.name}`}
            onClick={() => {
              setRenameTarget(s);
              setRenameValue(s.name);
              setRenameError(null);
            }}
          >
            <Pencil className="h-4 w-4 text-slate-600" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            aria-label={`Delete scenario ${s.name}`}
            onClick={() => setDeleteTarget(s)}
          >
            <Trash2 className="h-4 w-4 text-red-600" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="What-If Analysis"
        description="Interactive scenario simulator testing pricing, volume, cost, expense, and inventory adjustments without modifying original data."
        badge={<Badge tone="warning">Hypothetical Simulator — Not Guaranteed</Badge>}
        actions={
          <Button
            variant="outline"
            size="sm"
            leftIcon={<RotateCcw className="h-4 w-4" />}
            onClick={() => setAssumptions(DEFAULT_WHAT_IF_ASSUMPTIONS)}
          >
            Reset Assumptions
          </Button>
        }
      />

      {activeAnalysisDatasets.length === 0 ? (
        <EmptyDatasetState />
      ) : !simulation.hasRequiredInputs ? (
        <AlertBanner
          tone="warning"
          title="Simulation inputs missing"
          description={simulation.missingReason}
        />
      ) : (
        <>
          <AlertBanner
            tone="info"
            title="Hypothetical Simulation Notice"
            description={simulation.disclaimer}
          />

          <div className="grid gap-6 lg:grid-cols-5">
            {/* 6 Scenario Levers */}
            <Card className="lg:col-span-2">
              <CardHeader>
                <div>
                  <CardTitle>Scenario Assumptions</CardTitle>
                  <CardDescription>
                    Use sliders or type exact percentages; all inputs are validated
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {LEVERS.map((lever) => {
                  const val = assumptions[lever.key];
                  const err = simulation.validationErrors[lever.key];
                  return (
                    <div key={lever.key} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <label htmlFor={`num-${lever.key}`} className="font-medium text-slate-700">
                          {lever.label}
                        </label>
                        <input
                          id={`num-${lever.key}`}
                          type="number"
                          value={Number.isNaN(val) ? '' : val}
                          onChange={(e) => updateLever(lever.key, e.target.value)}
                          className="h-7 w-20 rounded border border-slate-300 px-2 text-right font-mono text-xs font-semibold text-slate-900"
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
                      {err ? (
                        <p className="text-[11px] font-medium text-red-600" role="alert">
                          {err}
                        </p>
                      ) : (
                        <p className="text-[11px] text-slate-500">{lever.helper}</p>
                      )}
                    </div>
                  );
                })}

                <div className="border-t border-slate-100 pt-4">
                  <div className="flex gap-2">
                    <div className="flex-1">
                      <Input
                        aria-label="Scenario Name"
                        placeholder="Name this hypothetical scenario..."
                        value={scenarioName}
                        onChange={(e) => setScenarioName(e.target.value)}
                      />
                    </div>
                    <Button
                      variant="primary"
                      leftIcon={<Save className="h-4 w-4" />}
                      disabled={!scenarioName.trim() || !simulation.isValid}
                      onClick={handleSaveScenario}
                    >
                      Save
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Baseline vs Hypothetical Chart & Table */}
            <div className="space-y-6 lg:col-span-3">
              <Card>
                <CardHeader>
                  <div>
                    <CardTitle>Baseline vs. Hypothetical Comparison</CardTitle>
                    <CardDescription>
                      Visualizes revenue, cost, profit, and inventory impact
                    </CardDescription>
                  </div>
                  <PopOutButton
                    iconOnly
                    onClick={() => setPopOutSection('chart')}
                    ariaLabel="Pop out Baseline vs Hypothetical Chart"
                  />
                </CardHeader>
                <CardContent className="h-72">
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
                        <Bar dataKey="Baseline" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="Hypothetical" fill="#254de4" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <div>
                    <CardTitle>Transparent Formula &amp; Metric Breakdown</CardTitle>
                    <CardDescription>
                      Metrics without required baseline inputs display N/A cleanly
                    </CardDescription>
                  </div>
                  <PopOutButton
                    iconOnly
                    onClick={() => setPopOutSection('breakdown')}
                    ariaLabel="Pop out Formula & Metric Breakdown"
                  />
                </CardHeader>
                <CardContent>
                  <DataTable
                    columns={comparisonColumns}
                    data={simulation.rows}
                    rowKey={(r) => r.id}
                  />
                </CardContent>
              </Card>
            </div>
          </div>

          {/* Saved Scenarios & Multi-Scenario Export/Compare */}
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Saved Scenarios &amp; Multi-Scenario Comparison ({savedScenarios.length})</CardTitle>
                <CardDescription>
                  Save, rename, delete, select multiple scenarios to compare, and export CSV or PDF
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {scenariosToCompare.length > 0 && (
                  <>
                    <Button
                      variant="outline"
                      size="sm"
                      leftIcon={<Download className="h-3.5 w-3.5" />}
                      onClick={handleExportCsv}
                    >
                      Export CSV
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      leftIcon={<Download className="h-3.5 w-3.5" />}
                      onClick={handleExportPdf}
                    >
                      Export PDF
                    </Button>
                  </>
                )}
                <PopOutButton
                  iconOnly
                  onClick={() => setPopOutSection('scenarios')}
                  ariaLabel="Pop out Saved Scenarios Comparison"
                />
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              <DataTable
                columns={scenarioColumns}
                data={savedScenarios}
                rowKey={(s) => s.id}
                emptyTitle="No scenarios saved yet"
                emptyDescription="Adjust the assumptions above, name your scenario, and click Save to compare multiple scenarios."
              />

              {multiScenarioChartData.length > 1 && (
                <div>
                  <h3 className="mb-3 text-sm font-semibold text-slate-900">
                    Side-by-Side Scenario Comparison Chart
                  </h3>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={multiScenarioChartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} />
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
                        <Bar dataKey="Revenue" fill="#254de4" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="GrossProfit" name="Gross Profit" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="OperatingProfit" name="Operating Profit" fill="#10b981" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}

      {/* Rename Scenario Modal */}
      <Modal
        isOpen={Boolean(renameTarget)}
        onClose={() => setRenameTarget(null)}
        title="Rename Scenario"
        description={`Update name for "${renameTarget?.name ?? ''}".`}
        size="sm"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setRenameTarget(null)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" onClick={() => void handleConfirmRename()}>
              Save Name
            </Button>
          </>
        }
      >
        <Input
          label="Scenario Name"
          value={renameValue}
          onChange={(e) => setRenameValue(e.target.value)}
          error={renameError ?? undefined}
        />
      </Modal>

      {/* Delete Scenario Confirmation Modal */}
      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Scenario?"
        description={`Remove "${deleteTarget?.name ?? ''}" from saved scenarios?`}
        size="sm"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={() => {
                if (deleteTarget) {
                  deleteScenario(deleteTarget.id);
                  setSelectedCompareIds((prev) => prev.filter((id) => id !== deleteTarget.id));
                }
                setDeleteTarget(null);
              }}
            >
              Delete Scenario
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          Your underlying business datasets are unaffected.
        </p>
      </Modal>

      <FeaturePopOutModal
        isOpen={popOutSection !== null}
        onClose={() => setPopOutSection(null)}
        title={
          popOutSection === 'chart'
            ? 'Baseline vs. Hypothetical Comparison'
            : popOutSection === 'breakdown'
              ? 'Transparent Formula & Metric Breakdown'
              : `Saved Scenarios & Comparison (${savedScenarios.length})`
        }
        description="Interactive What-If Simulation"
        popoutPath="/what-if"
      >
        {popOutSection === 'chart' && simulation.isValid && (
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
                <Bar dataKey="Baseline" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Hypothetical" fill="#254de4" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
        {popOutSection === 'breakdown' && (
          <DataTable
            columns={comparisonColumns}
            data={simulation.rows}
            rowKey={(r) => `pop-${r.id}`}
          />
        )}
        {popOutSection === 'scenarios' && (
          <DataTable
            columns={scenarioColumns}
            data={savedScenarios}
            rowKey={(s) => `pop-${s.id}`}
          />
        )}
      </FeaturePopOutModal>
    </div>
  );
}
