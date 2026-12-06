import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, RefreshCw, Search, X } from 'lucide-react';
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Input } from '@/components/ui';
import type { DatasetInfo } from '@/types/bi';
import { downloadErrorReportCsv } from '@/validation/csvIngestion';
import { DATASET_TYPE_SPECS } from '@/validation/datasetSchemas';

export interface DatasetRecordsExplorerProps {
  dataset: DatasetInfo;
  businessName: string;
  onClose: () => void;
  onReimport: (dataset: DatasetInfo) => void;
}

const PAGE_SIZE = 10;

export function DatasetRecordsExplorer({
  dataset,
  businessName,
  onClose,
  onReimport,
}: DatasetRecordsExplorerProps) {
  const [activeTab, setActiveTab] = useState<'imported' | 'rejected'>('imported');
  const [searchQuery, setSearchQuery] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [page, setPage] = useState(1);

  const spec = DATASET_TYPE_SPECS[dataset.datasetType];

  const columns = useMemo(() => {
    if (dataset.mappedFieldKeys.length > 0) {
      return dataset.mappedFieldKeys;
    }
    const first = dataset.importedRows[0];
    return first ? Object.keys(first).filter((k) => k !== 'id') : [];
  }, [dataset]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return dataset.importedRows.filter((row) => {
      if (dateFilter) {
        const matchesDate = spec.dateColumns.some((dc) =>
          String(row[dc] ?? '').includes(dateFilter)
        );
        if (!matchesDate) return false;
      }
      if (!q) return true;
      return columns.some((col) =>
        String(row[col] ?? '')
          .toLowerCase()
          .includes(q)
      );
    });
  }, [dataset.importedRows, columns, searchQuery, dateFilter, spec.dateColumns]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = filteredRows.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <Card>
      <CardHeader>
        <div>
          <div className="mb-1.5 flex flex-wrap items-center gap-2">
            <Badge tone="brand">{spec.label}</Badge>
            <Badge tone="success">{dataset.importedRows.length} Imported Rows</Badge>
            {dataset.validationSummary.rejectedRows > 0 && (
              <Badge tone="warning">
                {dataset.validationSummary.rejectedRows} Rejected Rows
              </Badge>
            )}
          </div>
          <CardTitle>{dataset.name} — Details &amp; Records</CardTitle>
          <CardDescription>
            Business: {businessName} • File: {dataset.filename} • Uploaded:{' '}
            {new Date(dataset.uploadedAt).toLocaleString()}
          </CardDescription>
        </div>
        <div className="flex flex-wrap gap-2">
          {dataset.validationSummary.issues.length > 0 && (
            <Button
              variant="outline"
              size="sm"
              leftIcon={<Download className="h-3.5 w-3.5" />}
              onClick={() => downloadErrorReportCsv(dataset.validationSummary, dataset.filename)}
            >
              Error Report
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={() => onReimport(dataset)}
          >
            Re-import Corrected Data
          </Button>
          <Button variant="ghost" size="sm" onClick={onClose} aria-label="Close dataset details">
            <X className="h-4 w-4" />
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
            <p className="text-slate-500">Dataset Type</p>
            <p className="mt-0.5 font-semibold text-slate-900">{spec.label}</p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
            <p className="text-slate-500">Mapped Columns</p>
            <p className="mt-0.5 font-semibold text-slate-900">{columns.length} fields</p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
            <p className="text-slate-500">Date Span</p>
            <p className="mt-0.5 font-semibold text-slate-900">
              {dataset.dateRangeStart && dataset.dateRangeEnd
                ? `${dataset.dateRangeStart} → ${dataset.dateRangeEnd}`
                : 'Non-dated catalog'}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
            <p className="text-slate-500">Business / User Scope</p>
            <p className="mt-0.5 truncate font-mono text-[11px] text-slate-800">
              {dataset.businessId ?? 'local-business'}
            </p>
          </div>
        </div>

        {/* Tab Toggle: Imported Records vs Rejected Rows */}
        <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
          <button
            type="button"
            onClick={() => setActiveTab('imported')}
            className={[
              'cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold',
              activeTab === 'imported'
                ? 'bg-[var(--bi-brand-primary)] text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200',
            ].join(' ')}
          >
            Imported Records ({dataset.importedRows.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('rejected')}
            className={[
              'cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold',
              activeTab === 'rejected'
                ? 'bg-[var(--bi-brand-primary)] text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200',
            ].join(' ')}
          >
            Rejected Rows &amp; Issues ({dataset.validationSummary.rejectedRows})
          </button>
        </div>

        {activeTab === 'imported' ? (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                placeholder="Search imported records across any column..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                leftIcon={<Search className="h-4 w-4" />}
              />
              {spec.dateColumns.length > 0 && (
                <Input
                  placeholder="Filter by date or month (e.g. 2026-10)..."
                  value={dateFilter}
                  onChange={(e) => {
                    setDateFilter(e.target.value);
                    setPage(1);
                  }}
                />
              )}
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full border-collapse text-xs">
                <thead className="border-b border-slate-200 bg-slate-50">
                  <tr>
                    {columns.map((col) => (
                      <th
                        key={col}
                        className="whitespace-nowrap px-3 py-2.5 text-left font-semibold uppercase tracking-wider text-slate-600"
                      >
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {pageRows.length === 0 ? (
                    <tr>
                      <td colSpan={Math.max(1, columns.length)} className="px-4 py-8 text-center text-slate-500">
                        No matching records found.
                      </td>
                    </tr>
                  ) : (
                    pageRows.map((row, idx) => (
                      <tr key={`rec-${safePage}-${idx}`} className="hover:bg-slate-50">
                        {columns.map((col) => (
                          <td key={col} className="whitespace-nowrap px-3 py-2 text-slate-700">
                            {row[col] !== null && row[col] !== undefined && row[col] !== ''
                              ? String(row[col])
                              : '—'}
                          </td>
                        ))}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between text-xs text-slate-600">
              <span>
                Showing {filteredRows.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1}–
                {Math.min(safePage * PAGE_SIZE, filteredRows.length)} of {filteredRows.length} matching records
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  leftIcon={<ChevronLeft className="h-3.5 w-3.5" />}
                >
                  Prev
                </Button>
                <span>
                  Page {safePage} of {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  rightIcon={<ChevronRight className="h-3.5 w-3.5" />}
                >
                  Next
                </Button>
              </div>
            </div>
          </>
        ) : dataset.validationSummary.rejectedPreview.length === 0 ? (
          <p className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-6 text-center text-xs text-slate-600">
            All rows in this import passed validation with zero rejected rows.
          </p>
        ) : (
          <div className="max-h-64 overflow-y-auto rounded-xl border border-slate-200">
            <table className="w-full border-collapse text-xs">
              <thead className="border-b border-slate-200 bg-slate-50">
                <tr>
                  <th className="px-3 py-2 text-left font-semibold text-slate-600">Sheet Row #</th>
                  <th className="px-3 py-2 text-left font-semibold text-slate-600">Rejection Reason</th>
                  <th className="px-3 py-2 text-left font-semibold text-slate-600">Original Raw Data</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {dataset.validationSummary.rejectedPreview.map((rej) => (
                  <tr key={`rej-${rej.rowNumber}`}>
                    <td className="px-3 py-2 font-mono">{rej.rowNumber}</td>
                    <td className="px-3 py-2 text-red-700">{rej.reason}</td>
                    <td className="px-3 py-2 font-mono text-[11px] text-slate-500">
                      {JSON.stringify(rej.rawRow)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
