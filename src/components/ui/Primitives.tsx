import React, { useEffect } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  X,
  XCircle,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { useAppStore } from '../../store/useAppStore';

/* ---------- Button ---------- */
interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'icon';
}

export function Button({
  variant = 'secondary',
  size = 'md',
  className,
  type = 'button',
  ...props
}: ButtonProps) {
  const variants = {
    primary: 'bg-sage text-white hover:bg-sage-hover border border-transparent shadow-sm',
    secondary: 'bg-surface-alt text-ink hover:bg-line/70 border border-line',
    outline: 'bg-transparent text-ink hover:bg-surface-alt border border-line-strong',
    ghost: 'bg-transparent text-ink-secondary hover:bg-surface-alt hover:text-ink border border-transparent',
    danger: 'bg-red-700 text-white hover:bg-red-800 border border-transparent',
  };
  const sizes = {
    sm: 'h-8 px-2.5 text-xs gap-1.5',
    md: 'h-9 px-3.5 text-sm gap-2',
    icon: 'h-8 w-8 p-0 justify-center',
  };
  return (
    <button
      type={type}
      className={cn(
        'inline-flex items-center justify-center rounded font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sage disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap',
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    />
  );
}

/* ---------- Card / Panel ---------- */
export function Card({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'rounded-md border border-line bg-surface text-ink',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

/* ---------- Status Badge ---------- */
const STATUS_STYLES: Record<string, string> = {
  // Positive / Approved
  Approved: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
  Paid: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
  Completed: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
  Resolved: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',

  // Sage / Active / In Progress
  Active: 'bg-sage-soft text-sage-text border-sage-border',
  'In Progress': 'bg-sage-soft text-sage-text border-sage-border',
  'In Follow-up': 'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800',
  Scheduled: 'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800',
  Posted: 'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800',
  'Issued for Approval': 'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800',
  'Ready for Review': 'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800',

  // Amber / Pending / Warning
  Pending: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
  'On Hold': 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
  'Partially Paid': 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
  'Internal Review': 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
  Medium: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
  Open: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',

  // Red / Critical / Revision Required
  Critical: 'bg-red-50 text-red-800 border-red-200 dark:bg-red-950/50 dark:text-red-300 dark:border-red-800',
  High: 'bg-orange-50 text-orange-800 border-orange-200 dark:bg-orange-950/50 dark:text-orange-300 dark:border-orange-800',
  Rejected: 'bg-red-50 text-red-800 border-red-200 dark:bg-red-950/50 dark:text-red-300 dark:border-red-800',
  'Revision Required': 'bg-red-50 text-red-800 border-red-200 dark:bg-red-950/50 dark:text-red-300 dark:border-red-800',
  'Revise & Resubmit': 'bg-red-50 text-red-800 border-red-200 dark:bg-red-950/50 dark:text-red-300 dark:border-red-800',
  'Changes Requested': 'bg-red-50 text-red-800 border-red-200 dark:bg-red-950/50 dark:text-red-300 dark:border-red-800',
  Void: 'bg-stone-100 text-stone-600 border-stone-300 dark:bg-stone-900 dark:text-stone-400 dark:border-stone-700',
  Reversed: 'bg-stone-100 text-stone-600 border-stone-300 dark:bg-stone-900 dark:text-stone-400 dark:border-stone-700',

  // Neutral / Draft / Superseded
  Draft: 'bg-surface-alt text-ink-secondary border-line-strong',
  'Not Started': 'bg-surface-alt text-ink-secondary border-line-strong',
  Superseded: 'bg-surface-alt text-ink-muted border-line line-through',
  Archived: 'bg-surface-alt text-ink-muted border-line',
  Low: 'bg-surface-alt text-ink-secondary border-line',
};

export function StatusBadge({
  status,
  className,
}: {
  status: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-sm border px-2 py-0.5 text-[11px] font-medium leading-4 whitespace-nowrap',
        STATUS_STYLES[status] ?? 'bg-surface-alt text-ink-secondary border-line',
        className
      )}
    >
      {status}
    </span>
  );
}

/* ---------- Avatar ---------- */
export function Avatar({
  initials,
  color = '#4f6b5b',
  size = 'sm',
  title,
}: {
  initials: string;
  color?: string;
  size?: 'xs' | 'sm' | 'md';
  title?: string;
}) {
  const sizes = {
    xs: 'h-6 w-6 text-[10px]',
    sm: 'h-7 w-7 text-[11px]',
    md: 'h-9 w-9 text-xs',
  };
  return (
    <span
      title={title}
      style={{ backgroundColor: color }}
      className={cn(
        sizes[size],
        'inline-flex shrink-0 items-center justify-center rounded-full font-medium text-white ring-1 ring-surface'
      )}
    >
      {initials}
    </span>
  );
}

/* ---------- Form Fields ---------- */
interface FieldLabelProps {
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}

export function FormField({ label, required, error, hint, children }: FieldLabelProps) {
  return (
    <div className="space-y-1">
      <label className="block text-xs font-medium text-ink-secondary">
        {label}
        {required && <span className="ml-0.5 text-red-600">*</span>}
      </label>
      {children}
      {error ? (
        <p className="text-[11px] text-red-600 dark:text-red-400">{error}</p>
      ) : hint ? (
        <p className="text-[11px] text-ink-muted">{hint}</p>
      ) : null}
    </div>
  );
}

export function Input({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        'h-9 w-full rounded border border-line-strong bg-surface px-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-sage focus:outline-none focus:ring-1 focus:ring-sage disabled:bg-surface-alt disabled:opacity-70',
        className
      )}
      {...props}
    />
  );
}

