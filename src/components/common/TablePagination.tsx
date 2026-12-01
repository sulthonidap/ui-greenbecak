import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/input';
import { getPageNumbers, PAGE_SIZE_OPTIONS } from '@/utils/pagination';
import { cn } from '@/lib/utils';

interface TablePaginationProps {
  currentPage: number;
  totalPages: number;
  /** indeks awal (0-based) data di halaman ini */
  startIndex: number;
  /** indeks akhir (eksklusif) */
  endIndex: number;
  total: number;
  /** satuan data, mis. "user" / "order" */
  unit: string;
  itemsPerPage?: number;
  /** kalau tidak diisi, pilihan jumlah baris disembunyikan */
  onItemsPerPageChange?: (n: number) => void;
  onPageChange: (page: number) => void;
  className?: string;
}

/** Pagination tabel: info jumlah + pilihan baris per halaman + nomor halaman. */
export const TablePagination: React.FC<TablePaginationProps> = ({
  currentPage,
  totalPages,
  startIndex,
  endIndex,
  total,
  unit,
  itemsPerPage,
  onItemsPerPageChange,
  onPageChange,
  className,
}) => (
  <div className={cn('flex flex-col gap-3 border-t px-4 py-3 sm:flex-row sm:items-center sm:justify-between', className)}>
    <div className="flex items-center gap-3">
      <p className="whitespace-nowrap text-sm text-muted-foreground">
        <span className="font-semibold text-foreground">{startIndex + 1}</span>–
        <span className="font-semibold text-foreground">{Math.min(endIndex, total)}</span> dari{' '}
        <span className="font-semibold text-foreground">{total}</span> {unit}
      </p>
      {onItemsPerPageChange && (
        <Select
          value={itemsPerPage}
          onChange={(e) => onItemsPerPageChange(Number(e.target.value))}
          aria-label="Jumlah baris per halaman"
          className="h-8 w-auto py-0 text-xs"
        >
          {PAGE_SIZE_OPTIONS.map(n => (
            <option key={n} value={n}>{n} / halaman</option>
          ))}
        </Select>
      )}
    </div>
    <nav className="flex items-center gap-1" aria-label="Pagination">
      <Button
        variant="outline"
        size="icon-sm"
        onClick={() => onPageChange(Math.max(currentPage - 1, 1))}
        disabled={currentPage === 1}
        aria-label="Sebelumnya"
      >
        <ChevronLeft />
      </Button>
      {getPageNumbers(currentPage, totalPages).map((page, idx) =>
        page === 'ellipsis' ? (
          <span key={`ellipsis-${idx}`} className="hidden px-2 text-sm text-muted-foreground sm:inline">…</span>
        ) : (
          <Button
            key={page}
            variant={currentPage === page ? 'default' : 'ghost'}
            size="icon-sm"
            onClick={() => onPageChange(page)}
            aria-current={currentPage === page ? 'page' : undefined}
            className={cn('tabular', currentPage !== page && 'hidden sm:inline-flex')}
          >
            {page}
          </Button>
        )
      )}
      <Button
        variant="outline"
        size="icon-sm"
        onClick={() => onPageChange(Math.min(currentPage + 1, totalPages))}
        disabled={currentPage === totalPages}
        aria-label="Selanjutnya"
      >
        <ChevronRight />
      </Button>
    </nav>
  </div>
);

export default TablePagination;
