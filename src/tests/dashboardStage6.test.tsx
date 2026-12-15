import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import {
  buildCustomerPerformance,
  buildGranularTimeSeries,
  buildInventoryPerformance,
} from '@/analytics/chartDataBuilder';
import { DataTable, type TableColumn } from '@/components/ui/Table';
import { DEMO_BUSINESS_DATASETS, DEMO_DATASET } from '@/tests/fixtures/sampleDatasets';

describe('Stage 6: Granularity & Chart Data Builders', () => {
  it('aggregates monthly, quarterly, and yearly series accurately with explicit EBITDA', () => {
    const incomeRows =
      DEMO_BUSINESS_DATASETS.find((d) => d.datasetType === 'income_statements')?.importedRows ?? [];

    const monthly = buildGranularTimeSeries(DEMO_DATASET.records, incomeRows, 'monthly');
    const quarterly = buildGranularTimeSeries(DEMO_DATASET.records, incomeRows, 'quarterly');
    const yearly = buildGranularTimeSeries(DEMO_DATASET.records, incomeRows, 'yearly');

    expect(monthly).toHaveLength(12);
    expect(quarterly.length).toBeGreaterThanOrEqual(4);
    expect(yearly.length).toBe(2); // 2025 (Dec) + 2026 (Jan-Nov)
    expect(monthly.every((p) => p.hasExplicitEbitda && p.ebitdaValue !== null)).toBe(true);

    // Without income statements (no D&A), EBITDA value stays null so it is never fabricated
    const withoutDa = buildGranularTimeSeries(DEMO_DATASET.records, [], 'monthly');
    expect(withoutDa.every((p) => !p.hasExplicitEbitda && p.ebitdaValue === null)).toBe(true);

    // Daily chart granularity caps output at up to 31 days
    const fortyFiveDays = Array.from({ length: 45 }, (_, idx) => {
      const dt = new Date(Date.UTC(2026, 0, 1 + idx)).toISOString().slice(0, 10);
      return {
        id: `d-${idx}`,
        record_date: dt,
        revenue: 1000 + idx,
        cogs: 400,
        operating_expenses: 200,
      };
    });
    const daily = buildGranularTimeSeries(fortyFiveDays, [], 'daily');
    expect(daily).toHaveLength(31);
    expect(daily[0]?.period).toBe('2026-01-15');
    expect(daily[30]?.period).toBe('2026-02-14');
  });

  it('builds customer and inventory performance series from demo datasets', () => {
    const customers = buildCustomerPerformance(DEMO_DATASET.records, [], 5);
    expect(customers).toHaveLength(5);
    expect(customers[0]!.revenue).toBeGreaterThanOrEqual(customers[1]!.revenue);

    const inventory = buildInventoryPerformance(DEMO_DATASET.records, DEMO_BUSINESS_DATASETS);
    expect(inventory).toHaveLength(12);
    expect(inventory[0]!.inventoryValue).toBeGreaterThan(0);
  });
});

describe('Stage 6: Sortable DataTable Component', () => {
  interface Row {
    id: string;
    name: string;
    amount: number;
  }

  const columns: TableColumn<Row>[] = [
    {
      key: 'name',
      header: 'Item',
      sortValue: (r) => r.name,
      render: (r) => <span>{r.name}</span>,
    },
    {
      key: 'amount',
      header: 'Amount',
      align: 'right',
      sortValue: (r) => r.amount,
      render: (r) => <span>{r.amount}</span>,
    },
  ];

  const rows: Row[] = [
    { id: '1', name: 'Beta', amount: 100 },
    { id: '2', name: 'Alpha', amount: 300 },
    { id: '3', name: 'Gamma', amount: 200 },
  ];

  it('sorts rows descending then ascending when header button is clicked', () => {
    render(<DataTable columns={columns} data={rows} rowKey={(r) => r.id} />);

    const amountBtn = screen.getByRole('button', { name: /Amount/i });
    fireEvent.click(amountBtn); // desc: 300, 200, 100
    let cells = screen.getAllByRole('cell');
    expect(cells[1]?.textContent).toBe('300');

    fireEvent.click(amountBtn); // asc: 100, 200, 300
    cells = screen.getAllByRole('cell');
    expect(cells[1]?.textContent).toBe('100');
  });
});
