import React from 'react';
import { cn } from '@/lib/utils';

interface LogoMarkProps {
  className?: string;
  /** "solid" = kotak hijau; "inverse" = kotak putih untuk latar gelap */
  tone?: 'solid' | 'inverse';
}

/** Ikon BecakJogja: becak sederhana dengan kap kuning. */
export const LogoMark: React.FC<LogoMarkProps> = ({ className, tone = 'solid' }) => {
  const bg = tone === 'solid' ? '#047857' : '#ffffff';
  const fg = tone === 'solid' ? '#ffffff' : '#047857';
  return (
    <svg viewBox="0 0 32 32" className={cn('h-9 w-9 shrink-0', className)} aria-hidden>
      <rect width="32" height="32" rx="9" fill={bg} />
      {/* kap becak */}
      <path d="M7.5 17.5c0-5.2 3.6-8.5 8-8.5 2.9 0 5 1.3 6.2 3.4L16 17.5z" fill="#facc15" />
      {/* badan & sandaran */}
      <path d="M7.5 17.5h11.2l3.3-4.6M18.7 17.5l4.3 4.2" stroke={fg} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      {/* roda */}
      <circle cx="10.5" cy="22.5" r="3" stroke={fg} strokeWidth="1.8" fill="none" />
      <circle cx="23" cy="22.5" r="3" stroke={fg} strokeWidth="1.8" fill="none" />
    </svg>
  );
};

interface LogoProps extends LogoMarkProps {
  subtitle?: string;
  textClassName?: string;
}

export const Logo: React.FC<LogoProps> = ({ className, tone = 'solid', subtitle, textClassName }) => (
  <span className={cn('inline-flex items-center gap-2.5', className)}>
    <LogoMark tone={tone} />
    <span className="flex flex-col leading-none">
      <span className={cn('text-lg font-extrabold tracking-tight', textClassName)}>
        Becak<span className={tone === 'solid' ? 'text-primary' : 'text-brand-yellow'}>Jogja</span>
      </span>
      {subtitle && <span className="mt-1 text-[11px] font-medium opacity-70">{subtitle}</span>}
    </span>
  </span>
);

export default Logo;
