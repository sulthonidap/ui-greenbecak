import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Map as MapIcon, Package, Ticket, Wallet } from 'lucide-react';
import { driverAPI } from '../services/api';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

// Halaman setelah scan QR: penumpang memilih Paket Trip (/pesan) atau Order Manual (/booking).
// Semua parameter QR (code, src, ref, ...) diteruskan apa adanya ke layanan yang dipilih,
// jadi order dari QR per becak tetap masuk ke becak itu.

type ServiceCard = {
  to: string;
  icon: React.ElementType;
  eyebrow: string;
  title: string;
  description: string;
  points: string[];
  featured?: boolean;
};

const SERVICES: ServiceCard[] = [
  {
    to: '/pesan',
    icon: Package,
    eyebrow: 'Harga pasti',
    title: 'Paket Trip',
    description: 'Pilih paket perjalanan yang sudah kami siapkan, lengkap dengan tujuan dan harganya.',
    points: ['Pilih paket tujuan', 'Bayar sesuai harga paket'],
    featured: true,
  },
  {
    to: '/booking',
    icon: MapIcon,
    eyebrow: 'Tujuan bebas',
    title: 'Order Manual',
    description: 'Tentukan sendiri titik jemput dan tujuan di peta. Harga dihitung dari jarak rute.',
    points: ['Pilih tujuan di peta', 'Bayar ke driver setelah sampai'],
  },
];

const ScanPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const code = (searchParams.get('code') || '').trim();
  const query = searchParams.toString();
  const withQuery = (path: string) => (query ? `${path}?${query}` : path);

  const [driver, setDriver] = useState<{ status: 'idle' | 'loading' | 'found' | 'not_found'; name?: string }>({
    status: code ? 'loading' : 'idle',
  });

  useEffect(() => {
    if (!code) return;
    let cancelled = false;
    setDriver({ status: 'loading' });
    driverAPI
      .checkDriverCode(code)
      .then((res: { exists?: boolean; name?: string }) => {
        if (cancelled) return;
        setDriver(res?.exists ? { status: 'found', name: res.name } : { status: 'not_found' });
      })
      .catch(() => !cancelled && setDriver({ status: 'not_found' }));
    return () => {
      cancelled = true;
    };
  }, [code]);

  return (
    <div className="relative overflow-hidden">
      <div className="absolute inset-x-0 top-0 h-72 bg-brand-deep bg-weave" aria-hidden />
      <div className="relative mx-auto max-w-3xl px-4 pb-16 pt-10 sm:px-6 sm:pt-14">
        <div className="text-center text-white">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-yellow">Selamat datang di BecakJogja</p>
          <h1 className="mt-3 text-3xl font-extrabold leading-tight sm:text-4xl">Mau jalan-jalan ke mana?</h1>
          <p className="mx-auto mt-3 max-w-md text-sm text-white/70 sm:text-base">
            Pilih cara memesan yang paling cocok untuk perjalanan Anda.
          </p>

          {code && (
            <div className="mt-5 inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-1.5 text-sm ring-1 ring-white/15" aria-live="polite">
              <Ticket className="h-4 w-4 text-brand-yellow" />
              <span>
                Becak <span className="font-bold">{code}</span>
              </span>
              {driver.status === 'loading' && <Skeleton className="h-4 w-24 bg-white/20" />}
              {driver.status === 'found' && driver.name && <span className="text-white/70">· {driver.name}</span>}
            </div>
          )}
        </div>

        <div className="mt-10 grid gap-4 sm:grid-cols-2">
          {SERVICES.map(({ to, icon: Icon, eyebrow, title, description, points, featured }) => (
            <Link
              key={to}
              to={withQuery(to)}
              className={cn(
                'group relative flex flex-col rounded-2xl border bg-card p-6 shadow-soft transition-all',
                'hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lift focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2'
              )}
            >
              <div className="flex items-start justify-between">
                <span
                  className={cn(
                    'flex h-12 w-12 items-center justify-center rounded-xl',
                    featured ? 'bg-brand-yellow text-brand-deep' : 'bg-secondary text-primary'
                  )}
                >
                  <Icon className="h-6 w-6" />
                </span>
                <span className="rounded-full bg-muted px-2.5 py-1 text-[11px] font-semibold text-muted-foreground">{eyebrow}</span>
              </div>

              <h2 className="mt-5 text-xl font-extrabold">{title}</h2>
              <p className="mt-1.5 text-sm text-muted-foreground">{description}</p>

              <ul className="mt-4 space-y-2 text-sm">
                {points.map((p, i) => (
                  <li key={p} className="flex items-center gap-2">
                    {i === points.length - 1 ? (
                      <Wallet className="h-4 w-4 shrink-0 text-primary" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />
                    )}
                    {p}
                  </li>
                ))}
              </ul>

              <span className="mt-auto inline-flex items-center gap-1.5 pt-6 text-sm font-bold text-primary">
                Pilih {title}
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>
          ))}
        </div>

        <p className="mt-8 text-center text-sm text-muted-foreground">
          Butuh bantuan? Tanyakan langsung kepada pengemudi becak.
        </p>
      </div>
    </div>
  );
};

export default ScanPage;
