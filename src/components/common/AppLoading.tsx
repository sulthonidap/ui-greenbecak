import React from 'react';
import { LogoMark } from '@/components/brand/Logo';

/** Layar pembuka saat sesi login sedang diperiksa. */
export const AppLoading: React.FC<{ label?: string }> = ({ label = 'Memuat aplikasi…' }) => (
  <div className="flex min-h-screen flex-col items-center justify-center gap-5 bg-background" role="status">
    <LogoMark className="h-14 w-14 animate-pulse" />
    <div className="h-1 w-32 overflow-hidden rounded-full bg-muted">
      <div className="h-full w-1/3 animate-loadbar rounded-full bg-primary" />
    </div>
    <p className="text-sm font-medium text-muted-foreground">{label}</p>
  </div>
);

export default AppLoading;
