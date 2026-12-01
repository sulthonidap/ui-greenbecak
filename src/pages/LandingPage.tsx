import React from 'react';
import { Link } from 'react-router-dom';
import {
  MapPin, Clock, CreditCard, CheckCircle, Star, ArrowRight, Leaf, Shield, Users,
  Zap, Heart, User, QrCode, Navigation, Quote,
} from 'lucide-react';
import { Button } from '@/components/ui/button';

const STATS = [
  { number: '500+', label: 'Pengemudi Terdaftar' },
  { number: '10K+', label: 'Perjalanan Selesai' },
  { number: '4.8', label: 'Rating Pengguna' },
  { number: '24/7', label: 'Layanan Tersedia' },
];

const FEATURES = [
  {
    icon: Zap,
    title: 'Efisien & Cepat',
    description: 'Hindari kemacetan dan nikmati perjalanan yang lebih cepat di area perkotaan yang padat.',
  },
  {
    icon: Leaf,
    title: 'Ramah Lingkungan',
    description: 'Tanpa emisi karbon, membantu mengurangi polusi udara dan menciptakan kota yang lebih sehat.',
  },
  {
    icon: CreditCard,
    title: 'Harga Terjangkau',
    description: 'Nikmati perjalanan dengan tarif transparan dan lebih ekonomis dibandingkan transportasi lainnya.',
  },
  {
    icon: Shield,
    title: 'Aman & Nyaman',
    description: 'Pengemudi terlatih dan becak yang terawat untuk kenyamanan dan keamanan perjalanan Anda.',
  },
  {
    icon: Users,
    title: 'Komunitas Lokal',
    description: 'Mendukung ekonomi lokal dan memberdayakan pengemudi becak dengan teknologi modern.',
  },
  {
    icon: Heart,
    title: 'Pengalaman Autentik',
    description: 'Rasakan keindahan Jogja dengan cara yang tradisional namun tetap modern dan nyaman.',
  },
];

const STEPS = [
  { icon: MapPin, title: 'Masukkan Kode', description: 'Masukkan kode becak yang tersedia di lokasi Anda' },
  { icon: Clock, title: 'Pilih Jarak', description: 'Tentukan jarak perjalanan Anda: dekat, sedang, atau jauh' },
  { icon: CreditCard, title: 'Bayar', description: 'Lakukan pembayaran dengan mudah melalui QR code' },
  { icon: CheckCircle, title: 'Nikmati Perjalanan', description: 'Pesanan Anda dikirim ke pengemudi dan siap berangkat!' },
];

const TESTIMONIALS = [
  {
    initials: 'BS',
    name: 'Budi Santoso',
    rating: 5,
    text: 'Sangat memudahkan perjalanan saya ke pasar setiap pagi. Hemat waktu dan nyaman. Saya suka karena ramah lingkungan.',
  },
  {
    initials: 'SR',
    name: 'Siti Rahma',
    rating: 5,
    text: 'Aplikasinya sangat mudah digunakan. Saya suka bagaimana saya bisa melihat harga dengan jelas sebelum memesan. Pengemudinya juga ramah.',
  },
  {
    initials: 'AR',
    name: 'Ahmad Reza',
    rating: 5,
    text: 'Sebagai turis, saya merasa ini adalah cara terbaik untuk menjelajahi kota. Pengalaman yang unik dan ramah lingkungan.',
  },
];

const SectionEyebrow: React.FC<{ children: React.ReactNode; light?: boolean }> = ({ children, light }) => (
  <p className={`mb-3 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] ${light ? 'text-brand-yellow' : 'text-primary'}`}>
    <span className={`h-px w-6 ${light ? 'bg-brand-yellow' : 'bg-primary'}`} aria-hidden />
    {children}
  </p>
);

