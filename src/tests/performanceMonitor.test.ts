import { describe, expect, it } from 'vitest';
import {
  analyzeBusinessPerformance,
  computeMeanAndStdDev,
  computeQuartilesAndIqr,
  computeTrailingMovingAverage,
  DEFAULT_MONITORING_THRESHOLDS,
} from '@/analytics/performanceMonitor';
import type { BusinessRecord, DatasetInfo } from '@/types/bi';

function buildDatasetFromRecords(records: BusinessRecord[]): DatasetInfo[] {
  return [
    {
      id: 'perf-ds-1',
      name: 'Test Ledger',
      datasetType: 'sales_transactions',
      source: 'user',
      filename: 'test.csv',
      uploadedAt: '2026-12-01T00:00:00Z',
      dateRangeStart: records[0]?.record_date ?? null,
      dateRangeEnd: records[records.length - 1]?.record_date ?? null,
      availableFields: [
        'record_date',
        'product_name',
        'category',
        'revenue',
        'cogs',
        'operating_expenses',
        'inventory_value',
      ],
      mappedFieldKeys: [
        'record_date',
        'product_name',
        'category',
        'revenue',
        'cogs',
        'operating_expenses',
        'inventory_value',
      ],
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
    },
  ];
}

describe('Stage 7: Statistical Helpers & Noise Guard', () => {
  it('computes mean, stdDev, trailing moving average, and IQR bounds accurately', () => {
    const values = [100, 102, 98, 101, 99, 103];
    const stats = computeMeanAndStdDev(values);
    expect(stats.mean).toBeCloseTo(100.5, 4);
    expect(stats.stdDev).toBeGreaterThan(0);

    expect(computeTrailingMovingAverage(values, 1, 3)).toBeNull();
    expect(computeTrailingMovingAverage(values, 2, 3)).toBeCloseTo(100, 4);

    const iqr = computeQuartilesAndIqr([10, 12, 13, 14, 15, 50], 1.5);
    expect(iqr).not.toBeNull();
    expect(iqr!.upperFence).toBeLessThan(50); // 50 is an IQR outlier
  });

  it('does NOT label normal minor business fluctuations as anomalies', () => {
    const normalRecords: BusinessRecord[] = [
      { id: '1', record_date: '2026-06-15', product_name: 'Espresso', category: 'Coffee', revenue: 10000, cogs: 4000, operating_expenses: 2500, inventory_value: 8000 },
      { id: '2', record_date: '2026-07-15', product_name: 'Espresso', category: 'Coffee', revenue: 10300, cogs: 4120, operating_expenses: 2550, inventory_value: 8100 },
      { id: '3', record_date: '2026-08-15', product_name: 'Espresso', category: 'Coffee', revenue: 9900, cogs: 3960, operating_expenses: 2480, inventory_value: 7950 },
      { id: '4', record_date: '2026-09-15', product_name: 'Espresso', category: 'Coffee', revenue: 10200, cogs: 4080, operating_expenses: 2520, inventory_value: 8050 },
      { id: '5', record_date: '2026-10-15', product_name: 'Espresso', category: 'Coffee', revenue: 10400, cogs: 4160, operating_expenses: 2560, inventory_value: 8150 },
      { id: '6', record_date: '2026-11-15', product_name: 'Espresso', category: 'Coffee', revenue: 10150, cogs: 4060, operating_expenses: 2510, inventory_value: 8080 },
    ];

    const report = analyzeBusinessPerformance(
      buildDatasetFromRecords(normalRecords),
      { preset: 'all', startDate: '', endDate: '' },
      [],
      DEFAULT_MONITORING_THRESHOLDS,
      'USD'
    );

    expect(report.hasEnoughHistoryForComparison).toBe(true);
    expect(report.hasEnoughHistoryForStats).toBe(true);
    expect(report.alerts).toHaveLength(0);
    expect(report.historicalRows).toHaveLength(6);
  });
});

