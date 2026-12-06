import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { DatasetCategory } from '@/types/bi';
import {
  autoDetectDatasetType,
  buildErrorReportCsv,
  parseCsvText,
  validateAndTransformDataset,
} from '@/validation/csvIngestion';
import { DATASET_TYPE_SPECS } from '@/validation/datasetSchemas';

const TEMPLATE_FILES: Array<{ type: DatasetCategory; filename: string; expectedRows: number }> = [
  { type: 'sales_transactions', filename: 'sales_transactions_template.csv', expectedRows: 5 },
  { type: 'income_statements', filename: 'income_statements_template.csv', expectedRows: 4 },
  { type: 'balance_sheets', filename: 'balance_sheets_template.csv', expectedRows: 3 },
  { type: 'cash_flow_statements', filename: 'cash_flow_statements_template.csv', expectedRows: 3 },
  { type: 'customers', filename: 'customers_template.csv', expectedRows: 4 },
  { type: 'products', filename: 'products_template.csv', expectedRows: 4 },
  { type: 'inventory_records', filename: 'inventory_records_template.csv', expectedRows: 4 },
];

describe('Stage 4: All 7 CSV Templates Parse & Validate Cleanly', () => {
  for (const item of TEMPLATE_FILES) {
    it(`validates ${item.filename} (${item.type}) with 0 rejections`, () => {
      const csvPath = join(process.cwd(), 'src', 'tests', 'fixtures', 'templates', item.filename);
      const csvText = readFileSync(csvPath, 'utf-8');

      const preview = parseCsvText(csvText, item.type);
      expect(preview.headers.length).toBeGreaterThan(0);

      // Ensure required fields auto-mapped
      const spec = DATASET_TYPE_SPECS[item.type];
      const mappedTargets = new Set(Object.values(preview.suggestedMapping).filter(Boolean));
      for (const field of spec.fields.filter((f) => f.required)) {
        expect(mappedTargets.has(field.key)).toBe(true);
      }

      const result = validateAndTransformDataset(
        preview.rawRows,
        preview.suggestedMapping,
        item.type
      );

      expect(result.validationSummary.totalRows).toBe(item.expectedRows);
      expect(result.validationSummary.validRows).toBe(item.expectedRows);
      expect(result.validationSummary.rejectedRows).toBe(0);
      expect(result.importedRows).toHaveLength(item.expectedRows);
    });
  }
});

describe('Stage 4: Strict Rejection, Duplicate Detection & Error Reporting', () => {
  it('detects invalid dates, invalid numbers, missing values, and duplicate rows without silent drops', () => {
    const dirtyCsv = [
      'record_date,order_id,product_name,revenue,cogs',
      '2026-11-01,ORD-1,Espresso,120,45',
      '2026-02-30,ORD-2,Espresso,100,40', // impossible calendar date
      '2026-11-02,ORD-3,Grinder,not_a_number,50', // invalid numeric
      '2026-11-03,ORD-4,Matcha,,20', // missing required revenue
      '2026-11-01,ORD-1,Espresso,120,45', // duplicate within CSV
      '2026-11-04,ORD-5,Tumbler,-30,10', // negative revenue rejected
    ].join('\n');

    const preview = parseCsvText(dirtyCsv, 'sales_transactions');
    const result = validateAndTransformDataset(
      preview.rawRows,
      preview.suggestedMapping,
      'sales_transactions'
    );

    expect(result.validationSummary.totalRows).toBe(6);
    expect(result.validationSummary.validRows).toBe(1);
    expect(result.validationSummary.rejectedRows).toBe(5);
    expect(result.validationSummary.duplicateRows).toBe(1);
    expect(result.validationSummary.rejectedPreview).toHaveLength(5);

    const categories = new Set(result.validationSummary.issues.map((i) => i.category));
    expect(categories.has('date')).toBe(true);
    expect(categories.has('type')).toBe(true);
    expect(categories.has('missing')).toBe(true);
    expect(categories.has('duplicate')).toBe(true);
    expect(categories.has('range')).toBe(true);

    const errorCsv = buildErrorReportCsv(result.validationSummary);
    expect(errorCsv).toContain('CSV_Row_Number');
    expect(errorCsv).toContain('Invalid date');
    expect(errorCsv).toContain('Duplicate record detected');
  });

  it('prevents cross-import duplicate records against already imported datasets', () => {
    const csv = [
      'external_customer_id,customer_name,total_orders,total_spend',
      'CUST-101,Maya Lin,8,1420.50',
      'CUST-109,New Buyer,2,250.00',
    ].join('\n');

    const preview = parseCsvText(csv, 'customers');
    const result = validateAndTransformDataset(
      preview.rawRows,
      preview.suggestedMapping,
      'customers',
      [{ external_customer_id: 'CUST-101', customer_name: 'Maya Lin', total_orders: 8, total_spend: 1420.5 }]
    );

    expect(result.validationSummary.validRows).toBe(1);
    expect(result.validationSummary.duplicateRows).toBe(1);
    expect(result.importedRows[0]?.external_customer_id).toBe('CUST-109');
  });

  it('rejects income statement rows where period_end < period_start', () => {
    const csv = [
      'period_start,period_end,revenue,cogs,operating_expenses',
      '2026-10-31,2026-10-01,10000,4000,2000',
    ].join('\n');

    const preview = parseCsvText(csv, 'income_statements');
    const result = validateAndTransformDataset(
      preview.rawRows,
      preview.suggestedMapping,
      'income_statements'
    );

    expect(result.validationSummary.validRows).toBe(0);
    expect(result.validationSummary.rejectedRows).toBe(1);
    expect(result.validationSummary.issues[0]?.message).toContain('earlier than period_start');
  });

  it('parses Indian Rupees (₹), DD/MM/YYYY dates, and auto-detects dataset types cleanly', () => {
    const csv = [
      'Order Date,Product,Amount,Cost,Units',
      '06/12/2026,Espresso Pack,"₹12,500","₹5,200",10',
      '07-12-2026,Matcha Tin,"Rs. 8,400","₹3,100",6',
    ].join('\n');

    const preview = parseCsvText(csv, 'sales_transactions');
    const detected = autoDetectDatasetType(preview.headers);
    expect(detected).toBe('sales_transactions');

    const result = validateAndTransformDataset(preview.rawRows, preview.suggestedMapping, detected);
    expect(result.validationSummary.validRows).toBe(2);
    expect(result.validationSummary.rejectedRows).toBe(0);
    expect(result.records[0]?.record_date).toBe('2026-12-06');
    expect(result.records[0]?.revenue).toBe(12500);
    expect(result.records[1]?.record_date).toBe('2026-12-07');
    expect(result.records[1]?.revenue).toBe(8400);
  });
});
