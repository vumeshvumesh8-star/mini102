import Papa from 'papaparse';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { GeneratedReportDocument } from '@/analytics/reportBuilder';
import { METRIC_DOMAIN_LABELS } from '@/analytics/metricCatalog';
import { formatDeltaPercent, formatMetricValue } from '@/lib/formatters';
import { sanitizeCsvCell } from '@/validation/inputSanitizer';
import type { CurrencyCode, DatasetInfo, MetricResult, SavedScenario } from '@/types/bi';

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

/**
 * Serializes the active Recharts SVG element inside a container into a PNG data URL
 * so PDF exports include actual rendered charts where available.
 */
export async function captureChartSvgAsPng(
  containerEl: HTMLElement | null
): Promise<string | null> {
  if (!containerEl) return null;
  const svgEl = containerEl.querySelector('svg.recharts-surface');
  if (!svgEl) return null;

  try {
    const rect = svgEl.getBoundingClientRect();
    const width = Math.max(400, Math.round(rect.width) || 640);
    const height = Math.max(200, Math.round(rect.height) || 280);

    const cloned = svgEl.cloneNode(true) as SVGSVGElement;
    cloned.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    cloned.setAttribute('width', String(width));
    cloned.setAttribute('height', String(height));

    const svgXml = new XMLSerializer().serializeToString(cloned);
    const svgBlob = new Blob([svgXml], { type: 'image/svg+xml;charset=utf-8' });
    const svgUrl = URL.createObjectURL(svgBlob);

    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error('Failed to load SVG into Image'));
        image.src = svgUrl;
      });

      const canvas = document.createElement('canvas');
      canvas.width = width * 2;
      canvas.height = height * 2;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.scale(2, 2);
      ctx.drawImage(img, 0, 0, width, height);
      return canvas.toDataURL('image/png');
    } finally {
      URL.revokeObjectURL(svgUrl);
    }
  } catch {
    return null;
  }
}

export function buildReportCsvContent(doc: GeneratedReportDocument): string {
  const rows: Array<Record<string, string | number>> = [
    {
      Section: 'Metadata',
      Item: 'Report Title',
      Value: doc.title,
      Formula_Or_Details: `Business: ${doc.businessName}`,
      Extra: `Dataset: ${doc.datasetName} | Generated: ${doc.generatedAt}`,
    },
    {
      Section: 'Metadata',
      Item: 'Period Scope',
      Value: doc.dateRangeLabel,
      Formula_Or_Details: doc.isDemoData ? 'DEMO SAMPLE DATA' : 'USER DATASET',
      Extra: '',
    },
  ];

  for (const k of doc.kpis) {
    rows.push({
      Section: 'KPI',
      Item: k.name,
      Value: k.value,
      Formula_Or_Details: `${k.kind} | Formula: ${k.formula}`,
      Extra: `Delta: ${k.delta} | Period: ${k.period}`,
    });
  }

  for (const c of doc.comparisonRows) {
    rows.push({
      Section: 'Period Comparison',
      Item: c.label,
      Value: c.current,
      Formula_Or_Details: `Previous: ${c.previous}`,
      Extra: `Change: ${c.change}`,
    });
  }

  for (const tRow of doc.tableRows) {
    const joined = doc.tableHeaders
      .map((h, i) => `${h}: ${tRow[i] ?? 'N/A'}`)
      .join(' | ');
    rows.push({
      Section: 'Report Data',
      Item: String(tRow[0] ?? ''),
      Value: String(tRow[1] ?? ''),
      Formula_Or_Details: joined,
      Extra: '',
    });
  }

  for (const ins of doc.insights) {
    rows.push({
      Section: 'Insight',
      Item: ins.title,
      Value: ins.source,
      Formula_Or_Details: ins.detail,
      Extra: '',
    });
  }

  const sanitizedRows = rows.map((row) => ({
    Section: sanitizeCsvCell(String(row.Section)),
    Item: sanitizeCsvCell(String(row.Item)),
    Value: sanitizeCsvCell(String(row.Value)),
    Formula_Or_Details: sanitizeCsvCell(String(row.Formula_Or_Details)),
    Extra: sanitizeCsvCell(String(row.Extra)),
  }));

  return Papa.unparse(sanitizedRows);
}

export function exportReportToCsv(doc: GeneratedReportDocument): string {
  if (doc.isEmpty) {
    throw new Error(doc.emptyReason || 'Cannot export an empty report.');
  }
  const csv = buildReportCsvContent(doc);
  const filename = `${slugify(doc.businessName)}-${slugify(doc.title)}-${new Date()
    .toISOString()
    .slice(0, 10)}.csv`;
  triggerDownload(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), filename);
  return filename;
}

