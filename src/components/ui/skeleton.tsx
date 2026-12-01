import * as React from 'react';
import { cn } from '@/lib/utils';

/** Kotak placeholder berkilau. Bentuknya mengikuti konten yang sedang dimuat. */
function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden
      className={cn(
        'relative overflow-hidden rounded-md bg-muted',
        'before:absolute before:inset-0 before:-translate-x-full before:animate-shimmer',
        'before:bg-gradient-to-r before:from-transparent before:via-white/70 before:to-transparent',
        className
      )}
      {...props}
    />
  );
}

export { Skeleton };
