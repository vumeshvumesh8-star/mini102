import Papa from 'papaparse';
import {
  MAX_CSV_ROW_COUNT,
  validateUploadFileSecurity,
} from '@/validation/inputSanitizer';
import type {
  BusinessRecord,
  CanonicalField,
  DatasetCategory,
  ImportedRecordRow,
  RejectedRowEntry,
  ValidationIssue,
  ValidationSummary,
} from '@/types/bi';
import { DATASET_TYPE_SPECS } from './datasetSchemas';

export type ColumnMapping = Record<string, string>;

export interface ParsedCsvPreview {
  headers: string[];
  rawRows: Record<string, string>[];
  suggestedMapping: ColumnMapping;
}

export interface CsvValidationOutput {
  records: BusinessRecord[];
  importedRows: ImportedRecordRow[];
  availableFields: CanonicalField[];
  mappedFieldKeys: string[];
  dateRangeStart: string | null;
  dateRangeEnd: string | null;
  validationSummary: ValidationSummary;
}

export function parseCsvFile(
  file: File,
  datasetType: DatasetCategory
): Promise<ParsedCsvPreview> {
  const secCheck = validateUploadFileSecurity(file);
  if (!secCheck.valid) {
    return Promise.reject(new Error(secCheck.error ?? 'CSV file failed security validation.'));
  }

  return new Promise((resolve, reject) => {
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: 'greedy',
      transformHeader: (h) => h.trim(),
      complete: (results) => {
        const headers = results.meta.fields?.filter(Boolean) ?? [];
        if (headers.length === 0) {
          reject(new Error('CSV file contains no readable header columns.'));
          return;
        }
        if (results.data.length > MAX_CSV_ROW_COUNT) {
          reject(
            new Error(
              `CSV file contains ${results.data.length} rows, exceeding the ${MAX_CSV_ROW_COUNT.toLocaleString()} row safety limit.`
            )
          );
          return;
        }
        resolve({
          headers,
          rawRows: results.data,
          suggestedMapping: autoSuggestMapping(headers, datasetType),
        });
      },
      error: (err) => {
        reject(new Error(err.message || 'Failed to parse CSV file.'));
      },
    });
  });
}

export function parseCsvText(
  csvText: string,
  datasetType: DatasetCategory
): ParsedCsvPreview {
  const results = Papa.parse<Record<string, string>>(csvText, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (h) => h.trim(),
  });
  const headers = results.meta.fields?.filter(Boolean) ?? [];
  return {
    headers,
    rawRows: results.data,
    suggestedMapping: autoSuggestMapping(headers, datasetType),
  };
}

export function detectCsvCurrency(rawRows: Record<string, string>[]): 'INR' | 'USD' | null {
  let inrHits = 0;
  let usdHits = 0;
  const sample = rawRows.slice(0, 50);
  for (const row of sample) {
    for (const val of Object.values(row)) {
      if (typeof val !== 'string') continue;
      if (/₹|\brs\.?\s*\d/i.test(val)) inrHits += 1;
      if (/\$\s*\d/.test(val)) usdHits += 1;
    }
  }
  if (inrHits > 0 && inrHits >= usdHits) return 'INR';
  if (usdHits > 0 && usdHits > inrHits) return 'USD';
  return null;
}

export function autoDetectDatasetType(
  headers: string[],
  fallbackType: DatasetCategory = 'sales_transactions'
): DatasetCategory {
  const categories = Object.keys(DATASET_TYPE_SPECS) as DatasetCategory[];
  let bestType = fallbackType;
  let bestScore = -1;

  for (const cat of categories) {
    const spec = DATASET_TYPE_SPECS[cat];
    const mapping = autoSuggestMapping(headers, cat);
    const mappedKeys = new Set(Object.values(mapping).filter(Boolean));
    const requiredFields = spec.fields.filter((f) => f.required);
    const requiredHits = requiredFields.filter((f) => mappedKeys.has(f.key)).length;
    const allRequiredMatched = requiredFields.length > 0 && requiredHits === requiredFields.length;
    const score = (allRequiredMatched ? 50 : 0) + requiredHits * 8 + mappedKeys.size;
    if (score > bestScore) {
      bestScore = score;
      bestType = cat;
    }
  }

  return bestType;
}

export function autoSuggestMapping(
  headers: string[],
  datasetType: DatasetCategory
): ColumnMapping {
  const spec = DATASET_TYPE_SPECS[datasetType];
  const mapping: ColumnMapping = {};
  const usedTargets = new Set<string>();

  for (const header of headers) {
    const normalized = header
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '');

    let matched = '';
    for (const field of spec.fields) {
      if (usedTargets.has(field.key)) continue;
      if (field.key === normalized || field.aliases.includes(normalized)) {
        matched = field.key;
        usedTargets.add(field.key);
        break;
      }
    }
    mapping[header] = matched;
  }

  return mapping;
}

