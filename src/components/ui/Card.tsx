import type { HTMLAttributes, ReactNode } from 'react';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

const PADDING_MAP: Record<NonNullable<CardProps['padding']>, string> = {
  none: '',
  sm: 'p-4',
  md: 'p-5 sm:p-6',
  lg: 'p-6 sm:p-8',
};

export function Card({
  children,
  padding = 'md',
  className = '',
  ...rest
}: CardProps) {
  return (
    <div
      className={[
        'rounded-xl border border-slate-200 bg-white shadow-[var(--bi-shadow-sm)]',
        PADDING_MAP[padding],
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  children,
  className = '',
  ...rest
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={['mb-4 flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between', className]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      {children}
    </div>
  );
}

export function CardTitle({
  children,
  className = '',
  ...rest
}: HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h2
      className={['text-base font-semibold tracking-tight text-slate-900', className]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      {children}
    </h2>
  );
}

export function CardDescription({
  children,
  className = '',
  ...rest
}: HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p
      className={['text-sm text-slate-500', className].filter(Boolean).join(' ')}
      {...rest}
    >
      {children}
    </p>
  );
}

export function CardContent({
  children,
  className = '',
  ...rest
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={className} {...rest}>
      {children}
    </div>
  );
}

export function CardFooter({
  children,
  className = '',
  ...rest
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={['mt-5 flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-4', className]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      {children}
    </div>
  );
}
