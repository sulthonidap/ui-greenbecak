import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface SimplePaginationProps {
  page: number;
  totalPages: number;
  onPrev: () => void;
  onNext: () => void;
  className?: string;
}

/** Navigasi halaman sederhana: Sebelumnya · Halaman x dari y · Selanjutnya */
export const SimplePagination: React.FC<SimplePaginationProps> = ({ page, totalPages, onPrev, onNext, className }) => (
  <div className={cn('flex items-center justify-between gap-3 border-t px-4 py-3', className)}>
    <Button variant="outline" size="sm" onClick={onPrev} disabled={page <= 1}>
      <ChevronLeft />
      <span className="hidden sm:inline">Sebelumnya</span>
    </Button>
    <span className="tabular text-sm text-muted-foreground">
      Halaman <span className="font-semibold text-foreground">{page}</span> dari{' '}
      <span className="font-semibold text-foreground">{totalPages}</span>
    </span>
    <Button variant="outline" size="sm" onClick={onNext} disabled={page >= totalPages}>
      <span className="hidden sm:inline">Selanjutnya</span>
      <ChevronRight />
    </Button>
  </div>
);

export default SimplePagination;
