import { z } from 'zod';
import type { WorkspacePreferences } from '@/types/bi';

export const DEFAULT_WORKSPACE_PREFERENCES: WorkspacePreferences = {
  language: 'en',
  theme: 'dark',
  dateFormat: 'YYYY-MM-DD',
  metrics: {
    decimalPlaces: 1,
    compactNumbers: false,
    showFormulasByDefault: true,
    showUnavailableReasons: true,
  },
  notifications: {
    performanceAlerts: true,
    uploadValidation: true,
    reportExports: true,
    aiSetupReminders: true,
  },
};

export const MAX_CSV_FILE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_CSV_ROW_COUNT = 50000;

const ALLOWED_CSV_MIME_TYPES = new Set([
  '',
  'text/csv',
  'application/csv',
  'text/plain',
  'application/vnd.ms-excel',
]);

/**
 * Removes ASCII control characters and collapses extraneous whitespace.
 */
export function sanitizePlainText(value: string, maxLength = 160): string {
  // Remove non-printable ASCII control chars except standard spaces
  let cleaned = '';
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if ((code >= 0 && code <= 31) || code === 127) {
      cleaned += ' ';
    } else {
      cleaned += value[i];
    }
  }
  return cleaned.replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

/**
 * Protects exported CSV/Excel cells against spreadsheet formula injection
 * when a string cell begins with `=`, `+`, `-`, `@`, `\t`, or `\r`.
 * Numeric strings (e.g. `"-2824"` or `"+10.5%"`) are left untouched.
 */
export function sanitizeCsvCell(value: string): string {
  if (!value) return value;
  const firstChar = value.charAt(0);
  if (firstChar === '=' || firstChar === '@' || firstChar === '\t' || firstChar === '\r') {
    return `'${value}`;
  }
  if ((firstChar === '+' || firstChar === '-') && !/^[+-]\d/.test(value)) {
    return `'${value}`;
  }
  return value;
}

export interface FileSecurityCheckResult {
  valid: boolean;
  error?: string;
  sanitizedFilename: string;
}

/**
 * Validates uploaded CSV file extension, MIME type, size bounds, and filename safety.
 */
export function validateUploadFileSecurity(file: {
  name: string;
  size: number;
  type?: string;
}): FileSecurityCheckResult {
  const sanitizedFilename = sanitizePlainText(file.name.replace(/[/\\]/g, '_'), 120) || 'upload.csv';

  if (!file.name.toLowerCase().endsWith('.csv')) {
    return {
      valid: false,
      error: 'Only .csv files are permitted for business dataset uploads.',
      sanitizedFilename,
    };
  }

  const normalizedMime = (file.type ?? '').toLowerCase().trim();
  if (!ALLOWED_CSV_MIME_TYPES.has(normalizedMime)) {
    return {
      valid: false,
      error: `Unsupported file MIME type "${normalizedMime}". Upload a standard CSV file.`,
      sanitizedFilename,
    };
  }

  if (file.size <= 0) {
    return {
      valid: false,
      error: 'The selected CSV file is empty (0 bytes).',
      sanitizedFilename,
    };
  }

  if (file.size > MAX_CSV_FILE_BYTES) {
    return {
      valid: false,
      error: `CSV file exceeds the 10 MB upload safety limit (${(file.size / (1024 * 1024)).toFixed(1)} MB provided).`,
      sanitizedFilename,
    };
  }

  return { valid: true, sanitizedFilename };
}

export const userProfileSettingsSchema = z.object({
  fullName: z
    .string()
    .transform((v) => sanitizePlainText(v, 80))
    .refine((v) => v.length >= 2, 'Full name must be at least 2 characters.'),
});

export const businessSettingsSchema = z.object({
  businessName: z
    .string()
    .transform((v) => sanitizePlainText(v, 100))
    .refine((v) => v.length >= 2, 'Business name must be at least 2 characters.'),
  industry: z
    .string()
    .transform((v) => sanitizePlainText(v, 80))
    .refine((v) => v.length >= 2, 'Industry label must be at least 2 characters.'),
  currency: z.enum(['USD', 'INR', 'EUR', 'GBP']),
  fiscalYearStart: z.number().int().min(1).max(12),
  dateFormat: z.enum(['YYYY-MM-DD', 'DD/MM/YYYY', 'MM/DD/YYYY', 'MMM DD, YYYY']),
});