/**
 * Generates a multi-worksheet Excel SpreadsheetML (.xls) workbook compatible
 * with Microsoft Excel and LibreOffice Calc, containing Overview, KPIs, Detailed Data, and Insights.
 */
export function buildReportExcelXml(doc: GeneratedReportDocument): string {
  const buildCell = (val: string | number) => {
    if (typeof val === 'number' && Number.isFinite(val)) {
      return `<Cell><Data ss:Type="Number">${val}</Data></Cell>`;
    }
    return `<Cell><Data ss:Type="String">${escapeXml(sanitizeCsvCell(String(val)))}</Data></Cell>`;
  };

  const buildSheet = (name: string, headers: string[], rows: Array<Array<string | number>>) => {
    const headerXml = `<Row>${headers.map((h) => buildCell(h)).join('')}</Row>`;
    const rowsXml = rows
      .map((r) => `<Row>${r.map((cell) => buildCell(cell)).join('')}</Row>`)
      .join('\n');
    return `<Worksheet ss:Name="${escapeXml(name.slice(0, 31))}"><Table>${headerXml}\n${rowsXml}</Table></Worksheet>`;
  };

  const overviewSheet = buildSheet(
    'Overview',
    ['Field', 'Value'],
    [
      ['Report Title', doc.title],
      ['Business Name', doc.businessName],
      ['Source Dataset', doc.datasetName],
      ['Data Mode', doc.isDemoData ? 'Demo Sample Data' : 'Actual User Dataset'],
      ['Period Scope', doc.dateRangeLabel],
      ['Generated At', doc.generatedAt],
    ]
  );

  const kpiSheet = buildSheet(
    'KPIs_and_Formulas',
    ['Metric', 'Value', 'Type', 'Period Delta', 'Formula', 'Period'],
    doc.kpis.map((k) => [k.name, k.value, k.kind, k.delta, k.formula, k.period])
  );

  const dataSheet = buildSheet(
    'Report_Data',
    doc.tableHeaders.length > 0 ? doc.tableHeaders : ['Notice'],
    doc.tableRows.length > 0 ? doc.tableRows : [['No detailed rows for this report']]
  );

  const insightsSheet = buildSheet(
    'Insights',
    ['Title', 'Source', 'Details'],
    doc.insights.length > 0
      ? doc.insights.map((i) => [i.title, i.source, i.detail])
      : [['Notice', 'System', 'No insights available for this selection']]
  );

  return `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  ${overviewSheet}
  ${kpiSheet}
  ${dataSheet}
  ${insightsSheet}
</Workbook>`;
}

export function exportReportToExcel(doc: GeneratedReportDocument): string {
  if (doc.isEmpty) {
    throw new Error(doc.emptyReason || 'Cannot export an empty report.');
  }
  const xml = buildReportExcelXml(doc);
  const filename = `${slugify(doc.businessName)}-${slugify(doc.title)}-${new Date()
    .toISOString()
    .slice(0, 10)}.xls`;
  triggerDownload(
    new Blob([xml], { type: 'application/vnd.ms-excel;charset=utf-8;' }),
    filename
  );
  return filename;
}

function toPdfSafeText(value: string): string {
  return value.replace(/₹\s*/g, 'Rs. ');
}

