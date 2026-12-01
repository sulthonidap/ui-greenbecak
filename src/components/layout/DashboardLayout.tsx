import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { LogOut, Menu } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Logo } from '@/components/brand/Logo';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';

export interface DashboardNavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  /** Path lain yang juga menandai menu ini aktif (mis. halaman detail) */
  match?: (pathname: string) => boolean;
}

interface DashboardLayoutProps {
  /** Label peran di bawah logo, mis. "Panel Admin" */
  roleLabel: string;
  navItems: DashboardNavItem[];
  userName?: string;
  onLogout: () => void;
  /** Tampilkan navigasi bawah di HP (untuk pengayuh) */
  mobileBottomNav?: boolean;
  children: React.ReactNode;
}

const isItemActive = (item: DashboardNavItem, pathname: string) => {
  const clean = pathname.replace(/\/+$/, '') || '/';
  return clean === item.to || (item.match ? item.match(clean) : false);
};

const initials = (name?: string) =>
  (name || 'BJ')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

const SidebarBody: React.FC<{
  roleLabel: string;
  navItems: DashboardNavItem[];
  pathname: string;
  userName?: string;
  onLogout: () => void;
  onNavigate?: () => void;
}> = ({ roleLabel, navItems, pathname, userName, onLogout, onNavigate }) => (
  <div className="relative flex h-full flex-col bg-brand-deep text-white">
    <div className="bg-weave pointer-events-none absolute inset-0 opacity-40" aria-hidden />
    <div className="relative flex h-16 items-center px-5">
      <Link to="/" onClick={onNavigate} className="rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-yellow">
        <Logo tone="inverse" subtitle={roleLabel} textClassName="text-white" />
      </Link>
    </div>

    <nav className="relative mt-4 flex-1 space-y-1 overflow-y-auto px-3" aria-label="Menu utama">
      {navItems.map((item) => {
        const active = isItemActive(item, pathname);
        const Icon = item.icon;
        return (
          <Link
            key={item.to}
            to={item.to}
            onClick={onNavigate}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
              active ? 'bg-white/10 text-white' : 'text-white/70 hover:bg-white/5 hover:text-white'
            )}
          >
            {active && <span className="absolute inset-y-2 left-0 w-1 rounded-r-full bg-brand-yellow" aria-hidden />}
            <Icon className={cn('h-[18px] w-[18px] shrink-0', active ? 'text-brand-yellow' : 'text-white/60 group-hover:text-white')} />
            {item.label}
          </Link>
        );
      })}
    </nav>

    <div className="relative border-t border-white/10 p-3">
      <div className="flex items-center gap-3 rounded-lg px-2 py-2">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-yellow text-sm font-bold text-brand-deep">
          {initials(userName)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{userName || 'Pengguna'}</p>
          <p className="truncate text-xs text-white/60">{roleLabel}</p>
        </div>
      </div>
      <button
        onClick={onLogout}
        className="mt-1 flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-white/70 transition-colors hover:bg-white/5 hover:text-white"
      >
        <LogOut className="h-[18px] w-[18px]" />
        Keluar
      </button>
    </div>
  </div>
);

export const DashboardLayout: React.FC<DashboardLayoutProps> = ({
  roleLabel,
  navItems,
  userName,
  onLogout,
  mobileBottomNav,
  children,
}) => {
  const { pathname } = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const activeItem = navItems.find((i) => isItemActive(i, pathname));

  return (
    <div className="flex h-screen bg-background">
      {/* Sidebar desktop */}
      <aside className="hidden w-64 shrink-0 md:block">
        <SidebarBody roleLabel={roleLabel} navItems={navItems} pathname={pathname} userName={userName} onLogout={onLogout} />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Top bar HP */}
        <header className="flex h-14 shrink-0 items-center justify-between border-b bg-card/95 px-4 backdrop-blur md:hidden">
          <Link to="/" className="flex items-center">
            <Logo className="[&_svg]:h-8 [&_svg]:w-8" textClassName="text-base" />
          </Link>
          <div className="flex items-center gap-2">
            {activeItem && <span className="text-sm font-medium text-muted-foreground">{activeItem.label}</span>}
            <button
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-foreground transition-colors hover:bg-muted"
              aria-label="Buka menu"
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>
        </header>

        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetContent side="left" className="border-0 text-white">
            <SheetTitle className="sr-only">Menu {roleLabel}</SheetTitle>
            <SheetDescription className="sr-only">Navigasi halaman</SheetDescription>
            <SidebarBody
              roleLabel={roleLabel}
              navItems={navItems}
              pathname={pathname}
              userName={userName}
              onLogout={() => {
                setMobileOpen(false);
                onLogout();
              }}
              onNavigate={() => setMobileOpen(false)}
            />
          </SheetContent>
        </Sheet>

        <main className={cn('flex-1 overflow-y-auto', mobileBottomNav && 'pb-20 md:pb-0')}>{children}</main>

        {/* Navigasi bawah HP */}
        {mobileBottomNav && (
          <nav
            className="fixed inset-x-0 bottom-0 z-40 border-t bg-card/95 backdrop-blur md:hidden"
            style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
            aria-label="Navigasi bawah"
          >
            <div className="grid" style={{ gridTemplateColumns: `repeat(${navItems.length}, minmax(0, 1fr))` }}>
              {navItems.map((item) => {
                const active = isItemActive(item, pathname);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'flex flex-col items-center gap-1 py-2.5 text-[11px] font-semibold transition-colors',
                      active ? 'text-primary' : 'text-muted-foreground'
                    )}
                  >
                    <span className={cn('flex h-7 w-12 items-center justify-center rounded-full transition-colors', active && 'bg-secondary')}>
                      <Icon className="h-5 w-5" />
                    </span>
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </nav>
        )}
      </div>
    </div>
  );
};

export default DashboardLayout;
