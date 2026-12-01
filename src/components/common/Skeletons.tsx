import React from 'react';
import { cn } from '@/lib/utils';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

/** Deretan kartu statistik */
export const StatGridSkeleton: React.FC<{ count?: number; className?: string }> = ({ count = 4, className }) => (
  <div className={cn('grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4', className)}>
    {Array.from({ length: count }).map((_, i) => (
      <Card key={i} className="p-5">
        <div className="flex items-start justify-between">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-9 w-9 rounded-lg" />
        </div>
        <Skeleton className="mt-3 h-7 w-28" />
        <Skeleton className="mt-2 h-3 w-20" />
      </Card>
    ))}
  </div>
);

/** Tabel: header + beberapa baris */
export const TableSkeleton: React.FC<{ rows?: number; columns?: number; className?: string; withCard?: boolean }> = ({
  rows = 6,
  columns = 5,
  className,
  withCard = true,
}) => {
  const body = (
    <div className={cn('w-full', className)} aria-label="Memuat data" role="status">
      <div className="flex gap-4 border-b bg-muted/60 px-4 py-3">
        {Array.from({ length: columns }).map((_, i) => (
          <Skeleton key={i} className="h-3 flex-1" />
        ))}
      </div>
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="flex items-center gap-4 border-b px-4 py-4 last:border-0">
          {Array.from({ length: columns }).map((_, c) => (
            <Skeleton key={c} className={cn('h-4 flex-1', c === 0 && 'max-w-[7rem]', c === columns - 1 && 'max-w-[5rem]')} />
          ))}
        </div>
      ))}
      <span className="sr-only">Memuat data…</span>
    </div>
  );
  return withCard ? <Card className="overflow-hidden">{body}</Card> : body;
};

/** Daftar kartu (mis. kartu pesanan) */
export const CardListSkeleton: React.FC<{ count?: number; className?: string }> = ({ count = 3, className }) => (
  <div className={cn('grid gap-4', className)} role="status" aria-label="Memuat data">
    {Array.from({ length: count }).map((_, i) => (
      <Card key={i} className="p-5">
        <div className="flex items-start justify-between">
          <div className="space-y-2">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-3 w-24" />
          </div>
          <Skeleton className="h-6 w-20 rounded-full" />
        </div>
        <div className="mt-5 space-y-3">
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-4 w-2/3" />
        </div>
        <Skeleton className="mt-5 h-11 w-full rounded-lg" />
      </Card>
    ))}
  </div>
);

/** Formulir: label + field */
export const FormSkeleton: React.FC<{ fields?: number; className?: string }> = ({ fields = 6, className }) => (
  <Card className={cn('p-6', className)} role="status" aria-label="Memuat formulir">
    <div className="grid gap-5 sm:grid-cols-2">
      {Array.from({ length: fields }).map((_, i) => (
        <div key={i} className="space-y-2">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-10 w-full rounded-lg" />
        </div>
      ))}
    </div>
    <div className="mt-6 flex justify-end gap-2">
      <Skeleton className="h-10 w-24 rounded-lg" />
      <Skeleton className="h-10 w-32 rounded-lg" />
    </div>
  </Card>
);

/** Kerangka halaman dashboard lengkap: judul + statistik + tabel */
export const DashboardPageSkeleton: React.FC<{ stats?: number; rows?: number; columns?: number }> = ({
  stats = 4,
  rows = 6,
  columns = 5,
}) => (
  <div role="status" aria-label="Memuat halaman">
    <div className="mb-6 space-y-2">
      <Skeleton className="h-8 w-56" />
      <Skeleton className="h-4 w-80 max-w-full" />
    </div>
    {stats > 0 && <StatGridSkeleton count={stats} className="mb-6" />}
    <TableSkeleton rows={rows} columns={columns} />
    <span className="sr-only">Memuat halaman…</span>
  </div>
);

/** Kerangka halaman detail/profil */
export const DetailSkeleton: React.FC = () => (
  <div className="space-y-6" role="status" aria-label="Memuat detail">
    <Card className="flex items-center gap-5 p-6">
      <Skeleton className="h-20 w-20 rounded-2xl" />
      <div className="flex-1 space-y-2">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-4 w-32" />
      </div>
    </Card>
    <Card className="grid gap-6 p-6 sm:grid-cols-2">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="space-y-2">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-5 w-40" />
        </div>
      ))}
    </Card>
  </div>
);