export function exportReportToPdf(
  doc: GeneratedReportDocument,
  chartPngDataUrl?: string | null
): string {
  if (doc.isEmpty) {
    throw new Error(doc.emptyReason || 'Cannot export an empty report.');
  }

  const pdf = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  let cursorY = 44;

  pdf.setFontSize(17);
  pdf.setTextColor(15, 23, 42);
  pdf.text(`${doc.businessName} — ${doc.title}`, 40, cursorY);
  cursorY += 20;

  pdf.setFontSize(9.5);
  pdf.setTextColor(71, 85, 105);
  pdf.text(
    `Dataset: ${doc.datasetName} (${doc.isDemoData ? 'DEMO SAMPLE DATA' : 'USER DATA'})`,
    40,
    cursorY
  );
  cursorY += 14;
  pdf.text(
    `Period: ${doc.dateRangeLabel} | Generated: ${new Date(doc.generatedAt).toLocaleString()}`,
    40,
    cursorY
  );
  cursorY += 18;

  if (doc.kpis.length > 0) {
    autoTable(pdf, {
      startY: cursorY,
      head: [['KPI', 'Value', 'Kind', 'Delta', 'Formula']],
      body: doc.kpis.map((k) => [
        toPdfSafeText(k.name),
        toPdfSafeText(k.value),
        k.kind,
        toPdfSafeText(k.delta),
        toPdfSafeText(k.formula),
      ]),
      styles: { fontSize: 8, cellPadding: 4 },
      headStyles: { fillColor: [37, 77, 228], textColor: 255 },
      alternateRowStyles: { fillColor: [248, 250, 252] },
    });
    cursorY = (pdf as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? cursorY + 40;
    cursorY += 18;
  }

  if (chartPngDataUrl) {
    if (cursorY > 560) {
      pdf.addPage();
      cursorY = 44;
    }
    pdf.setFontSize(11);
    pdf.setTextColor(15, 23, 42);
    pdf.text(doc.chartTitle, 40, cursorY);
    cursorY += 8;
    pdf.addImage(chartPngDataUrl, 'PNG', 40, cursorY, 515, 200);
    cursorY += 216;
  }

  if (doc.comparisonRows.length > 0) {
    autoTable(pdf, {
      startY: cursorY,
      head: [['Comparison Item', 'Current', 'Previous', 'Change']],
      body: doc.comparisonRows.map((c) => [
        toPdfSafeText(c.label),
        toPdfSafeText(c.current),
        toPdfSafeText(c.previous),
        toPdfSafeText(c.change),
      ]),
      styles: { fontSize: 8, cellPadding: 4 },
      headStyles: { fillColor: [15, 23, 42], textColor: 255 },
    });
    cursorY = (pdf as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? cursorY + 40;
    cursorY += 18;
  }

  if (doc.tableHeaders.length > 0 && doc.tableRows.length > 0) {
    autoTable(pdf, {
      startY: cursorY,
      head: [doc.tableHeaders],
      body: doc.tableRows.map((r) => r.map((cell) => toPdfSafeText(String(cell)))),
      styles: { fontSize: 7.5, cellPadding: 3.5 },
      headStyles: { fillColor: [37, 77, 228], textColor: 255 },
    });
    cursorY = (pdf as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? cursorY + 40;
    cursorY += 18;
  }

  if (doc.insights.length > 0) {
    autoTable(pdf, {
      startY: cursorY,
      head: [['Insight / Alert', 'Source', 'Details']],
      body: doc.insights.map((i) => [
        toPdfSafeText(i.title),
        toPdfSafeText(i.source),
        toPdfSafeText(i.detail),
      ]),
      styles: { fontSize: 8, cellPadding: 4 },
      headStyles: { fillColor: [5, 150, 105], textColor: 255 },
    });
  }

  const filename = `${slugify(doc.businessName)}-${slugify(doc.title)}-${new Date()
    .toISOString()
    .slice(0, 10)}.pdf`;
  pdf.save(filename);
  return filename;
}

// Keep existing scenario/legacy helpers intact
export function exportMetricsToCsv(
  metrics: MetricResult[],
  dataset: DatasetInfo,
  currency: CurrencyCode
): string {
  const rows = metrics.map((m) => ({
    Metric: m.name,
    Domain: METRIC_DOMAIN_LABELS[m.domain],
    Kind: m.valueKind === 'actual' ? 'Actual' : 'Estimate',
    Period: m.calculationPeriod,
    Status: m.status,
    Value: m.status === 'computed' ? formatMetricValue(m.value, m.unit, currency) : 'N/A',
    Period_Delta: m.deltaPct !== null ? formatDeltaPercent(m.deltaPct) : 'N/A',
    Formula: m.formula,
    Missing_Inputs: m.missingFields.join('; '),
    Notes: m.inputsSummary,
  }));

  const csv = Papa.unparse(rows);
  const safeName = slugify(dataset.name);
  const filename = `${safeName}-metrics-${new Date().toISOString().slice(0, 10)}.csv`;
  triggerDownload(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), filename);
  return filename;
}

export function exportExecutivePdf(
  metrics: MetricResult[],
  dataset: DatasetInfo,
  businessName: string,
  currency: CurrencyCode
): string {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  doc.setFontSize(18);
  doc.setTextColor(15, 23, 42);
  doc.text(`${businessName} — Executive BI Report`, 40, 48);
  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  doc.text(`Dataset: ${dataset.name}`, 40, 68);
  autoTable(doc, {
    startY: 92,
    head: [['Metric', 'Domain', 'Value', 'Delta', 'Formula / Status']],
    body: metrics.map((m) => [
      m.name,
      METRIC_DOMAIN_LABELS[m.domain],
      m.status === 'computed' ? formatMetricValue(m.value, m.unit, currency) : 'N/A',
      m.deltaPct !== null ? formatDeltaPercent(m.deltaPct) : 'N/A',
      m.status === 'computed' ? m.formula : `Missing: ${m.missingFields.join(', ')}`,
    ]),
    styles: { fontSize: 8, cellPadding: 4 },
    headStyles: { fillColor: [37, 77, 228], textColor: 255 },
  });
  const safeName = slugify(dataset.name);
  const filename = `${safeName}-executive-report-${new Date().toISOString().slice(0, 10)}.pdf`;
  doc.save(filename);
  return filename;
}

export function exportScenarioComparisonCsv(
  scenarios: SavedScenario[],
  currency: CurrencyCode
): string {
  const rows = scenarios.map((s) => ({
    Scenario_Name: s.name,
    Status: 'HYPOTHETICAL ESTIMATE (NOT GUARANTEED)',
    Price_Change_Pct: s.assumptions.priceChangePct,
    Volume_Change_Pct: s.assumptions.volumeChangePct,
    COGS_Change_Pct: s.assumptions.cogsChangePct,
    OpEx_Change_Pct: s.assumptions.opexChangePct,
    Marketing_Change_Pct: s.assumptions.marketingChangePct,
    Inventory_Change_Pct: s.assumptions.inventoryChangePct,
    Projected_Revenue: formatMetricValue(s.projectedRevenue, 'currency', currency),
    Projected_Gross_Profit: formatMetricValue(s.projectedGrossProfit, 'currency', currency),
    Projected_Operating_Profit: formatMetricValue(s.projectedOperatingProfit, 'currency', currency),
    Projected_EBITDA: formatMetricValue(s.projectedEbitda, 'currency', currency),
    Projected_Gross_Margin: formatMetricValue(s.projectedGrossMarginPct, 'percent', currency),
    Projected_Break_Even: formatMetricValue(s.projectedBreakEvenUnits, 'units', currency),
    Projected_Net_Profit: formatMetricValue(s.projectedNetProfit, 'currency', currency),
  }));
  const csv = Papa.unparse(rows);
  const filename = `what-if-scenarios-${new Date().toISOString().slice(0, 10)}.csv`;
  triggerDownload(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), filename);
  return filename;
}

export function exportScenarioComparisonPdf(
  scenarios: SavedScenario[],
  businessName: string,
  currency: CurrencyCode
): string {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  doc.setFontSize(16);
  doc.setTextColor(15, 23, 42);
  doc.text(`${businessName} — Hypothetical What-If Scenario Comparison`, 40, 42);
  doc.setFontSize(9);
  doc.setTextColor(180, 83, 9);
  doc.text(
    'NOTICE: All values below are hypothetical simulations based on user assumptions, not guaranteed results.',
    40,
    60
  );
  autoTable(doc, {
    startY: 78,
    head: [
      [
        'Scenario',
        'Assumptions (P / V / C / O / M / I %)',
        'Proj. Revenue',
        'Proj. Gross Profit',
        'Proj. EBIT',
        'Proj. EBITDA',
        'Gross Margin',
        'Break-Even',
      ],
    ],
    body: scenarios.map((s) => [
      s.name,
      `${s.assumptions.priceChangePct}% / ${s.assumptions.volumeChangePct}% / ${s.assumptions.cogsChangePct}% / ${s.assumptions.opexChangePct}% / ${s.assumptions.marketingChangePct}% / ${s.assumptions.inventoryChangePct}%`,
      formatMetricValue(s.projectedRevenue, 'currency', currency),
      formatMetricValue(s.projectedGrossProfit, 'currency', currency),
      formatMetricValue(s.projectedOperatingProfit, 'currency', currency),
      formatMetricValue(s.projectedEbitda, 'currency', currency),
      formatMetricValue(s.projectedGrossMarginPct, 'percent', currency),
      formatMetricValue(s.projectedBreakEvenUnits, 'units', currency),
    ]),
    styles: { fontSize: 8, cellPadding: 4 },
    headStyles: { fillColor: [37, 77, 228], textColor: 255 },
  });
  const filename = `what-if-scenarios-${new Date().toISOString().slice(0, 10)}.pdf`;
  doc.save(filename);
  return filename;
}