function validateUtcYmd(year: number, month: number, day: number): string | null {
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  ) {
    return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }
  return null;
}

/**
 * Validates ISO YYYY-MM-DD, YYYY/MM/DD, DD/MM/YYYY, DD-MM-YYYY, or ISO timestamps
 * with strict calendar verification (rejects impossible dates such as 2026-02-30).
 */
function normalizeStrictDate(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Reject explicit malformed ISO dates first (e.g. 2026-02-30)
  const isoMatch = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T\s].*)?$/.exec(trimmed);
  if (isoMatch) {
    return validateUtcYmd(Number(isoMatch[1]), Number(isoMatch[2]), Number(isoMatch[3]));
  }

  // Month-only period strings such as 2026-01 or 2026/01 -> first day of month
  const ymMatch = /^(\d{4})[-/](\d{1,2})$/.exec(trimmed);
  if (ymMatch) {
    return validateUtcYmd(Number(ymMatch[1]), Number(ymMatch[2]), 1);
  }

  const dmyOrMdy = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})(?:\s.*)?$/.exec(trimmed);
  if (dmyOrMdy) {
    const first = Number(dmyOrMdy[1]);
    const second = Number(dmyOrMdy[2]);
    const year = Number(dmyOrMdy[3]);
    // Unambiguous MDY when second > 12 (e.g. 11/25/2026); otherwise treat as DD/MM/YYYY
    if (second > 12 && first <= 12) {
      return validateUtcYmd(year, first, second);
    }
    return validateUtcYmd(year, second, first);
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString().slice(0, 10);
}

function parseNumericCell(
  raw: string | undefined,
  isInteger: boolean
): { value?: number; valid: boolean } {
  if (raw === undefined || raw.trim() === '') return { valid: true };
  const cleaned = raw
    .trim()
    .replace(/^(rs\.?|inr|usd|eur|gbp)\s*/i, '')
    .replace(/[₹$€£,\s]/g, '');
  if (!cleaned) return { valid: true };
  const num = Number(cleaned);
  if (!Number.isFinite(num)) return { valid: false };
  if (isInteger && !Number.isInteger(num)) return { valid: false };
  return { value: num, valid: true };
}

function buildDuplicateFingerprint(
  rowObj: ImportedRecordRow,
  keyFields: string[]
): string | null {
  const parts = keyFields.map((k) => {
    const val = rowObj[k];
    return val === undefined || val === null ? '' : String(val).trim().toLowerCase();
  });

  // Require at least one non-empty key value to treat as a deterministic key
  if (parts.every((p) => p === '')) return null;
  return parts.join('|');
}