const LandingPage: React.FC = () => {
  return (
    <div className="flex min-h-screen flex-col">
      {/* ------------------------------------------------------------ */}
      {/* Hero                                                         */}
      {/* ------------------------------------------------------------ */}
      <section className="relative overflow-hidden bg-brand-deep text-white">
        <div className="bg-weave pointer-events-none absolute inset-0 opacity-50" aria-hidden />
        <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-4 pb-24 pt-10 sm:px-6 sm:pt-14 md:grid-cols-[1.1fr_1fr] md:pb-32 lg:gap-16 lg:px-8 lg:pt-20">
          <div className="animate-fade-up">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white/90 sm:text-sm">
              <span className="h-2 w-2 rounded-full bg-brand-yellow" aria-hidden />
              Transportasi Tradisional Modern
            </span>

            <h1 className="mt-5 text-5xl font-extrabold leading-[0.95] tracking-tight sm:text-6xl lg:text-7xl">
              Becak<span className="text-brand-yellow">Jogja</span>
            </h1>

            <p className="mt-5 text-xl font-semibold text-white sm:text-2xl">Jelajahi Jogja dengan cara yang autentik</p>
            <p className="mt-3 max-w-xl text-base leading-relaxed text-white/70 sm:text-lg">
              Nikmati perjalanan yang nyaman, aman, dan ramah lingkungan dengan layanan BecakJogja.
              Solusi transportasi tradisional dengan teknologi modern.
            </p>

            <div className="mt-8 grid gap-3 sm:grid-cols-2">
              <Link
                to="/booking"
                className="group flex items-center justify-between gap-4 rounded-2xl bg-brand-yellow px-5 py-4 text-brand-deep shadow-lg shadow-black/20 transition-colors hover:bg-yellow-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <span>
                  <span className="block text-base font-extrabold">Booking Becak</span>
                  <span className="block text-xs font-medium text-brand-deep/70">Pilih tujuan, harga per km</span>
                </span>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-deep text-brand-yellow transition-transform group-hover:translate-x-0.5">
                  <Navigation className="h-5 w-5" />
                </span>
              </Link>
              <Link
                to="/pesan"
                className="group flex items-center justify-between gap-4 rounded-2xl border border-white/20 bg-white/5 px-5 py-4 transition-colors hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <span>
                  <span className="block text-base font-extrabold">Pesan Langsung</span>
                  <span className="block text-xs font-medium text-white/70">Sudah di dekat becak, scan QR</span>
                </span>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10 text-white transition-transform group-hover:translate-x-0.5">
                  <QrCode className="h-5 w-5" />
                </span>
              </Link>
            </div>

            <p className="mt-5 text-sm text-white/60">
              Pengemudi atau admin?{' '}
              <Link to="/login" className="inline-flex items-center gap-1 font-semibold text-white underline-offset-4 hover:underline">
                <User className="h-4 w-4" />
                Login di sini
              </Link>
            </p>
          </div>

          <div className="relative animate-fade-up [animation-delay:120ms]">
            <div className="relative overflow-hidden rounded-[2rem] border-4 border-white/10 shadow-2xl shadow-black/40">
              <img
                src="/image/hero.jpg"
                alt="Pengemudi becak BecakJogja melayani penumpang di jalanan Yogyakarta"
                className="h-[300px] w-full object-cover sm:h-[420px] md:h-[500px]"
              />
              <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black/60 to-transparent" aria-hidden />
            </div>
            {/* Kartu info mengambang */}
            <div className="absolute -bottom-6 left-4 right-4 flex items-center gap-3 rounded-2xl bg-white p-3 text-foreground shadow-xl sm:left-auto sm:right-6 sm:w-72">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
                <QrCode className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold">Scan, bayar, berangkat</p>
                <p className="text-xs text-muted-foreground">Pembayaran mudah lewat QR code</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ */}
      {/* Statistik                                                    */}
      {/* ------------------------------------------------------------ */}
      <section className="relative z-10 -mt-12 px-4 sm:px-6 lg:px-8">
        <div className="mx-auto grid max-w-5xl grid-cols-2 divide-border overflow-hidden rounded-2xl border bg-card shadow-lift md:grid-cols-4 md:divide-x">
          {STATS.map((stat, idx) => (
            <div
              key={stat.label}
              className={`px-4 py-6 text-center sm:py-7 ${idx < 2 ? 'border-b md:border-b-0' : ''} ${idx % 2 === 0 ? 'border-r md:border-r-0' : ''}`}
            >
              <div className="tabular text-3xl font-extrabold tracking-tight text-primary sm:text-4xl">{stat.number}</div>
              <div className="mt-1 text-xs font-medium text-muted-foreground sm:text-sm">{stat.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* ------------------------------------------------------------ */}
      {/* Keunggulan                                                   */}
      {/* ------------------------------------------------------------ */}
      <section className="py-20 sm:py-24">
        <div className="mx-auto grid max-w-7xl gap-12 px-4 sm:px-6 lg:grid-cols-[1fr_1.6fr] lg:gap-16 lg:px-8">
          <div className="lg:sticky lg:top-28 lg:self-start">
            <SectionEyebrow>Keunggulan Kami</SectionEyebrow>
            <h2 className="text-3xl font-extrabold sm:text-4xl">Mengapa Pilih BecakJogja?</h2>
            <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
              Solusi transportasi yang menggabungkan tradisi dan teknologi untuk pengalaman terbaik
            </p>
            <Button asChild size="lg" className="mt-8">
              <Link to="/booking">
                Coba sekarang
                <ArrowRight />
              </Link>
            </Button>
          </div>

          <div className="grid gap-px overflow-hidden rounded-2xl border bg-border sm:grid-cols-2">
            {FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <div key={feature.title} className="bg-card p-6 sm:p-7">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-secondary text-primary">
                    <Icon className="h-5 w-5" />
                  </span>
                  <h3 className="mt-4 text-lg font-bold">{feature.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{feature.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ */}
      {/* Cara memesan                                                 */}
      {/* ------------------------------------------------------------ */}
      <section id="cara-order" className="border-y bg-card py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div className="max-w-xl">
              <SectionEyebrow>Mudah & Cepat</SectionEyebrow>
              <h2 className="text-3xl font-extrabold sm:text-4xl">Cara Memesan</h2>
              <p className="mt-4 text-lg text-muted-foreground">
                Hanya 4 langkah sederhana untuk memesan perjalanan BecakJogja Anda
              </p>
            </div>
            <Button asChild size="lg" className="self-start md:self-auto">
              <Link to="/pesan">
                Pesan Sekarang
                <ArrowRight />
              </Link>
            </Button>
          </div>

          <ol className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
            {STEPS.map((item, idx) => {
              const Icon = item.icon;
              return (
                <li key={item.title} className="relative">
                  {/* garis penghubung (desktop) */}
                  {idx < STEPS.length - 1 && (
                    <span className="absolute left-14 right-0 top-6 hidden h-px border-t-2 border-dashed border-border lg:block" aria-hidden />
                  )}
                  <div className="relative flex items-center gap-3">
                    <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-lg font-extrabold text-primary-foreground shadow-lift">
                      {idx + 1}
                    </span>
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-yellow-soft text-amber-700 lg:hidden">
                      <Icon className="h-4 w-4" />
                    </span>
                  </div>
                  <h3 className="mt-5 flex items-center gap-2 text-lg font-bold">
                    <Icon className="hidden h-5 w-5 text-primary lg:block" />
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{item.description}</p>
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      {/* ------------------------------------------------------------ */}
      {/* Testimoni                                                    */}
      {/* ------------------------------------------------------------ */}
      <section className="py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-xl">
            <SectionEyebrow>Testimoni</SectionEyebrow>
            <h2 className="text-3xl font-extrabold sm:text-4xl">Apa Kata Pelanggan Kami</h2>
            <p className="mt-4 text-lg text-muted-foreground">Pengalaman nyata dari pengguna layanan BecakJogja</p>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {TESTIMONIALS.map((t) => (
              <figure key={t.name} className="flex flex-col rounded-2xl border bg-card p-6 shadow-soft sm:p-7">
                <Quote className="h-8 w-8 text-brand-yellow" fill="currentColor" aria-hidden />
                <blockquote className="mt-4 flex-1 text-[15px] leading-relaxed text-foreground/80">"{t.text}"</blockquote>
                <figcaption className="mt-6 flex items-center gap-3 border-t pt-5">
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
                    {t.initials}
                  </span>
                  <div>
                    <p className="font-bold">{t.name}</p>
                    <div className="mt-0.5 flex text-amber-400" aria-label={`Rating ${t.rating} dari 5`}>
                      {Array.from({ length: t.rating }).map((_, i) => (
                        <Star key={i} className="h-3.5 w-3.5" fill="currentColor" />
                      ))}
                    </div>
                  </div>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ */}
      {/* CTA                                                          */}
      {/* ------------------------------------------------------------ */}
      <section className="px-4 pb-20 sm:px-6 lg:px-8">
        <div className="relative mx-auto max-w-7xl overflow-hidden rounded-[2rem] bg-primary px-6 py-14 text-center text-primary-foreground sm:px-12 sm:py-16">
          <div className="bg-weave pointer-events-none absolute inset-0 opacity-70" aria-hidden />
          <div className="relative mx-auto max-w-2xl">
            <h2 className="text-3xl font-extrabold sm:text-4xl">Siap Untuk Mencoba BecakJogja?</h2>
            <p className="mt-4 text-lg text-white/80">
              Bergabunglah dengan ribuan orang yang telah beralih ke transportasi ramah lingkungan.
              Pesan perjalanan pertama Anda sekarang!
            </p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Button asChild size="xl" variant="accent">
                <Link to="/pesan">
                  Pesan Sekarang
                  <ArrowRight />
                </Link>
              </Button>
              <Button asChild size="xl" variant="outline" className="border-white/30 bg-white/5 text-white hover:bg-white/15">
                <Link to="/login">
                  <User />
                  Login
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default LandingPage;
