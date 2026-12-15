import type { ReactNode } from 'react';
import { ExternalLink, Maximize2 } from 'lucide-react';
import { openFeaturePopoutWindow } from '@/lib/popout';
import { Button } from './Button';
import { Modal } from './Modal';

export interface PopOutButtonProps {
  onClick: () => void;
  label?: string;
  ariaLabel?: string;
  iconOnly?: boolean;
  variant?: 'modal' | 'window';
  className?: string;
}

/**
 * Reusable pop-out trigger button for feature cards, charts, tables, and pages.
 */
export function PopOutButton({
  onClick,
  label = 'Pop Out',
  ariaLabel,
  iconOnly = false,
  variant = 'modal',
  className = '',
}: PopOutButtonProps) {
  const Icon = variant === 'window' ? ExternalLink : Maximize2;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel ?? label}
      title={label}
      className={[
        'inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 text-xs font-medium text-slate-600 transition-colors hover:border-[var(--bi-brand-primary)] hover:bg-slate-100 hover:text-slate-900',
        iconOnly ? 'p-1.5' : 'px-2.5 py-1.5',
        className,
      ].join(' ')}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {!iconOnly && <span>{label}</span>}
    </button>
  );
}

export interface FeaturePopOutModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  popoutPath?: string;
  children: ReactNode;
}

/**
 * Enlarged pop-out workspace dialog for any feature section with optional new-window launch.
 */
export function FeaturePopOutModal({
  isOpen,
  onClose,
  title,
  description,
  popoutPath,
  children,
}: FeaturePopOutModalProps) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      description={description}
      size="xl"
      footer={
        <>
          {popoutPath && (
            <Button
              variant="outline"
              size="sm"
              leftIcon={<ExternalLink className="h-3.5 w-3.5" />}
              onClick={() => openFeaturePopoutWindow(popoutPath, `clarionbi_${popoutPath}`)}
            >
              Open in New Window
            </Button>
          )}
          <Button variant="primary" size="sm" onClick={onClose}>
            Close
          </Button>
        </>
      }
    >
      {children}
    </Modal>
  );
}
