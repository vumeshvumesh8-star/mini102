import { describe, expect, it, vi } from 'vitest';
import {
  buildReportDocument,
  REPORT_TYPE_SPECS,
  type ReportTypeId,
} from '@/analytics/reportBuilder';
import {
  buildReportCsvContent,
  buildReportExcelXml,
  exportReportToCsv,
  exportReportToExcel,
  exportReportToPdf,
} from '@/lib/export/reportExport';
import { DEMO_BUSINESS_DATASETS } from '@/tests/fixtures/sampleDatasets';
import type {
  BusinessProfile,
  ClvAssumptions,
  DatasetInfo,
  DateRangeFilter,
  SavedScenario,
} from '@/types/bi';

const mockSave = vi.fn();

vi.mock('jspdf', () => {
  class MockJsPDF {
    internal = {
      pageSize: {
        getWidth: () => 210,
        getHeight: () => 297,
      },
    };
    setFont = vi.fn();
    setFontSize = vi.fn();
    setTextColor = vi.fn();
    setDrawColor = vi.fn();
    line = vi.fn();
    text = vi.fn();
    addPage = vi.fn();
    addImage = vi.fn();
    getNumberOfPages = () => 1;
    setPage = vi.fn();
    save = mockSave;
    lastAutoTable = { finalY: 120 };
  }
  return {
    default: MockJsPDF,
    jsPDF: MockJsPDF,
  };
});

vi.mock('jspdf-autotable', () => {
  return {
    default: vi.fn((doc: { lastAutoTable?: { finalY: number } }) => {
      doc.lastAutoTable = { finalY: 150 };
    }),
  };
});

const BUSINESS_PROFILE: BusinessProfile = {
  businessName: 'Clarion Demo Retail Co.',
  industry: 'Omnichannel Retail',
  currency: 'USD',
};

const CLV_ASSUMPTIONS: ClvAssumptions = {
  customerLifespanYears: 3,
  grossMarginWeightPct: 60,
};

const ALL_DATE_RANGE: DateRangeFilter = {
  preset: 'all',
  startDate: '2024-01-01',
  endDate: '2026-12-31',
};

const SAMPLE_SCENARIO: SavedScenario = {
  id: 'scn-stage11-1',
  name: '+5% Price / -4% OpEx',
  createdAt: '2026-04-01T10:00:00.000Z',
  datasetId: 'demo-sales',
  assumptions: {
    priceChangePct: 5,
    volumeChangePct: 0,
    cogsChangePct: 0,
    opexChangePct: -4,
    marketingChangePct: 0,
    inventoryChangePct: 0,
  },
  projectedRevenue: 525000,
  projectedGrossProfit: 245000,
  projectedOperatingProfit: 135000,
  projectedEbitda: 147000,
  projectedGrossMarginPct: 46.67,
  projectedBreakEvenUnits: 1850,
  projectedNetProfit: 112000,
};

const SAMPLE_AI_INSIGHTS = [
  {
    title: 'Observed Revenue Concentration',
    detail: 'Top category drives over 35% of verified sales revenue in selected range.',
    source: 'AI Assistant Session (grounded on KPI engine)',
  },
];

