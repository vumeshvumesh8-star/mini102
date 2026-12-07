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

export interface CurrencyConversionConfig {
  enabled: boolean;
  sourceCurrency: CurrencyCode;
  usdToInrRate: number;
}

const DEFAULT_RATES_TO_USD: Record<CurrencyCode, number> = {
  USD: 1,
  INR: 1 / 86,
  EUR: 1 / 0.92,
  GBP: 1 / 0.79,
};

let activeCurrencyConversion: CurrencyConversionConfig = {
  enabled: false,
  sourceCurrency: 'INR',
  usdToInrRate: 86,
};

export function setActiveCurrencyConversion(config: CurrencyConversionConfig) {
  activeCurrencyConversion = {
    enabled: config.enabled,
    sourceCurrency: config.sourceCurrency,
    usdToInrRate:
      Number.isFinite(config.usdToInrRate) && config.usdToInrRate > 0 ? config.usdToInrRate : 86,
  };
}

export function getActiveCurrencyConversion(): CurrencyConversionConfig {
  return activeCurrencyConversion;
}

export function convertCurrencyAmount(
  value: number,
  targetCurrency: CurrencyCode,
  conversion: CurrencyConversionConfig = activeCurrencyConversion
): number {
  if (!Number.isFinite(value) || !conversion.enabled) return value;
  const from = conversion.sourceCurrency;
  if (from === targetCurrency) return value;

  const rateInrPerUsd =
    Number.isFinite(conversion.usdToInrRate) && conversion.usdToInrRate > 0
      ? conversion.usdToInrRate
      : 86;

  if (from === 'USD' && targetCurrency === 'INR') {
    return value * rateInrPerUsd;
  }
  if (from === 'INR' && targetCurrency === 'USD') {
    return value / rateInrPerUsd;
  }

  const fromToUsd = from === 'INR' ? 1 / rateInrPerUsd : DEFAULT_RATES_TO_USD[from];
  const targetToUsd =
    targetCurrency === 'INR' ? 1 / rateInrPerUsd : DEFAULT_RATES_TO_USD[targetCurrency];

  const amountInUsd = value * fromToUsd;
  return amountInUsd / targetToUsd;
}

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
  const displayValue = convertCurrencyAmount(value, currency);
  const maxFrac = decimals ?? (compact ? 1 : currency === 'USD' && Math.abs(displayValue) < 100 && !Number.isInteger(displayValue) ? 2 : 0);
  return new Intl.NumberFormat(CURRENCY_LOCALE_MAP[currency], {
    style: 'currency',
    currency,
    notation: compact ? 'compact' : 'standard',
    maximumFractionDigits: maxFrac,
    minimumFractionDigits: compact ? 0 : decimals ?? 0,
  }).format(displayValue);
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
