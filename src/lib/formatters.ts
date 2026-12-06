import type {
  CurrencyCode,
  DateFormatOption,
  MetricDisplayPreferences,
  MetricUnit,
} from '@/types/bi';

const CURRENCY_LOCALE_MAP: Record<CurrencyCode, string> = {
  USD: 'en-US',
  INR: 'en-IN',
  EUR: 'de-DE',
  GBP: 'en-GB',
};

const MONTH_NAMES_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export function formatCurrency(
  value: number,
  currency: CurrencyCode = 'USD',
  compact = false,
  decimals?: number
): string {
  const maxFrac = decimals ?? (compact ? 1 : 0);
  return new Intl.NumberFormat(CURRENCY_LOCALE_MAP[currency], {
    style: 'currency',
    currency,
    notation: compact ? 'compact' : 'standard',
    maximumFractionDigits: maxFrac,
    minimumFractionDigits: compact ? 0 : decimals ?? 0,
  }).format(value);
}

export function formatNumber(value: number, decimals = 0): string {
  return new Intl.NumberFormat('en-US', {
    maximumFractionDigits: decimals,
    minimumFractionDigits: decimals,
  }).format(value);
}

export function formatMetricValue(
  value: number | null,
  unit: MetricUnit,
  currency: CurrencyCode = 'USD',
  prefs?: Partial<MetricDisplayPreferences>
): string {
  if (value === null || !Number.isFinite(value)) {
    return 'N/A';
  }

  const dec = prefs?.decimalPlaces;
  const compact = prefs?.compactNumbers ?? false;

  switch (unit) {
    case 'currency':
      return formatCurrency(value, currency, compact, dec);
    case 'percent':
      return `${value.toFixed(dec ?? 1)}%`;
    case 'ratio':
      return `${value.toFixed(dec ?? 2)}x`;
    case 'days':
      return `${value.toFixed(dec ?? 1)} days`;
    case 'units':
      return `${formatNumber(value, dec ?? (Number.isInteger(value) ? 0 : 1))} units`;
    case 'number':
    default:
      return formatNumber(value, dec ?? (Number.isInteger(value) ? 0 : 1));
  }
}

export function formatDeltaPercent(deltaPct: number | null): string {
  if (deltaPct === null || !Number.isFinite(deltaPct)) return 'N/A';
  const sign = deltaPct > 0 ? '+' : '';
  return `${sign}${deltaPct.toFixed(1)}%`;
}

export function formatMonthLabel(ym: string): string {
  const [yearStr, monthStr] = ym.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  if (!year || !month) return ym;
  const date = new Date(Date.UTC(year, month - 1, 1));
  return date.toLocaleDateString('en-US', {
    month: 'short',
    year: '2-digit',
    timeZone: 'UTC',
  });
}

/**
 * Formats an ISO YYYY-MM-DD (or timestamp) string according to the selected workspace date format.
 */
export function formatDisplayDate(
  dateInput: string | null | undefined,
  format: DateFormatOption = 'YYYY-MM-DD'
): string {
  if (!dateInput) return 'N/A';
  const datePart = dateInput.slice(0, 10);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(datePart);
  if (!match) return dateInput;

  const [, yyyy, mm, dd] = match;
  const monthIdx = Number(mm) - 1;
  switch (format) {
    case 'DD/MM/YYYY':
      return `${dd}/${mm}/${yyyy}`;
    case 'MM/DD/YYYY':
      return `${mm}/${dd}/${yyyy}`;
    case 'MMM DD, YYYY':
      return `${MONTH_NAMES_SHORT[monthIdx] ?? mm} ${Number(dd)}, ${yyyy}`;
    case 'YYYY-MM-DD':
    default:
      return `${yyyy}-${mm}-${dd}`;
  }
}

export function formatFiscalYearWindow(fiscalYearStart = 1): string {
  const clamped = Math.min(12, Math.max(1, Math.round(fiscalYearStart)));
  const startMonth = MONTH_NAMES_SHORT[clamped - 1] ?? 'Jan';
  const endMonth = MONTH_NAMES_SHORT[(clamped + 10) % 12] ?? 'Dec';
  return `${startMonth} – ${endMonth}`;
}
