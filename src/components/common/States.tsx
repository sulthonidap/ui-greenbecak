import React from 'react';
import { AlertTriangle, CheckCircle2, Info, RotateCw, X, XCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

/* ------------------------------------------------------------------ */
/* Empty state                                                         */
/* ------------------------------------------------------------------ */

interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
  compact?: boolean;
}

export const EmptyState: React.FC<EmptyStateProps> = ({ icon, title, description, action, className, compact }) => (
  <div className={cn('flex flex-col items-center justify-center px-6 text-center', compact ? 'py-8' : 'py-14', className)}>
    {icon && (
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-secondary text-primary [&_svg]:h-6 [&_svg]:w-6">
        {icon}
      </div>
    )}
    <p className="text-base font-semibold text-foreground">{title}</p>
    {description && <div className="mt-1 max-w-sm text-sm text-muted-foreground">{description}</div>}
    {action && <div className="mt-5">{action}</div>}
  </div>
);

/* ------------------------------------------------------------------ */
/* Error state (dengan tombol coba lagi)                               */
/* ------------------------------------------------------------------ */

interface ErrorStateProps {
  title?: string;
  message?: React.ReactNode;
  onRetry?: () => void;
  retrying?: boolean;
  className?: string;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  title = 'Data gagal dimuat',
  message = 'Periksa koneksi internet Anda lalu coba lagi.',
  onRetry,
  retrying,
  className,
}) => (
  <div className={cn('flex flex-col items-center justify-center rounded-xl border border-dashed border-red-200 bg-red-50/50 px-6 py-12 text-center', className)}>
    <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-red-100 text-red-600">
      <AlertTriangle className="h-6 w-6" />
    </div>
    <p className="font-semibold text-foreground">{title}</p>
    <div className="mt-1 max-w-sm text-sm text-muted-foreground">{message}</div>
    {onRetry && (
      <Button variant="outline" className="mt-5" onClick={onRetry} loading={retrying}>
        {!retrying && <RotateCw />}
        Coba lagi
      </Button>
    )}
  </div>
);

/* ------------------------------------------------------------------ */
/* Alert inline (sukses / error / info / peringatan)                   */
/* ------------------------------------------------------------------ */

type AlertTone = 'success' | 'error' | 'info' | 'warning';

const alertStyles: Record<AlertTone, { box: string; icon: React.ReactNode }> = {
  success: { box: 'border-green-200 bg-green-50 text-green-900', icon: <CheckCircle2 className="h-5 w-5 text-green-600" /> },
  error: { box: 'border-red-200 bg-red-50 text-red-900', icon: <XCircle className="h-5 w-5 text-red-600" /> },
  info: { box: 'border-sky-200 bg-sky-50 text-sky-900', icon: <Info className="h-5 w-5 text-sky-600" /> },
  warning: { box: 'border-amber-200 bg-amber-50 text-amber-900', icon: <AlertTriangle className="h-5 w-5 text-amber-600" /> },
};

interface InlineAlertProps {
  tone: AlertTone;
  children: React.ReactNode;
  onClose?: () => void;
  className?: string;
  icon?: React.ReactNode;
}

export const InlineAlert: React.FC<InlineAlertProps> = ({ tone, children, onClose, className, icon }) => (
  <div role={tone === 'error' ? 'alert' : 'status'} className={cn('flex items-start gap-3 rounded-xl border px-4 py-3 text-sm', alertStyles[tone].box, className)}>
    <span className="mt-px shrink-0">{icon ?? alertStyles[tone].icon}</span>
    <div className="min-w-0 flex-1 font-medium">{children}</div>
    {onClose && (
      <button onClick={onClose} className="-m-1 shrink-0 rounded-md p-1 opacity-60 transition-opacity hover:opacity-100" aria-label="Tutup">
        <X className="h-4 w-4" />
      </button>
    )}
  </div>
);
