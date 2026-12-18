import type { ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ExternalLink } from 'lucide-react';
import { useWorkspace } from '@/context/useWorkspace';
import { getTranslations } from '@/i18n/translations';
import { openFeaturePopoutWindow } from '@/lib/popout';

export interface PageHeaderProps {
  title: string;
  description: string;
  badge?: ReactNode;
  actions?: ReactNode;
  hidePopOut?: boolean;
  onPopOut?: () => void;
  compact?: boolean;
}

/**
 * Standardized page header with title, concise subtitle, optional stage badge,
 * feature pop-out action, and page-specific controls.
 */
export function PageHeader({
  title,
  description,
  badge,
  actions,
  hidePopOut = false,
  onPopOut,
  compact = false,
}: PageHeaderProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { workspacePreferences } = useWorkspace();
  const t = getTranslations(workspacePreferences.language);
  const isPopoutWindow = new URLSearchParams(location.search).get('popout') === '1';

  function handlePopOut() {
    if (onPopOut) {
      onPopOut();
      return;
    }
    const targetPath = `${location.pathname}${location.search}`;
    const opened = openFeaturePopoutWindow(targetPath, `clarionbi_${location.pathname}`);
    if (!opened) {
      const params = new URLSearchParams(location.search);
      params.set('popout', '1');
      navigate(`${location.pathname}?${params.toString()}`);
    }
  }

  return (
    <div
      className={
        compact
          ? 'mb-2.5 flex flex-col gap-2 border-b border-slate-200 pb-2.5 sm:flex-row sm:items-center sm:justify-between'
          : 'mb-6 flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center sm:justify-between'
      }
    >
      <div>
        <div className="flex flex-wrap items-center gap-2.5">
          <h1
            className={
              compact
                ? 'text-lg font-bold tracking-tight text-slate-900 sm:text-xl'
                : 'text-xl font-bold tracking-tight text-slate-900 sm:text-2xl'
            }
          >
            {title}
          </h1>
          {badge}
        </div>
        {description && (
          <p className={compact ? 'mt-0.5 text-xs text-slate-600' : 'mt-1 text-sm text-slate-600'}>
            {description}
          </p>
        )}
      </div>
      {(actions || (!hidePopOut && !isPopoutWindow)) && (
        <div className="flex flex-wrap items-center gap-2">
          {actions}
          {!hidePopOut && !isPopoutWindow && (
            <button
              type="button"
              onClick={handlePopOut}
              aria-label={`Pop out ${title}`}
              title={t.common.popOut}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-xs transition-colors hover:border-[var(--bi-brand-primary)] hover:bg-slate-50 hover:text-slate-900"
            >
              <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{t.common.popOut}</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
