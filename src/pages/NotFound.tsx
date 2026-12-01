import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Home } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { LogoMark } from '@/components/brand/Logo';

const NotFound: React.FC = () => {
  return (
    <div className="flex min-h-[80vh] flex-col items-center justify-center px-4 py-16">
      <div className="w-full max-w-md text-center">
        <LogoMark className="mx-auto h-14 w-14" />
        <p className="tabular mt-8 text-8xl font-extrabold tracking-tighter text-primary">404</p>
        <h1 className="mt-2 text-2xl font-bold sm:text-3xl">Halaman Tidak Ditemukan</h1>
        <p className="mt-3 leading-relaxed text-muted-foreground">
          Maaf, halaman yang Anda tuju mungkin salah ketik, tidak tersedia, atau telah dipindahkan.
        </p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Button asChild size="lg">
            <Link to="/">
              <Home />
              Ke Beranda
            </Link>
          </Button>
          <Button variant="outline" size="lg" onClick={() => window.history.back()}>
            <ArrowLeft />
            Kembali
          </Button>
        </div>
      </div>
    </div>
  );
};

export default NotFound;
