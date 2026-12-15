import { describe, expect, it } from 'vitest';
import {
  detectMissingCalendarMonths,
  generateStage8Forecast,
} from '@/analytics/forecastEngine';
import { DEMO_BUSINESS_DATASETS } from '@/tests/fixtures/sampleDatasets';
import type { BusinessRecord, DatasetInfo } from '@/types/bi';

function makeSalesDataset(records: BusinessRecord[], name = 'Test Sales'): DatasetInfo {
  return {
    id: `ds-${name}`,
    name,
    datasetType: 'sales_transactions',
    source: 'user',
    filename: `${name}.csv`,
    uploadedAt: '2026-12-01T00:00:00Z',
    dateRangeStart: records[0]?.record_date ?? null,
    dateRangeEnd: records[records.length - 1]?.record_date ?? null,
    availableFields: ['record_date', 'revenue', 'quantity', 'product_name'],
    mappedFieldKeys: ['record_date', 'revenue', 'quantity', 'product_name'],
    records,
    importedRows: records.map((r) => ({ ...r })),
    validationSummary: {
      totalRows: records.length,
      validRows: records.length,
      warningRows: 0,
      rejectedRows: 0,
      duplicateRows: 0,
      issues: [],
      rejectedPreview: [],
    },
  };
}

const ALL_RANGE = { preset: 'all' as const, startDate: '', endDate: '' };

describe('Stage 8: Insufficient Data & Missing Period Guards', () => {
  it('refuses to generate forecasts for empty or < 4 month datasets', () => {
    const emptyReport = generateStage8Forecast([], ALL_RANGE, 'revenue', 6);
    expect(emptyReport.isReady).toBe(false);
    expect(emptyReport.futureRows).toHaveLength(0);

    const shortRecords: BusinessRecord[] = [
      { id: '1', record_date: '2026-09-10', revenue: 1000 },
      { id: '2', record_date: '2026-10-10', revenue: 1200 },
      { id: '3', record_date: '2026-11-10', revenue: 1400 },
    ];
    const shortReport = generateStage8Forecast(
      [makeSalesDataset(shortRecords)],
      ALL_RANGE,
      'revenue',
      6
    );
    expect(shortReport.isReady).toBe(false);
    expect(shortReport.blockedReason).toContain('at least 4 chronological periods');
  });

  it('refuses profit or sales-unit forecasts when required columns are absent', () => {
    const revOnly: BusinessRecord[] = [
      { id: '1', record_date: '2026-06-10', revenue: 1000 },
      { id: '2', record_date: '2026-07-10', revenue: 1100 },
      { id: '3', record_date: '2026-08-10', revenue: 1200 },
      { id: '4', record_date: '2026-09-10', revenue: 1300 },
      { id: '5', record_date: '2026-10-10', revenue: 1400 },
      { id: '6', record_date: '2026-11-10', revenue: 1500 },
    ];
    const ds = [makeSalesDataset(revOnly)];

    const unitsReport = generateStage8Forecast(ds, ALL_RANGE, 'sales_units', 4);
    expect(unitsReport.isReady).toBe(false);
    expect(unitsReport.blockedReason).toContain('quantity');

    const netReport = generateStage8Forecast(ds, ALL_RANGE, 'net_profit', 4);
    expect(netReport.isReady).toBe(false);
    expect(netReport.blockedReason).toContain('COGS');
  });

  it('restricts 4-5 period series to baseline models instead of complex trend regression', () => {
    const fiveMonths: BusinessRecord[] = [
      { id: '1', record_date: '2026-07-10', revenue: 1000 },
      { id: '2', record_date: '2026-08-10', revenue: 1100 },
      { id: '3', record_date: '2026-09-10', revenue: 1200 },
      { id: '4', record_date: '2026-10-10', revenue: 1300 },
      { id: '5', record_date: '2026-11-10', revenue: 1400 },
    ];
    const report = generateStage8Forecast(
      [makeSalesDataset(fiveMonths)],
      ALL_RANGE,
      'revenue',
      3,
      'ols_linear'
    );
    expect(report.isReady).toBe(true);
    expect(report.modelUsed === 'moving_average' || report.modelUsed === 'naive_last').toBe(true);
    expect(report.limitations.some((l) => l.includes('>= 6 periods'))).toBe(true);
  });

  it('detects missing calendar months and lists them in limitations', () => {
    const gaps = detectMissingCalendarMonths(['2026-01', '2026-02', '2026-04', '2026-07']);
    expect(gaps).toEqual(['2026-03', '2026-05', '2026-06']);

    const gappedRecords: BusinessRecord[] = [
      { id: '1', record_date: '2026-01-10', revenue: 1000 },
      { id: '2', record_date: '2026-02-10', revenue: 1100 },
      { id: '3', record_date: '2026-04-10', revenue: 1300 },
      { id: '4', record_date: '2026-05-10', revenue: 1400 },
      { id: '5', record_date: '2026-07-10', revenue: 1600 },
      { id: '6', record_date: '2026-08-10', revenue: 1700 },
    ];

    const report = generateStage8Forecast(
      [makeSalesDataset(gappedRecords)],
      ALL_RANGE,
      'revenue',
      3
    );
    expect(report.isReady).toBe(true);
    expect(report.missingPeriods).toEqual(['2026-03', '2026-06']);
    expect(report.limitations.some((l) => l.includes('missing calendar month'))).toBe(true);
  });
});

