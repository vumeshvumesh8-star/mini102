import { useMemo } from 'react';
import { CORE_BUSINESS_METRIC_IDS, METRIC_CATALOG } from '@/analytics/metricCatalog';
import { PageHeader } from '@/components/layout';
import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  DataTable,
  type TableColumn,
} from '@/components/ui';
import { useWorkspace } from '@/context/useWorkspace';
import { getFeatureTranslations } from '@/i18n/featureTranslations';
import { getLocalizedMetricName } from '@/i18n/metricTranslations';
import { formatMetricValue } from '@/lib/formatters';
import type { MetricDefinition, MetricResult } from '@/types/bi';

type CoreMetricRow = MetricDefinition & {
  displayOrder: number;
  liveResult?: MetricResult;
};

const CORE_METRICS = METRIC_CATALOG.filter((m) => CORE_BUSINESS_METRIC_IDS.has(m.id)).map(
  (m, idx) => ({ ...m, displayOrder: idx + 1 })
);

export function CalculationDocsPage() {
  const {
    activeDataset,
    activeAnalysisDatasets,
    computedMetrics,
    businessProfile,
    workspacePreferences,
  } = useWorkspace();
  const translations = getFeatureTranslations(workspacePreferences.language);
  const ft = translations.calculations;
  const analyticsFt = translations.analytics;
  const hasUploadedData = activeAnalysisDatasets.length > 0;

  const liveResultById = useMemo(
    () => new Map(computedMetrics.map((m) => [m.id, m])),
    [computedMetrics]
  );

  const tableRows: CoreMetricRow[] = useMemo(
    () =>
      CORE_METRICS.map((m) => ({
        ...m,
        liveResult: liveResultById.get(m.id),
      })),
    [liveResultById]
  );

  const detectedCount = tableRows.filter((r) => r.liveResult?.status === 'computed').length;
  const detectedDatasetLabel =
    activeDataset?.name ??
    (activeAnalysisDatasets.length === 1
      ? activeAnalysisDatasets[0]?.name
      : `${activeAnalysisDatasets.length} Data Sheets`);

  const columns: TableColumn<CoreMetricRow>[] = [
    {
      key: 'num',
      header: '#',
      render: (m) => (
        <span className="font-mono text-xs font-semibold">{m.displayOrder}</span>
      ),
    },
    {
      key: 'name',
      header: 'Business Metric',
      render: (m) => (
        <p className="font-semibold text-slate-900">
          {getLocalizedMetricName(m.id, m.name, workspacePreferences.language)}
        </p>
      ),
    },
    {
      key: 'kind',
      header: `${analyticsFt.actualBadge} / ${analyticsFt.estimateBadge}`,
      render: (m) => (
        <Badge tone={m.valueKind === 'actual' ? 'brand' : 'warning'}>
          {m.valueKind === 'actual' ? analyticsFt.actualBadge : analyticsFt.estimateBadge}
        </Badge>
      ),
    },
    {
      key: 'formula',
      header: analyticsFt.formulaLabel,
      render: (m) => (
        <code className="block max-w-xs whitespace-normal rounded bg-slate-100 px-2 py-1 text-[11px] text-slate-800">
          {m.formula}
        </code>
      ),
    },
    {
      key: 'inputs',
      header: hasUploadedData ? 'Auto-Detected Result' : 'Required Inputs',
      render: (m) => {
        if (!hasUploadedData) {
          return <span className="text-xs text-slate-600">{m.requiredFields.join(', ')}</span>;
        }
        const live = m.liveResult;
        if (live && live.status === 'computed') {
          return (
            <div className="flex items-center gap-2">
              <span className="font-semibold text-slate-900">
                {formatMetricValue(
                  live.value,
                  live.unit,
                  businessProfile.currency,
                  workspacePreferences.metrics
                )}
              </span>
              <Badge tone="success">Detected</Badge>
            </div>
          );
        }
        return (
          <span className="text-xs text-slate-500">
            Missing: {live?.missingFields.join(', ') || m.requiredFields.join(', ')}
          </span>
        );
      },
    },
  ];

  return (
    <div
      data-testid="calculations-no-scroll-shell"
      className="flex flex-col gap-2.5 lg:h-full lg:min-h-0 lg:overflow-hidden"
    >
      <div className="shrink-0">
        <PageHeader
          compact
          title={ft.title}
          description=""
          hidePopOut
          badge={
            hasUploadedData ? (
              <Badge tone="success">
                {detectedDatasetLabel} • {detectedCount}/{CORE_METRICS.length} Auto-Detected
              </Badge>
            ) : undefined
          }
        />
      </div>

      <Card padding="sm" className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <CardHeader className="mb-2 shrink-0">
          <CardTitle className="text-sm">Business Metric Formulas</CardTitle>
        </CardHeader>
        <CardContent className="min-h-0 flex-1 overflow-hidden">
          <DataTable
            columns={columns}
            data={tableRows}
            rowKey={(m) => m.id}
            caption="Business metric formulas"
          />
        </CardContent>
      </Card>
    </div>
  );
}
