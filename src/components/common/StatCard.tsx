import React from 'react';
import { cn } from '@/lib/utils';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

interface StatCardProps {
  label: string;
  value: React.ReactNode;
  icon?: React.ReactNode;
  hint?: React.ReactNode;
  /** "primary" menonjolkan kartu (latar hijau) untuk angka terpenting */
  tone?: 'default' | 'primary';
  loading?: boolean;
  className?: string;
}

export const StatCard: React.FC<StatCardProps> = ({ label, value, icon, hint, tone = 'default', loading, className }) => {
  const isPrimary = tone === 'primary';
  return (
    <Card
      className={cn(
        'relative overflow-hidden p-5',
        isPrimary && 'border-transparent bg-primary text-primary-foreground',
        className
      )}
    >
      {isPrimary && <div className="bg-weave pointer-events-none absolute inset-0 opacity-60" aria-hidden />}
      <div className="relative flex items-start justify-between gap-3">
        <p className={cn('text-sm font-medium', isPrimary ? 'text-white/80' : 'text-muted-foreground')}>{label}</p>
        {icon && (
          <span
            className={cn(
              'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg [&_svg]:h-[18px] [&_svg]:w-[18px]',
              isPrimary ? 'bg-white/15 text-brand-yellow' : 'bg-secondary text-primary'
            )}
          >
            {icon}
          </span>
        )}
      </div>
      <div className="relative mt-2">
        {loading ? (
          <Skeleton className={cn('h-8 w-24', isPrimary && 'bg-white/20')} />
        ) : (
          <p className="tabular text-2xl font-bold tracking-tight sm:text-[1.7rem]">{value}</p>
        )}
        {hint && !loading && (
          <p className={cn('mt-1 text-xs', isPrimary ? 'text-white/75' : 'text-muted-foreground')}>{hint}</p>
        )}
      </div>
    </Card>
  );
};

export default StatCard;