describe('Stage 8: Multi-Dataset & Demo Forecasting with Chronological Train/Test Split', () => {
  it('evaluates MAE/RMSE chronologically against baseline on 12-month demo revenue, units, profit, and product sales', () => {
    const revReport = generateStage8Forecast(
      DEMO_BUSINESS_DATASETS,
      ALL_RANGE,
      'revenue',
      6,
      'auto',
      undefined,
      true
    );
    expect(revReport.isReady).toBe(true);
    expect(revReport.isDemoData).toBe(true);
    expect(revReport.trainCount).toBe(9);
    expect(revReport.testCount).toBe(3);
    expect(revReport.backtestRows).toHaveLength(3);
    expect(revReport.futureRows).toHaveLength(6);
    expect(revReport.accuracy).not.toBeNull();
    expect(revReport.modelComparisons.length).toBeGreaterThanOrEqual(3);

    // OLS forecast should include valid prediction intervals (lower <= pred <= upper)
    const olsReport = generateStage8Forecast(
      DEMO_BUSINESS_DATASETS,
      ALL_RANGE,
      'revenue',
      4,
      'ols_linear',
      undefined,
      true
    );
    expect(olsReport.modelUsed).toBe('ols_linear');
    for (const row of olsReport.futureRows) {
      expect(row.lowerBound).not.toBeNull();
      expect(row.upperBound).not.toBeNull();
      expect(row.lowerBound!).toBeLessThanOrEqual(row.predicted);
      expect(row.upperBound!).toBeGreaterThanOrEqual(row.predicted);
    }

    const unitsReport = generateStage8Forecast(
      DEMO_BUSINESS_DATASETS,
      ALL_RANGE,
      'sales_units',
      4,
      'auto',
      undefined,
      true
    );
    expect(unitsReport.isReady).toBe(true);
    expect(unitsReport.unit).toBe('number');

    const netProfitReport = generateStage8Forecast(
      DEMO_BUSINESS_DATASETS,
      ALL_RANGE,
      'net_profit',
      4,
      'auto',
      undefined,
      true
    );
    expect(netProfitReport.isReady).toBe(true);

    const productReport = generateStage8Forecast(
      DEMO_BUSINESS_DATASETS,
      ALL_RANGE,
      'product_sales',
      3,
      'auto',
      'Single-Origin Espresso Roast',
      true
    );
    expect(productReport.isReady).toBe(true);
    expect(productReport.targetLabel).toContain('Single-Origin Espresso Roast');
  });

  it('forecasts directly from an uploaded Income Statements dataset', () => {
    const incomeDs: DatasetInfo = {
      id: 'inc-1',
      name: 'Uploaded Income Statements',
      datasetType: 'income_statements',
      source: 'user',
      filename: 'income.csv',
      uploadedAt: '2026-12-01T00:00:00Z',
      dateRangeStart: '2026-05-01',
      dateRangeEnd: '2026-10-31',
      availableFields: [],
      mappedFieldKeys: ['period_start', 'period_end', 'revenue', 'net_profit'],
      records: [],
      importedRows: [
        { period_start: '2026-05-01', period_end: '2026-05-31', revenue: 40000, net_profit: 8000 },
        { period_start: '2026-06-01', period_end: '2026-06-30', revenue: 42000, net_profit: 8600 },
        { period_start: '2026-07-01', period_end: '2026-07-31', revenue: 43500, net_profit: 9100 },
        { period_start: '2026-08-01', period_end: '2026-08-31', revenue: 45000, net_profit: 9600 },
        { period_start: '2026-09-01', period_end: '2026-09-30', revenue: 47200, net_profit: 10300 },
        { period_start: '2026-10-01', period_end: '2026-10-31', revenue: 49500, net_profit: 11100 },
      ],
      validationSummary: {
        totalRows: 6,
        validRows: 6,
        warningRows: 0,
        rejectedRows: 0,
        duplicateRows: 0,
        issues: [],
        rejectedPreview: [],
      },
    };

    const report = generateStage8Forecast([incomeDs], ALL_RANGE, 'net_profit', 3, 'ols_linear');
    expect(report.isReady).toBe(true);
    expect(report.trainCount).toBe(4);
    expect(report.testCount).toBe(2);
    expect(report.futureRows[0]!.predicted).toBeGreaterThan(11000);
  });

  it('automatically forecasts daily periods when a single upload spans < 4 months with >= 6 days', () => {
    const dailyRecords: BusinessRecord[] = Array.from({ length: 10 }, (_, idx) => ({
      id: `d-${idx + 1}`,
      record_date: `2026-11-${String(idx + 1).padStart(2, '0')}`,
      revenue: 1000 + idx * 120,
    }));
    const report = generateStage8Forecast([makeSalesDataset(dailyRecords)], ALL_RANGE, 'revenue', 4, 'ols_linear');
    expect(report.isReady).toBe(true);
    expect(report.targetLabel).toContain('Daily');
    expect(report.futureRows).toHaveLength(4);
    expect(report.futureRows[0]!.period).toBe('2026-11-11');
  });
});
