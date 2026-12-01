import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Menu, LayoutDashboard, LogOut, LogIn } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Logo } from '@/components/brand/Logo';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';

const LINKS = [
  { to: '/', label: 'Beranda', end: true },
  { to: '/pesan', label: 'Pesan', end: false },
  { to: '/booking', label: 'Booking', end: false },
];

const Navbar: React.FC = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const { isAuthenticated, userType, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
    setIsMenuOpen(false);
  };

  const dashboardPath = userType === 'admin' ? '/admin' : '/driver';

  const desktopLink = ({ isActive }: { isActive: boolean }) =>
    cn(
      'relative rounded-md px-3 py-2 text-sm font-semibold transition-colors',
      isActive ? 'text-primary' : 'text-foreground/70 hover:text-foreground'
    );

  return (
    <nav className="sticky top-0 z-50 border-b border-border/70 bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/" className="rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label="BecakJogja beranda">
          <Logo />
        </Link>

        <div className="hidden items-center gap-1 sm:flex">
          {LINKS.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end} className={desktopLink}>
              {l.label}
            </NavLink>
          ))}

          <span className="mx-2 h-5 w-px bg-border" aria-hidden />

          {isAuthenticated ? (
            <>
              <NavLink to={dashboardPath} className={desktopLink}>
                Dashboard
              </NavLink>
              <Button size="sm" variant="outline" onClick={handleLogout} className="ml-1">
                <LogOut />
                Keluar
              </Button>
            </>
          ) : (
            <>
              <NavLink to="/login" className={desktopLink}>
                Login
              </NavLink>
              <Button asChild size="sm" className="ml-1">
                <Link to="/booking">Pesan Becak</Link>
              </Button>
            </>
          )}
        </div>

        <button
          onClick={() => setIsMenuOpen(true)}
          className="rounded-lg p-2 text-foreground transition-colors hover:bg-muted sm:hidden"
          aria-label="Buka menu"
        >
          <Menu className="h-6 w-6" />
        </button>
      </div>

      {/* Mobile menu */}
      <Sheet open={isMenuOpen} onOpenChange={setIsMenuOpen}>
        <SheetContent side="right" className="bg-background p-0">
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <SheetDescription className="sr-only">Navigasi situs BecakJogja</SheetDescription>
          <div className="flex h-16 items-center border-b px-5">
            <Logo />
          </div>
          <div className="flex flex-1 flex-col gap-1 p-4">
            {LINKS.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                end={l.end}
                onClick={() => setIsMenuOpen(false)}
                className={({ isActive }) =>
                  cn(
                    'rounded-lg px-4 py-3 text-base font-semibold transition-colors',
                    isActive ? 'bg-secondary text-primary' : 'text-foreground hover:bg-muted'
                  )
                }
              >
                {l.label}
              </NavLink>
            ))}

            {isAuthenticated && (
              <NavLink
                to={dashboardPath}
                onClick={() => setIsMenuOpen(false)}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-2 rounded-lg px-4 py-3 text-base font-semibold transition-colors',
                    isActive ? 'bg-secondary text-primary' : 'text-foreground hover:bg-muted'
                  )
                }
              >
                <LayoutDashboard className="h-5 w-5" />
                Dashboard
              </NavLink>
            )}
          </div>
          <div className="space-y-2 border-t p-4">
            {isAuthenticated ? (
              <Button variant="outline" size="lg" className="w-full" onClick={handleLogout}>
                <LogOut />
                Keluar
              </Button>
            ) : (
              <>
                <Button asChild size="lg" className="w-full">
                  <Link to="/booking" onClick={() => setIsMenuOpen(false)}>
                    Pesan Becak
                  </Link>
                </Button>
                <Button asChild variant="outline" size="lg" className="w-full">
                  <Link to="/login" onClick={() => setIsMenuOpen(false)}>
                    <LogIn />
                    Login
                  </Link>
                </Button>
              </>
            )}
          </div>
        </SheetContent>
      </Sheet>
    </nav>
  );
};

export default Navbar;
