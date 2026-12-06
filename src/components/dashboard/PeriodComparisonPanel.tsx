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
import type { GranularSeriesPoint } from '@/analytics/chartDataBuilder';
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DataTable,
  Select,
  type TableColumn,
} from '@/components/ui';
import { formatCurrency, formatDeltaPercent, formatNumber } from '@/lib/formatters';
import type { CurrencyCode } from '@/types/bi';

export interface PeriodComparisonPanelProps {
  series: GranularSeriesPoint[];
  currency: CurrencyCode;
}

interface ComparisonMetricRow {
  metric: string;
  periodAValue: string;
  periodBValue: string;
  deltaPct: number | null;
}

export function PeriodComparisonPanel({ series, currency }: PeriodComparisonPanelProps) {
  const [selectedA, setSelectedA] = useState<string>('');
  const [selectedB, setSelectedB] = useState<string>('');

  const periodAKey =
    series.some((p) => p.period === selectedA)
      ? selectedA
      : series[Math.max(0, series.length - 2)]?.period ?? '';

  const periodBKey =
    series.some((p) => p.period === selectedB)
      ? selectedB
      : series[series.length - 1]?.period ?? '';

  const pointA = useMemo(
    () => series.find((p) => p.period === periodAKey) ?? null,
    [series, periodAKey]
  );
  const pointB = useMemo(
    () => series.find((p) => p.period === periodBKey) ?? null,
    [series, periodBKey]
  );

  const comparisonRows = useMemo<ComparisonMetricRow[]>(() => {
    if (!pointA || !pointB) return [];

    const pct = (a: number | null, b: number | null): number | null => {
      if (a === null || b === null || Math.abs(a) < 1e-9) return null;
      return ((b - a) / Math.abs(a)) * 100;
    };

    return [
      {
        metric: 'Revenue',
        periodAValue: formatCurrency(pointA.revenue, currency),
        periodBValue: formatCurrency(pointB.revenue, currency),
        deltaPct: pct(pointA.revenue, pointB.revenue),
      },
      {
        metric: 'Cost of Goods Sold (COGS)',
        periodAValue: formatCurrency(pointA.cogs, currency),
        periodBValue: formatCurrency(pointB.cogs, currency),
        deltaPct: pct(pointA.cogs, pointB.cogs),
      },
      {
        metric: 'Gross Profit',
        periodAValue: formatCurrency(pointA.grossProfit, currency),
        periodBValue: formatCurrency(pointB.grossProfit, currency),
        deltaPct: pct(pointA.grossProfit, pointB.grossProfit),
      },
      {
        metric: 'EBITDA',
        periodAValue:
          pointA.ebitdaValue !== null ? formatCurrency(pointA.ebitdaValue, currency) : 'N/A',
        periodBValue:
          pointB.ebitdaValue !== null ? formatCurrency(pointB.ebitdaValue, currency) : 'N/A',
        deltaPct: pct(pointA.ebitdaValue, pointB.ebitdaValue),
      },
      {
        metric: 'Net Profit',
        periodAValue: formatCurrency(pointA.netProfit, currency),
        periodBValue: formatCurrency(pointB.netProfit, currency),
        deltaPct: pct(pointA.netProfit, pointB.netProfit),
      },
      {
        metric: 'Orders',
        periodAValue: pointA.orders > 0 ? formatNumber(pointA.orders) : 'N/A',
        periodBValue: pointB.orders > 0 ? formatNumber(pointB.orders) : 'N/A',
        deltaPct:
          pointA.orders > 0 && pointB.orders > 0 ? pct(pointA.orders, pointB.orders) : null,
      },
    ];
  }, [pointA, pointB, currency]);

  const chartData = useMemo(() => {
    if (!pointA || !pointB) return [];
    const labelA = pointA.label;
    const labelB = pointB.label;
    return [
      { name: 'Revenue', [labelA]: pointA.revenue, [labelB]: pointB.revenue },
      { name: 'COGS', [labelA]: pointA.cogs, [labelB]: pointB.cogs },
      { name: 'Gross Profit', [labelA]: pointA.grossProfit, [labelB]: pointB.grossProfit },
      { name: 'Net Profit', [labelA]: pointA.netProfit, [labelB]: pointB.netProfit },
    ];
  }, [pointA, pointB]);

  const columns: TableColumn<ComparisonMetricRow>[] = [
    {
      key: 'metric',
      header: 'Metric',
      sortValue: (r) => r.metric,
      render: (r) => <span className="font-semibold text-slate-900">{r.metric}</span>,
    },
    {
      key: 'periodA',
      header: pointA?.label ?? 'Period A',
      align: 'right',
      render: (r) => <span className="font-mono text-xs">{r.periodAValue}</span>,
    },
    {
      key: 'periodB',
      header: pointB?.label ?? 'Period B',
      align: 'right',
      render: (r) => <span className="font-mono text-xs font-semibold">{r.periodBValue}</span>,
    },
    {
      key: 'delta',
      header: 'Change (B vs A)',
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
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Compare Two Periods</CardTitle>
          <CardDescription>
            Select any two periods from the active dataset to compare real calculated performance
          </CardDescription>
        </div>
        {series.length >= 2 && (
          <div className="grid grid-cols-2 gap-2.5 sm:w-80">
            <Select
              aria-label="Baseline Period A"
              value={periodAKey}
              onChange={(e) => setSelectedA(e.target.value)}
              options={series.map((p) => ({ label: `A: ${p.label}`, value: p.period }))}
            />
            <Select
              aria-label="Comparison Period B"
              value={periodBKey}
              onChange={(e) => setSelectedB(e.target.value)}
              options={series.map((p) => ({ label: `B: ${p.label}`, value: p.period }))}
            />
          </div>
        )}
      </CardHeader>

      <CardContent>
        {series.length < 2 ? (
          <p className="py-6 text-center text-sm text-slate-500">
            At least 2 periods in the selected granularity are required to compare two periods.
          </p>
        ) : (
          <div className="grid gap-6 lg:grid-cols-2">
            <DataTable
              columns={columns}
              data={comparisonRows}
              rowKey={(r) => r.metric}
              caption="Two-period financial comparison"
            />
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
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
                  {pointA && (
                    <Bar dataKey={pointA.label} fill="#94a3b8" radius={[4, 4, 0, 0]} />
                  )}
                  {pointB && pointB.label !== pointA?.label && (
                    <Bar dataKey={pointB.label} fill="#254de4" radius={[4, 4, 0, 0]} />
                  )}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
