import type { ReactNode } from 'react';

export interface FrameTabItem<T extends string = string> {
  id: T;
  label: string;
  badge?: string | number;
}

export interface FrameTabsProps<T extends string = string> {
  tabs: ReadonlyArray<FrameTabItem<T>>;
  activeTab: T;
  onChange: (nextTab: T) => void;
  ariaLabel?: string;
  rightSlot?: ReactNode;
}

/**
 * Reusable in-frame category tab bar for organizing workspace pages without vertical scrolling.
 */
export function FrameTabs<T extends string>({
  tabs,
  activeTab,
  onChange,
  ariaLabel = 'Page sections',
  rightSlot,
}: FrameTabsProps<T>) {
  return (
    <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 shadow-[var(--bi-shadow-sm)]">
      <div role="tablist" aria-label={ariaLabel} className="flex flex-wrap items-center gap-1.5">
        {tabs.map((tab) => {
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => onChange(tab.id)}
              className={[
                'inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all',
                isSelected
                  ? 'bi-brand-gradient text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
              ].join(' ')}
            >
              <span>{tab.label}</span>
              {tab.badge !== undefined && (
                <span
                  className={[
                    'rounded-full px-1.5 py-0.5 text-[10px] font-bold',
                    isSelected ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700',
                  ].join(' ')}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
      {rightSlot && <div className="flex flex-wrap items-center gap-2">{rightSlot}</div>}
    </div>
  );
}