export function Select({ className, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        'h-9 w-full rounded border border-line-strong bg-surface px-2.5 text-sm text-ink focus:border-sage focus:outline-none focus:ring-1 focus:ring-sage disabled:bg-surface-alt disabled:opacity-70',
        className
      )}
      {...props}
    />
  );
}

export function Textarea({ className, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        'w-full rounded border border-line-strong bg-surface px-2.5 py-2 text-sm text-ink placeholder:text-ink-muted focus:border-sage focus:outline-none focus:ring-1 focus:ring-sage disabled:bg-surface-alt disabled:opacity-70',
        className
      )}
      {...props}
    />
  );
}

/* ---------- Modal ---------- */
export function Modal({
  open,
  onClose,
  title,
  subtitle,
  maxWidth = 'max-w-2xl',
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidth?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className={cn(
          'flex max-h-[90vh] w-full flex-col overflow-hidden rounded-md border border-line bg-surface shadow-modal',
          maxWidth
        )}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b border-line bg-surface-elevated px-5 py-3.5">
          <div>
            <h2 className="text-base font-semibold text-ink">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-ink-muted">{subtitle}</p>}
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close modal">
            <X className="h-4 w-4" />
          </Button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && (
          <div className="flex items-center justify-end gap-2 border-t border-line bg-surface-elevated px-5 py-3">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------- Confirm Dialog ---------- */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  danger = false,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      maxWidth="max-w-md"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant={danger ? 'danger' : 'primary'}
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="flex gap-3 text-sm text-ink-secondary">
        {danger && <AlertTriangle className="h-5 w-5 shrink-0 text-red-600" />}
        <p className="leading-relaxed">{description}</p>
      </div>
    </Modal>
  );
}

/* ---------- Empty State ---------- */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-md border border-dashed border-line-strong bg-surface-elevated/60 px-6 py-12 text-center">
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full border border-line bg-surface text-ink-muted">
        <Icon className="h-5 w-5" />
      </div>
      <h3 className="text-sm font-semibold text-ink">{title}</h3>
      <p className="mt-1 max-w-sm text-xs text-ink-muted">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/* ---------- Page Header ---------- */
export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-col gap-3 border-b border-line pb-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-ink">{title}</h1>
        {subtitle && <p className="mt-0.5 text-xs text-ink-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/* ---------- KPI Stat Card ---------- */
export function StatCard({
  label,
  value,
  sublabel,
  icon: Icon,
  accent,
  onClick,
}: {
  label: string;
  value: string | number;
  sublabel?: string;
  icon: React.ComponentType<{ className?: string }>;
  accent?: 'sage' | 'amber' | 'red' | 'neutral';
  onClick?: () => void;
}) {
  const accentColor =
    accent === 'sage'
      ? 'text-sage-text bg-sage-soft border-sage-border'
      : accent === 'amber'
      ? 'text-amber-700 bg-amber-50 border-amber-200 dark:text-amber-300 dark:bg-amber-950/50 dark:border-amber-800'
      : accent === 'red'
      ? 'text-red-700 bg-red-50 border-red-200 dark:text-red-300 dark:bg-red-950/50 dark:border-red-800'
      : 'text-ink-secondary bg-surface-alt border-line';

  const Comp = onClick ? 'button' : 'div';
  return (
    <Comp
      onClick={onClick}
      className={cn(
        'flex w-full items-start justify-between rounded-md border border-line bg-surface p-4 text-left transition-colors',
        onClick && 'hover:border-sage-border hover:bg-surface-elevated cursor-pointer'
      )}
    >
      <div className="min-w-0">
        <p className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">{label}</p>
        <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-ink">{value}</p>
        {sublabel && <p className="mt-1 text-xs text-ink-muted truncate">{sublabel}</p>}
      </div>
      <div className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded border', accentColor)}>
        <Icon className="h-4 w-4" />
      </div>
    </Comp>
  );
}

/* ---------- Toast Container ---------- */
export function ToastContainer() {
  const toasts = useAppStore((s) => s.toasts);
  const dismissToast = useAppStore((s) => s.dismissToast);

  if (toasts.length === 0) return null;

  return (
    <div className="no-print fixed bottom-4 right-4 z-[60] flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2">
      {toasts.map((t) => {
        const Icon =
          t.variant === 'success'
            ? CheckCircle2
            : t.variant === 'error'
            ? XCircle
            : t.variant === 'warning'
            ? AlertTriangle
            : Info;
        const iconColor =
          t.variant === 'success'
            ? 'text-emerald-600'
            : t.variant === 'error'
            ? 'text-red-600'
            : t.variant === 'warning'
            ? 'text-amber-600'
            : 'text-sky-600';

        return (
          <div
            key={t.id}
            role="status"
            className="flex items-start gap-2.5 rounded-md border border-line bg-surface p-3 shadow-modal"
          >
            <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', iconColor)} />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-ink">{t.title}</p>
              {t.description && <p className="mt-0.5 text-[11px] text-ink-muted">{t.description}</p>}
            </div>
            <button
              onClick={() => dismissToast(t.id)}
              className="text-ink-muted hover:text-ink"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