describe('Stage 7: Anomaly Detection on Unusual Dataset', () => {
  it('detects revenue drop, margin decline, expense spike, inventory jump, and declining/low-margin products', () => {
    const unusualRecords: BusinessRecord[] = [
      // Stable months 1-5
      { id: '1', record_date: '2026-06-15', product_name: 'Espresso', category: 'Coffee', revenue: 10000, cogs: 4000, operating_expenses: 2000, inventory_value: 5000 },
      { id: '2', record_date: '2026-07-15', product_name: 'Espresso', category: 'Coffee', revenue: 10200, cogs: 4080, operating_expenses: 2050, inventory_value: 5100 },
      { id: '3', record_date: '2026-08-15', product_name: 'Espresso', category: 'Coffee', revenue: 10100, cogs: 4040, operating_expenses: 2020, inventory_value: 5050 },
      { id: '4', record_date: '2026-09-15', product_name: 'Espresso', category: 'Coffee', revenue: 10300, cogs: 4120, operating_expenses: 2040, inventory_value: 5150 },
      { id: '5', record_date: '2026-10-15', product_name: 'Espresso', category: 'Coffee', revenue: 10000, cogs: 4000, operating_expenses: 2000, inventory_value: 5000 },
      { id: '6', record_date: '2026-10-16', product_name: 'LowMarginMug', category: 'Gear', revenue: 1000, cogs: 850, operating_expenses: 100, inventory_value: 5000 },
      // Month 6: sharp revenue drop (-40%), margin collapse, OpEx spike (+100%), inventory buildup (+80%)
      { id: '7', record_date: '2026-11-15', product_name: 'Espresso', category: 'Coffee', revenue: 6000, cogs: 4200, operating_expenses: 4200, inventory_value: 9000 },
      { id: '8', record_date: '2026-11-16', product_name: 'LowMarginMug', category: 'Gear', revenue: 500, cogs: 440, operating_expenses: 100, inventory_value: 9000 },
    ];

    const report = analyzeBusinessPerformance(
      buildDatasetFromRecords(unusualRecords),
      { preset: 'all', startDate: '', endDate: '' },
      [],
      DEFAULT_MONITORING_THRESHOLDS,
      'USD'
    );

    const categories = new Set(report.alerts.map((a) => a.category));
    expect(categories.has('revenue')).toBe(true);
    expect(categories.has('margin')).toBe(true);
    expect(categories.has('expense')).toBe(true);
    expect(categories.has('inventory')).toBe(true);
    expect(categories.has('product')).toBe(true);

    // Every alert must contain required explainability fields
    for (const alert of report.alerts) {
      expect(alert.metricName.length).toBeGreaterThan(0);
      expect(alert.observedValue.length).toBeGreaterThan(0);
      expect(alert.comparisonValue.length).toBeGreaterThan(0);
      expect(alert.timePeriod.length).toBeGreaterThan(0);
      expect(alert.reason.length).toBeGreaterThan(0);
      expect(alert.supportingData.method.length).toBeGreaterThan(0);
    }

    // Verify declining & low-margin product watchlist statuses
    const espresso = report.productTrends.find((p) => p.productName === 'Espresso');
    const mug = report.productTrends.find((p) => p.productName === 'LowMarginMug');
    expect(espresso?.status).toBe('declining');
    expect(mug?.status).toBe('declining'); // -50% drop AND 14% margin
  });

  it('respects user-configured higher thresholds to suppress minor warnings', () => {
    const mildShiftRecords: BusinessRecord[] = [
      { id: '1', record_date: '2026-09-15', revenue: 10000, cogs: 4000, operating_expenses: 2000 },
      { id: '2', record_date: '2026-10-15', revenue: 10000, cogs: 4000, operating_expenses: 2000 },
      { id: '3', record_date: '2026-11-15', revenue: 8400, cogs: 3360, operating_expenses: 2320 }, // -16% rev, +16% opex
    ];

    const defaultReport = analyzeBusinessPerformance(
      buildDatasetFromRecords(mildShiftRecords),
      { preset: 'all', startDate: '', endDate: '' },
      [],
      DEFAULT_MONITORING_THRESHOLDS,
      'USD'
    );
    expect(defaultReport.alerts.length).toBeGreaterThanOrEqual(2);

    const relaxedReport = analyzeBusinessPerformance(
      buildDatasetFromRecords(mildShiftRecords),
      { preset: 'all', startDate: '', endDate: '' },
      [],
      {
        ...DEFAULT_MONITORING_THRESHOLDS,
        revenueChangePct: 25,
        expenseSpikePct: 25,
      },
      'USD'
    );
    expect(relaxedReport.alerts).toHaveLength(0);
  });

  it('automatically falls back to daily comparison when a single upload spans one month', () => {
    const oneMonthDaily: BusinessRecord[] = [
      { id: '1', record_date: '2026-11-01', revenue: 1000, cogs: 400, operating_expenses: 200 },
      { id: '2', record_date: '2026-11-02', revenue: 1100, cogs: 420, operating_expenses: 210 },
      { id: '3', record_date: '2026-11-03', revenue: 1050, cogs: 410, operating_expenses: 205 },
      { id: '4', record_date: '2026-11-04', revenue: 1080, cogs: 415, operating_expenses: 200 },
      { id: '5', record_date: '2026-11-05', revenue: 650, cogs: 350, operating_expenses: 360 },
    ];
    const report = analyzeBusinessPerformance(
      buildDatasetFromRecords(oneMonthDaily),
      { preset: 'all', startDate: '', endDate: '' },
      [],
      DEFAULT_MONITORING_THRESHOLDS,
      'USD'
    );
    expect(report.hasEnoughHistoryForComparison).toBe(true);
    expect(report.historicalRows).toHaveLength(5);
    expect(report.alerts.length).toBeGreaterThanOrEqual(1);
  });
});
