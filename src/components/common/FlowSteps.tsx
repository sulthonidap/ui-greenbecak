import React from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

interface FlowStepsProps {
  steps: string[];
  /** indeks langkah yang sedang aktif (0-based) */
  current: number;
  className?: string;
}

/** Penanda langkah alur pemesanan: 1 — 2 — 3 */
export const FlowSteps: React.FC<FlowStepsProps> = ({ steps, current, className }) => (
  <ol className={cn('flex items-center gap-2', className)} aria-label="Langkah pemesanan">
    {steps.map((label, i) => {
      const done = i < current;
      const active = i === current;
      return (
        <li key={label} className="flex flex-1 items-center gap-2 last:flex-none">
          <span className="flex items-center gap-2">
            <span
              className={cn(
                'flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-colors',
                done && 'bg-primary text-primary-foreground',
                active && 'bg-brand-yellow text-brand-deep ring-4 ring-brand-yellow/25',
                !done && !active && 'bg-muted text-muted-foreground'
              )}
              aria-current={active ? 'step' : undefined}
            >
              {done ? <Check className="h-4 w-4" /> : i + 1}
            </span>
            <span
              className={cn(
                'whitespace-nowrap text-xs font-semibold sm:text-sm',
                active ? 'text-foreground' : 'text-muted-foreground',
                !active && 'hidden sm:inline'
              )}
            >
              {label}
            </span>
          </span>
          {i < steps.length - 1 && (
            <span className={cn('h-0.5 flex-1 rounded-full', done ? 'bg-primary' : 'bg-border')} aria-hidden />
          )}
        </li>
      );
    })}
  </ol>
);

export default FlowSteps;
