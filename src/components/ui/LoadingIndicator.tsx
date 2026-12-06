import { Loader2 } from 'lucide-react';

export interface SpinnerProps {
  size?: 'sm' | 'md' | 'lg';
  label?: string;
}

const SPINNER_SIZES: Record<NonNullable<SpinnerProps['size']>, string> = {
  sm: 'h-4 w-4',
  md: 'h-6 w-6',
  lg: 'h-8 w-8',
};

export function Spinner({ size = 'md', label = 'Loading' }: SpinnerProps) {
  return (
    <span className="inline-flex items-center gap-2 text-slate-600" role="status" aria-live="polite">
      <Loader2
        className={['animate-spin text-[var(--bi-brand-primary)]', SPINNER_SIZES[size]].join(' ')}
        aria-hidden="true"
      />
      <span className="sr-only">{label}</span>
    </span>
  );
}

export interface LoadingIndicatorProps {
  title?: string;
  description?: string;
  fullPage?: boolean;
}

/**
 * Standardized loading indicator for async views and route transitions.
 */
export function LoadingIndicator({
  title = 'Loading workspace...',
  description,
  fullPage = false,
}: LoadingIndicatorProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={[
        'flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white p-8 text-center',
        fullPage ? 'min-h-[60vh]' : 'min-h-[180px]',
      ].join(' ')}
    >
      <Loader2 className="h-7 w-7 animate-spin text-[var(--bi-brand-primary)]" aria-hidden="true" />
      <p className="mt-3 text-sm font-semibold text-slate-900">{title}</p>
      {description && <p className="mt-1 max-w-md text-xs text-slate-500">{description}</p>}
    </div>
  );
}
