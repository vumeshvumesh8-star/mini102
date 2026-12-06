import type { FinancialInputs, MetricDefinition, MetricResult } from '@/types/bi';
import { METRIC_CATALOG_BY_ID } from '../metricCatalog';

export function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export function missingFromInputs(
  inputs: FinancialInputs,
  keys: Array<keyof FinancialInputs>
): string[] {
  return keys.filter((k) => !isFiniteNumber(inputs[k])).map(String);
}

export function buildUnavailableResult(
  metricId: string,
  inputs: FinancialInputs,
  missingFields: string[],
  reason: string,
  assumptionsUsed?: string
): MetricResult {
  const def: MetricDefinition = METRIC_CATALOG_BY_ID[metricId];
  return {
    ...def,
    status: 'unavailable',
    value: null,
    previousValue: null,
    deltaPct: null,
    calculationPeriod: inputs.calculationPeriod,
    missingFields,
    unavailableReason: reason,
    inputsSummary: reason,
    assumptionsUsed,
    recordCountUsed: 0,
  };
}

export function buildComputedResult(
  metricId: string,
  inputs: FinancialInputs,
  value: number,
  inputsSummary: string,
  assumptionsUsed?: string
): MetricResult {
  const def: MetricDefinition = METRIC_CATALOG_BY_ID[metricId];
  return {
    ...def,
    status: 'computed',
    value,
    previousValue: null,
    deltaPct: null,
    calculationPeriod: inputs.calculationPeriod,
    missingFields: [],
    inputsSummary,
    assumptionsUsed,
    recordCountUsed: 1,
  };
}

export function safeAverageBalance(
  opening: number | null,
  closing: number | null
): number | null {
  if (!isFiniteNumber(opening) || !isFiniteNumber(closing)) return null;
  return (opening + closing) / 2;
}
