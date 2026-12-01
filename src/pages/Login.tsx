import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, LockKeyhole, UserRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { LogoMark } from '@/components/brand/Logo';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { InlineAlert } from '@/components/common/States';

const Login: React.FC = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const { login, isAuthenticated, userType } = useAuth();
  const navigate = useNavigate();

  // Redirect if already logged in
  useEffect(() => {
    if (isAuthenticated) {
      if (userType === 'admin') {
        navigate('/admin');
      } else if (userType === 'driver') {
        navigate('/driver');
      }
    }
  }, [isAuthenticated, userType, navigate]);

  // Load remembered data on component mount
  useEffect(() => {
    const rememberedData = localStorage.getItem('rememberedUser');
    if (rememberedData) {
      try {
        const { username: rememberedUsername, rememberMe: rememberedRememberMe } = JSON.parse(rememberedData);
        if (rememberedRememberMe) {
          setUsername(rememberedUsername);
          setRememberMe(true);
        }
      } catch (error) {
        console.error('Error parsing remembered data:', error);
      }
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!username.trim() || !password.trim()) {
      setError('Username dan password harus diisi!');
      return;
    }

    try {
      setError('');
      setIsLoading(true);

      // Simulasi delay untuk animasi loading
      await new Promise(resolve => setTimeout(resolve, 1000));

      const role = await login({ username, password });

      // Simpan ke localStorage jika remember me dicentang
      if (rememberMe) {
        localStorage.setItem('rememberedUser', JSON.stringify({ username, rememberMe: true }));
      } else {
        localStorage.removeItem('rememberedUser');
      }

      if (role === 'admin') {
        navigate('/admin');
      } else if (role === 'driver') {
        navigate('/driver');
      } else {
        navigate('/');
      }
    } catch (error: any) {
      setError(error.response?.data?.message || 'Login gagal. Silakan coba lagi.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-stretch">
      {/* Panel gambar (desktop) */}
      <div className="relative hidden w-[46%] overflow-hidden bg-brand-deep lg:block">
        <img src="/image/hero.jpg" alt="" className="absolute inset-0 h-full w-full object-cover opacity-40" />
        <div className="absolute inset-0 bg-gradient-to-t from-brand-deep via-brand-deep/60 to-brand-deep/20" aria-hidden />
        <div className="relative flex h-full flex-col justify-end p-12 text-white">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-yellow">Panel Mitra</p>
          <h2 className="mt-3 text-4xl font-extrabold leading-tight">
            Kelola perjalanan
            <br />
            BecakJogja dari satu tempat.
          </h2>
          <p className="mt-4 max-w-md text-white/70">
            Pengemudi menerima pesanan dan memantau pendapatan. Admin mengatur tarif, pengguna, dan pesanan.
          </p>
        </div>
      </div>

      {/* Formulir */}
      <div className="flex flex-1 items-center justify-center px-4 py-12 sm:px-6">
        <div className="w-full max-w-sm">
          <LogoMark className="h-12 w-12" />
          <h1 className="mt-6 text-3xl font-extrabold">Masuk</h1>
          <p className="mt-2 text-sm text-muted-foreground">Masuk untuk mengakses dashboard Anda</p>

          <form className="mt-8 space-y-5" onSubmit={handleSubmit} noValidate>
            {error && <InlineAlert tone="error">{error}</InlineAlert>}

            <div className="space-y-1.5">
              <Label htmlFor="username">Username</Label>
              <div className="relative">
                <UserRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    setError('');
                  }}
                  className="h-11 pl-9"
                  placeholder="Username"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Password</Label>
                <a href="#" className="text-xs font-semibold text-primary hover:underline">
                  Lupa password?
                </a>
              </div>
              <div className="relative">
                <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setError('');
                  }}
                  className="h-11 pl-9 pr-10"
                  placeholder="Password"
                />
                <button
                  type="button"
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground transition-colors hover:text-foreground"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <label htmlFor="remember-me" className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                id="remember-me"
                name="remember-me"
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="h-4 w-4 rounded border-input text-primary accent-[#047857] focus:ring-primary"
              />
              Ingat saya
            </label>

            <Button type="submit" size="lg" className="w-full" loading={isLoading}>
              {isLoading ? 'Memproses…' : 'Masuk'}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default Login;