describe('Stage 11: Business Reports & Exports', () => {
  it('exposes all 9 required report types in REPORT_TYPE_SPECS', () => {
    const ids = REPORT_TYPE_SPECS.map((spec) => spec.id);
    expect(ids).toEqual<ReportTypeId[]>([
      'business_performance',
      'financial_analysis',
      'profitability',
      'sales_analysis',
      'inventory',
      'customer_analysis',
      'forecast',
      'what_if',
      'ai_insights',
    ]);
  });

  it('builds real calculated reports with formulas, metadata, tables, and insights for all 9 report types', () => {
    for (const spec of REPORT_TYPE_SPECS) {
      const doc = buildReportDocument({
        reportType: spec.id,
        datasets: DEMO_BUSINESS_DATASETS,
        datasetLabel: 'Demo Omnichannel Business Suite',
        isDemoData: true,
        dateRange: ALL_DATE_RANGE,
        businessProfile: BUSINESS_PROFILE,
        clvAssumptions: CLV_ASSUMPTIONS,
        savedScenarios: [SAMPLE_SCENARIO],
        aiInsightsEntries: SAMPLE_AI_INSIGHTS,
      });

      expect(doc.isEmpty).toBe(false);
      expect(doc.title).toBe(spec.label.replace(/^\d+\.\s*/, ''));
      expect(doc.businessName).toBe('Clarion Demo Retail Co.');
      expect(doc.datasetName).toBe('Demo Omnichannel Business Suite');
      expect(doc.generatedAt.length).toBeGreaterThan(8);
      expect(doc.kpis.length).toBeGreaterThan(0);
      for (const kpi of doc.kpis) {
        expect(kpi.formula.trim().length).toBeGreaterThan(0);
        expect(kpi.value).not.toMatch(/placeholder|tbd|mock/i);
      }
      expect(doc.tableHeaders.length).toBeGreaterThan(0);
      expect(doc.tableRows.length).toBeGreaterThan(0);
      expect(doc.insights.length).toBeGreaterThan(0);
    }
  });

  it('handles empty datasets, missing saved scenarios, and missing inventory columns cleanly', () => {
    const noDataDoc = buildReportDocument({
      reportType: 'business_performance',
      datasets: [],
      datasetLabel: 'None',
      isDemoData: false,
      dateRange: ALL_DATE_RANGE,
      businessProfile: BUSINESS_PROFILE,
      clvAssumptions: CLV_ASSUMPTIONS,
      savedScenarios: [],
    });
    expect(noDataDoc.isEmpty).toBe(true);
    expect(noDataDoc.emptyReason).toBeTruthy();

    const noScenariosDoc = buildReportDocument({
      reportType: 'what_if',
      datasets: DEMO_BUSINESS_DATASETS,
      datasetLabel: 'Demo Suite',
      isDemoData: true,
      dateRange: ALL_DATE_RANGE,
      businessProfile: BUSINESS_PROFILE,
      clvAssumptions: CLV_ASSUMPTIONS,
      savedScenarios: [],
    });
    expect(noScenariosDoc.isEmpty).toBe(true);
    expect(noScenariosDoc.emptyReason).toMatch(/What-If/i);

    const expensesOnlyDataset: DatasetInfo = {
      id: 'exp-only',
      name: 'Expenses Only',
      datasetType: 'income_statements',
      source: 'user',
      filename: 'expenses-only.csv',
      uploadedAt: '2026-04-01T00:00:00.000Z',
      dateRangeStart: '2026-01-15',
      dateRangeEnd: '2026-01-15',
      availableFields: ['record_date', 'operating_expenses'],
      mappedFieldKeys: ['record_date', 'operating_expenses'],
      records: [{ id: 'row-1', record_date: '2026-01-15', operating_expenses: 1200 }],
      importedRows: [{ date: '2026-01-15', amount: 1200, category: 'Rent' }],
      validationSummary: {
        totalRows: 1,
        validRows: 1,
        warningRows: 0,
        rejectedRows: 0,
        duplicateRows: 0,
        issues: [],
        rejectedPreview: [],
      },
    };

    const emptyInventoryDoc = buildReportDocument({
      reportType: 'inventory',
      datasets: [expensesOnlyDataset],
      datasetLabel: 'Expenses Only',
      isDemoData: false,
      dateRange: ALL_DATE_RANGE,
      businessProfile: BUSINESS_PROFILE,
      clvAssumptions: CLV_ASSUMPTIONS,
      savedScenarios: [],
    });
    expect(emptyInventoryDoc.isEmpty).toBe(true);
    expect(emptyInventoryDoc.emptyReason).toMatch(/inventory/i);
  });

  it('formats CSV and multi-sheet Excel SpreadsheetML XML exports accurately and escapes XML chars', () => {
    const profileWithXmlChars: BusinessProfile = {
      businessName: 'Alpha & Beta <Retail> "Co"',
      industry: 'Retail',
      currency: 'USD',
    };
    const doc = buildReportDocument({
      reportType: 'financial_analysis',
      datasets: DEMO_BUSINESS_DATASETS,
      datasetLabel: 'Demo Omnichannel Business Suite',
      isDemoData: true,
      dateRange: ALL_DATE_RANGE,
      businessProfile: profileWithXmlChars,
      clvAssumptions: CLV_ASSUMPTIONS,
      savedScenarios: [SAMPLE_SCENARIO],
    });

    const csv = buildReportCsvContent(doc);
    expect(csv).toContain('Financial Analysis Report');
    expect(csv).toContain('Alpha & Beta <Retail>');
    expect(csv).toContain('Formula:');
    expect(csv).toContain('Report Data,');
    expect(csv).toContain('Generated:');

    const xml = buildReportExcelXml(doc);
    expect(xml).toContain('<?xml version="1.0"');
    expect(xml).toContain('xmlns="urn:schemas-microsoft-com:office:spreadsheet"');
    expect(xml).toContain('ss:Name="Overview"');
    expect(xml).toContain('ss:Name="KPIs_and_Formulas"');
    expect(xml).toContain('ss:Name="Report_Data"');
    expect(xml).toContain('ss:Name="Insights"');
    expect(xml).toContain('Alpha &amp; Beta &lt;Retail&gt;');
  });

  it('exports PDF when report has data and blocks all export formats when report is empty', () => {
    const validDoc = buildReportDocument({
      reportType: 'profitability',
      datasets: DEMO_BUSINESS_DATASETS,
      datasetLabel: 'Demo Omnichannel Business Suite',
      isDemoData: true,
      dateRange: ALL_DATE_RANGE,
      businessProfile: BUSINESS_PROFILE,
      clvAssumptions: CLV_ASSUMPTIONS,
      savedScenarios: [SAMPLE_SCENARIO],
    });

    mockSave.mockClear();
    const pdfFilename = exportReportToPdf(validDoc, 'data:image/png;base64,AAAA');
    expect(pdfFilename).toMatch(/^clarion-demo-retail-co-profitability-report-.*\.pdf$/);
    expect(mockSave).toHaveBeenCalledTimes(1);

    const emptyDoc = buildReportDocument({
      reportType: 'forecast',
      datasets: [],
      datasetLabel: 'Empty',
      isDemoData: false,
      dateRange: ALL_DATE_RANGE,
      businessProfile: BUSINESS_PROFILE,
      clvAssumptions: CLV_ASSUMPTIONS,
      savedScenarios: [],
    });
    expect(emptyDoc.isEmpty).toBe(true);
    expect(() => exportReportToCsv(emptyDoc)).toThrow(/No dataset selected|Cannot export an empty report/i);
    expect(() => exportReportToExcel(emptyDoc)).toThrow(/No dataset selected|Cannot export an empty report/i);
    expect(() => exportReportToPdf(emptyDoc)).toThrow(/No dataset selected|Cannot export an empty report/i);
  });
});
