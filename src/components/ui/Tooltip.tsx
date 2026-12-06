import { useId, useState, type ReactNode } from 'react';
import { HelpCircle } from 'lucide-react';

export interface TooltipProps {
  content: string;
  label?: string;
  children?: ReactNode;
  className?: string;
}

/**
 * Accessible tooltip supporting keyboard focus, Escape dismissal, and mouse hover.
 */
export function Tooltip({ content, label = 'More information', children, className = '' }: TooltipProps) {
  const [open, setOpen] = useState(false);
  const tooltipId = useId();

  return (
    <span
      className={['relative inline-flex items-center', className].filter(Boolean).join(' ')}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onKeyDown={(e) => {
        if (e.key === 'Escape') setOpen(false);
      }}
    >
      {children ? (
        <span
          tabIndex={0}
          aria-describedby={open ? tooltipId : undefined}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          className="inline-flex items-center rounded focus-visible:outline-2"
        >
          {children}
        </span>
      ) : (
        <button
          type="button"
          aria-label={label}
          aria-describedby={open ? tooltipId : undefined}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onClick={() => setOpen((prev) => !prev)}
          className="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
        >
          <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}

      {open && (
        <span
          id={tooltipId}
          role="tooltip"
          className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-2 w-60 -translate-x-1/2 rounded-lg bg-slate-900 px-3 py-2 text-xs font-normal leading-relaxed text-white shadow-lg"
        >
          {content}
        </span>
      )}
    </span>
  );
}