export function validateAndTransformDataset(
  rawRows: Record<string, string>[],
  mapping: ColumnMapping,
  datasetType: DatasetCategory,
  existingRows: ImportedRecordRow[] = []
): CsvValidationOutput {
  const spec = DATASET_TYPE_SPECS[datasetType];
  const issues: ValidationIssue[] = [];
  const rejectedPreview: RejectedRowEntry[] = [];
  const records: BusinessRecord[] = [];
  const importedRows: ImportedRecordRow[] = [];
  const warningRowsSet = new Set<number>();
  let rejectedRows = 0;
  let duplicateRows = 0;

  const reverseMap = new Map<string, string>();
  for (const [csvCol, targetKey] of Object.entries(mapping)) {
    if (targetKey) reverseMap.set(targetKey, csvCol);
  }

  const mappedFieldKeys = Array.from(reverseMap.keys());

  // Check required columns mapped
  const missingRequiredColumns = spec.fields.filter(
    (f) => f.required && !reverseMap.has(f.key)
  );

  // Special allowance for sales_transactions: quantity + unit_price can derive revenue
  const canDeriveRevenue =
    datasetType === 'sales_transactions' &&
    reverseMap.has('quantity') &&
    reverseMap.has('unit_price');

  const effectiveMissing = missingRequiredColumns.filter(
    (f) => !(f.key === 'revenue' && canDeriveRevenue)
  );

  if (effectiveMissing.length > 0) {
    const msg = `Required field(s) not mapped: ${effectiveMissing.map((f) => f.label).join(', ')}.`;
    return {
      records: [],
      importedRows: [],
      availableFields: [],
      mappedFieldKeys,
      dateRangeStart: null,
      dateRangeEnd: null,
      validationSummary: {
        totalRows: rawRows.length,
        validRows: 0,
        warningRows: 0,
        rejectedRows: rawRows.length,
        duplicateRows: 0,
        issues: [
          {
            rowNumber: 0,
            field: effectiveMissing.map((f) => f.key).join(', '),
            severity: 'error',
            category: 'missing',
            message: msg,
          },
        ],
        rejectedPreview: [],
      },
    };
  }

  // Seed duplicate detection set from existing dataset rows of the same type
  const seenKeys = new Set<string>();
  for (const existing of existingRows) {
    const fp = buildDuplicateFingerprint(existing, spec.duplicateKeyFields);
    if (fp) seenKeys.add(fp);
  }

  const allDates: string[] = [];

  rawRows.forEach((rawRow, index) => {
    const rowNumber = index + 2; // CSV header is row 1
    const transformed: ImportedRecordRow = {};
    const rowReasons: string[] = [];
    let rowFatalError = false;

    for (const field of spec.fields) {
      const csvCol = reverseMap.get(field.key);
      if (!csvCol) continue;

      const rawVal = rawRow[csvCol] ?? '';
      const trimmedVal = rawVal.trim();

      if (!trimmedVal) {
        if (field.required && !(field.key === 'revenue' && canDeriveRevenue)) {
          rowFatalError = true;
          const msg = `Missing required value for ${field.label}.`;
          rowReasons.push(msg);
          issues.push({
            rowNumber,
            field: csvCol,
            rawValue: rawVal,
            severity: 'error',
            category: 'missing',
            message: msg,
          });
        } else {
          transformed[field.key] = null;
        }
        continue;
      }

      if (field.type === 'date') {
        const iso = normalizeStrictDate(trimmedVal);
        if (!iso) {
          rowFatalError = true;
          const msg = `Invalid date "${trimmedVal}" in ${field.label}.`;
          rowReasons.push(msg);
          issues.push({
            rowNumber,
            field: csvCol,
            rawValue: rawVal,
            severity: 'error',
            category: 'date',
            message: msg,
          });
        } else {
          transformed[field.key] = iso;
          allDates.push(iso);
        }
      } else if (field.type === 'number' || field.type === 'integer') {
        const parsed = parseNumericCell(trimmedVal, field.type === 'integer');
        if (!parsed.valid || parsed.value === undefined) {
          rowFatalError = true;
          const msg = `Invalid ${field.type} "${trimmedVal}" in ${field.label}.`;
          rowReasons.push(msg);
          issues.push({
            rowNumber,
            field: csvCol,
            rawValue: rawVal,
            severity: 'error',
            category: 'type',
            message: msg,
          });
        } else if (field.allowNegative === false && parsed.value < 0) {
          rowFatalError = true;
          const msg = `Negative value (${parsed.value}) is not allowed in ${field.label}.`;
          rowReasons.push(msg);
          issues.push({
            rowNumber,
            field: csvCol,
            rawValue: rawVal,
            severity: 'error',
            category: 'range',
            message: msg,
          });
        } else {
          transformed[field.key] = parsed.value;
        }
      } else {
        transformed[field.key] = trimmedVal;
      }
    }

    // Derive revenue if quantity + unit_price exist for sales_transactions
    if (
      datasetType === 'sales_transactions' &&
      (transformed.revenue === undefined || transformed.revenue === null) &&
      typeof transformed.quantity === 'number' &&
      typeof transformed.unit_price === 'number'
    ) {
      const disc = typeof transformed.discount === 'number' ? transformed.discount : 0;
      transformed.revenue = Number((transformed.quantity * transformed.unit_price - disc).toFixed(2));
      if (!mappedFieldKeys.includes('revenue')) mappedFieldKeys.push('revenue');
    }

    // Validate period_end >= period_start when both exist
    if (
      typeof transformed.period_start === 'string' &&
      typeof transformed.period_end === 'string' &&
      transformed.period_end < transformed.period_start
    ) {
      rowFatalError = true;
      const msg = `period_end (${transformed.period_end}) is earlier than period_start (${transformed.period_start}).`;
      rowReasons.push(msg);
      issues.push({
        rowNumber,
        field: 'period_end',
        rawValue: String(transformed.period_end),
        severity: 'error',
        category: 'range',
        message: msg,
      });
    }

    // Warn on suspicious zero revenue in sales_transactions
    if (
      !rowFatalError &&
      datasetType === 'sales_transactions' &&
      transformed.revenue === 0 &&
      transformed.order_status !== 'cancelled' &&
      transformed.order_status !== 'returned'
    ) {
      warningRowsSet.add(rowNumber);
      issues.push({
        rowNumber,
        field: 'revenue',
        rawValue: '0',
        severity: 'warning',
        category: 'range',
        message: 'Revenue is 0 for an active transaction.',
      });
    }

    // Duplicate record check (both within uploaded CSV and against existing rows)
    if (!rowFatalError) {
      const fingerprint = buildDuplicateFingerprint(transformed, spec.duplicateKeyFields);
      const fallbackFingerprint =
        fingerprint ??
        JSON.stringify(transformed);

      if (seenKeys.has(fallbackFingerprint)) {
        rowFatalError = true;
        duplicateRows += 1;
        const msg = `Duplicate record detected on key (${spec.duplicateKeyFields.join(' + ')}).`;
        rowReasons.push(msg);
        issues.push({
          rowNumber,
          field: spec.duplicateKeyFields.join(', '),
          rawValue: fallbackFingerprint,
          severity: 'error',
          category: 'duplicate',
          message: msg,
        });
      } else {
        seenKeys.add(fallbackFingerprint);
      }
    }

    if (rowFatalError) {
      rejectedRows += 1;
      rejectedPreview.push({
        rowNumber,
        reason: rowReasons.join(' | '),
        rawRow,
      });
      return;
    }

    importedRows.push(transformed);

    if (datasetType === 'sales_transactions') {
      records.push({
        id: `user-rec-${Date.now()}-${index}`,
        record_date: String(transformed.record_date ?? ''),
        order_id: typeof transformed.order_id === 'string' ? transformed.order_id : undefined,
        customer_id: typeof transformed.customer_id === 'string' ? transformed.customer_id : undefined,
        product_name: typeof transformed.product_name === 'string' ? transformed.product_name : undefined,
        category: typeof transformed.category === 'string' ? transformed.category : undefined,
        quantity: typeof transformed.quantity === 'number' ? transformed.quantity : undefined,
        unit_price: typeof transformed.unit_price === 'number' ? transformed.unit_price : undefined,
        discount: typeof transformed.discount === 'number' ? transformed.discount : undefined,
        revenue: typeof transformed.revenue === 'number' ? transformed.revenue : undefined,
        cogs: typeof transformed.cogs === 'number' ? transformed.cogs : undefined,
        operating_expenses:
          typeof transformed.operating_expenses === 'number'
            ? transformed.operating_expenses
            : undefined,
        marketing_spend:
          typeof transformed.marketing_spend === 'number'
            ? transformed.marketing_spend
            : undefined,
        fixed_costs:
          typeof transformed.fixed_costs === 'number' ? transformed.fixed_costs : undefined,
        cash_inflow:
          typeof transformed.cash_inflow === 'number' ? transformed.cash_inflow : undefined,
        cash_outflow:
          typeof transformed.cash_outflow === 'number' ? transformed.cash_outflow : undefined,
        cash_balance:
          typeof transformed.cash_balance === 'number' ? transformed.cash_balance : undefined,
        receivables:
          typeof transformed.receivables === 'number' ? transformed.receivables : undefined,
        inventory_value:
          typeof transformed.inventory_value === 'number'
            ? transformed.inventory_value
            : undefined,
        order_status:
          typeof transformed.order_status === 'string' ? transformed.order_status : undefined,
        headcount: typeof transformed.headcount === 'number' ? transformed.headcount : undefined,
      });
    }
  });

  const sortedDates = [...allDates].sort();

  return {
    records,
    importedRows,
    availableFields:
      datasetType === 'sales_transactions' ? (mappedFieldKeys as CanonicalField[]) : [],
    mappedFieldKeys,
    dateRangeStart: sortedDates[0] ?? null,
    dateRangeEnd: sortedDates[sortedDates.length - 1] ?? null,
    validationSummary: {
      totalRows: rawRows.length,
      validRows: importedRows.length,
      warningRows: warningRowsSet.size,
      rejectedRows,
      duplicateRows,
      issues,
      rejectedPreview,
    },
  };
}

export function buildErrorReportCsv(summary: ValidationSummary): string {
  const rows = summary.issues.map((issue) => ({
    CSV_Row_Number: issue.rowNumber,
    Severity: issue.severity.toUpperCase(),
    Category: issue.category,
    Field: issue.field,
    Raw_Value: issue.rawValue ?? '',
    Error_Message: issue.message,
  }));
  return Papa.unparse(rows);
}

export function downloadErrorReportCsv(
  summary: ValidationSummary,
  sourceFilename: string
): string {
  const csv = buildErrorReportCsv(summary);
  const base = sourceFilename.replace(/\.csv$/i, '').replace(/[^a-z0-9_-]+/gi, '-');
  const filename = `${base}-error-report-${new Date().toISOString().slice(0, 10)}.csv`;
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
  return filename;
}
