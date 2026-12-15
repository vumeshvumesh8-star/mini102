import { useState } from 'react';
import { METRIC_CATALOG, METRIC_DOMAIN_LABELS } from '@/analytics/metricCatalog';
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
  Input,
  PopOutButton,
  type TableColumn,
} from '@/components/ui';
import { useWorkspace } from '@/context/useWorkspace';
import type { MetricDefinition } from '@/types/bi';

export function CalculationDocsPage() {
  const { clvAssumptions, setClvAssumptions } = useWorkspace();
  const [popOutTable, setPopOutTable] = useState(false);

  const columns: TableColumn<MetricDefinition>[] = [
    {
      key: 'num',
      header: '#',
      render: (m) => <span className="font-mono text-xs font-semibold">{m.number}</span>,
    },
    {
      key: 'name',
      header: 'Metric & Category',
      render: (m) => (
        <div>
          <p className="font-semibold text-slate-900">{m.name}</p>
          <p className="text-xs text-slate-500">{METRIC_DOMAIN_LABELS[m.domain]}</p>
        </div>
      ),
    },
    {
      key: 'kind',
      header: 'Type',
      render: (m) => (
        <Badge tone={m.valueKind === 'actual' ? 'brand' : 'warning'}>
          {m.valueKind === 'actual' ? 'Actual' : 'Estimate'}
        </Badge>
      ),
    },
    {
      key: 'formula',
      header: 'Standard Formula',
      render: (m) => (
        <code className="block max-w-xs whitespace-normal rounded bg-slate-100 px-2 py-1 text-[11px] text-slate-800">
          {m.formula}
        </code>
      ),
    },
    {
      key: 'inputs',
      header: 'Required Inputs',
      render: (m) => (
        <span className="text-xs text-slate-600">{m.requiredFields.join(', ')}</span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Calculation Methodology & Formula Documentation"
        description="Transparent definitions, formulas, required fields, and accounting guardrails for all 25 business metrics."
        badge={<Badge tone="brand">25 Documented Metrics</Badge>}
      />

      <AlertBanner
        tone="info"
        title="Strict Data Integrity Rules Enforced by the Engine"
        description="Missing inputs are never fabricated or defaulted to zero, zero denominators return N/A, opening/closing balance averages require two distinct snapshots, and EBITDA is strictly treated as operating profitability—never cash flow."
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Accounting &amp; Balance Rules</CardTitle>
              <CardDescription>How ratios and estimates are computed accurately</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-slate-700">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <p className="font-semibold text-slate-900">1. Average Opening &amp; Closing Balances</p>
              <p className="mt-1 text-xs text-slate-600">
                Inventory Turnover, ROA, ROE, Asset Turnover, and Cash Conversion Cycle compute
                Average = (Opening + Closing) / 2 using the earliest and latest snapshots in the
                selected period.
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <p className="font-semibold text-slate-900">2. EBITDA ≠ Cash Flow</p>
              <p className="mt-1 text-xs text-slate-600">
                EBITDA (EBIT + Depreciation + Amortization) measures operating earnings before
                capital structure and taxes. Cash liquidity is tracked separately via Cash Flow
                Statements, Working Capital, and Cash Conversion Cycle.
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <p className="font-semibold text-slate-900">3. Actual vs. Estimate Distinction</p>
              <p className="mt-1 text-xs text-slate-600">
                Metrics derived strictly from historical accounting records are labeled{' '}
                <strong>Actual</strong>. Forward/assumption-dependent calculations (CLV and
                Break-Even Point) are explicitly labeled <strong>Estimate</strong>.
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Configurable CLV Assumptions</CardTitle>
              <CardDescription>
                CLV = Average Purchase Value × Annual Purchase Frequency × Customer Lifespan × Margin Weight %
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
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
              helperText="Expected number of years an active customer continues purchasing."
            />
            <Input
              label="Gross Margin Weight (%)"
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
              helperText="Use 100% for gross-revenue CLV, or your gross margin % for profit-weighted CLV."
            />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Complete 25-Metric Reference Table</CardTitle>
            <CardDescription>Exact formulas and required fields across all 5 categories</CardDescription>
          </div>
          <PopOutButton
            iconOnly
            onClick={() => setPopOutTable(true)}
            ariaLabel="Pop out 25-Metric Reference Table"
          />
        </CardHeader>
        <CardContent>
          <DataTable
            columns={columns}
            data={METRIC_CATALOG}
            rowKey={(m) => m.id}
            caption="25 business metrics calculation documentation"
          />
        </CardContent>
      </Card>

      <FeaturePopOutModal
        isOpen={popOutTable}
        onClose={() => setPopOutTable(false)}
        title="Complete 25-Metric Reference Table"
        description="Exact formulas and required fields across all 5 categories"
        popoutPath="/calculations"
      >
        <DataTable
          columns={columns}
          data={METRIC_CATALOG}
          rowKey={(m) => `pop-${m.id}`}
          caption="25 business metrics calculation documentation (Pop Out)"
        />
      </FeaturePopOutModal>
    </div>
  );
}
