import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { MapContainer, TileLayer, Marker } from 'react-leaflet';
import {
  Loader2, Search, Bike, Navigation, CheckCircle2, XCircle, Phone, MessageCircle, MapPin, Flag, Copy, Check, SearchX,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState, InlineAlert } from '@/components/common/States';
import { cn } from '@/lib/utils';
import {
  DEFAULT_CENTER, TILE_URL, TILE_ATTRIBUTION, pickupIcon, dropIcon, driverIcon, FitBounds, RouteLine,
} from '../components/booking/MapParts';
import {
  bookingAPI, apiErrorMessage, formatRupiah, lastBookingStore, toWaNumber, VEHICLE_LABELS, BookingView,
} from '../services/bookingService';

const POLL_MS = 5000;

const STEPS: { key: BookingView['status']; label: string }[] = [
  { key: 'pending', label: 'Mencari becak' },
  { key: 'accepted', label: 'Driver menuju' },
  { key: 'picked_up', label: 'Dalam perjalanan' },
  { key: 'completed', label: 'Selesai' },
];

const useCountdown = (until: string | null) => {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!until) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [until]);
  if (!until) return null;
  const ms = new Date(until).getTime() - now;
  if (ms <= 0) return '0:00';
  const m = Math.floor(ms / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  return `${m}:${s.toString().padStart(2, '0')}`;
};

const formatTime = (iso: string | null) =>
  iso ? new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' }).format(new Date(iso)) : '';

const BookingStatusPage: React.FC = () => {
  const { token = '' } = useParams();
  const [booking, setBooking] = useState<BookingView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [copied, setCopied] = useState(false);
  const [route, setRoute] = useState<[number, number][] | null>(null);
  const routeRequested = useRef(false);

  const isActive = booking ? ['pending', 'accepted', 'picked_up'].includes(booking.status) : true;

  const load = useCallback(async () => {
    try {
      // Jalur rute cukup diminta sekali; polling berikutnya tanpa rute agar ringan
      const withRoute = !routeRequested.current;
      const b = await bookingAPI.getStatus(token, withRoute);
      if (withRoute) {
        routeRequested.current = true;
        if (b.route) setRoute(b.route);
      }
      setBooking(b);
      setError(null);
      if (b.status === 'completed' || b.status === 'cancelled') {
        if (lastBookingStore.get() === token) lastBookingStore.clear();
      }
    } catch (err: any) {
      if (err?.response?.status === 404) setNotFound(true);
      else setError(apiErrorMessage(err, 'Gagal memuat status'));
    }
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  // Polling selama booking masih berjalan; jeda saat tab tidak terlihat
  useEffect(() => {
    if (!isActive || notFound) return;
    const tick = () => {
      if (document.visibilityState === 'visible') load();
    };
    const t = setInterval(tick, POLL_MS);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [isActive, notFound, load]);

  const countdown = useCountdown(booking?.status === 'pending' ? booking.expires_at : null);

  const handleCancel = async () => {
    setCancelling(true);
    try {
      const b = await bookingAPI.cancel(token);
      setBooking(b);
      lastBookingStore.clear();
      setConfirmCancel(false);
    } catch (err) {
      setError(apiErrorMessage(err, 'Gagal membatalkan booking'));
      setConfirmCancel(false);
      load();
    } finally {
      setCancelling(false);
    }
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* abaikan */
    }
  };

  const mapPoints = useMemo(() => {
    const pts: [number, number][] = [];
    if (!booking) return pts;
    if (booking.pickup.lat != null && booking.pickup.lng != null) pts.push([booking.pickup.lat, booking.pickup.lng]);
    if (booking.drop.lat != null && booking.drop.lng != null) pts.push([booking.drop.lat, booking.drop.lng]);
    if (booking.driver?.location) pts.push([booking.driver.location.lat, booking.driver.location.lng]);
    if (route) pts.push(...route);
    return pts;
  }, [booking, route]);

  if (notFound) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16">
        <Card>
          <EmptyState
            icon={<SearchX />}
            title="Booking tidak ditemukan"
            description="Pastikan link yang kamu buka sudah benar."
            action={
              <Button asChild>
                <Link to="/booking">Buat booking baru</Link>
              </Button>
            }
          />
        </Card>
      </div>
    );
  }

  if (!booking) {
    if (error) {
      return (
        <div className="mx-auto max-w-lg px-4 py-16">
          <ErrorState title="Status booking gagal dimuat" message={error} onRetry={load} />
        </div>
      );
    }
    return (
      <div className="min-h-screen">
        <div className="mx-auto max-w-5xl px-4 py-6 md:py-10" role="status" aria-label="Memuat status booking">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="mt-2 h-8 w-56" />
          <div className="mt-5 grid grid-cols-4 gap-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-1.5 rounded-full" />
            ))}
          </div>
          <div className="mt-6 grid gap-5 md:grid-cols-5">
            <Skeleton className="h-64 rounded-2xl md:col-span-3 md:h-[460px]" />
            <div className="space-y-4 md:col-span-2">
              <Card className="p-5">
                <div className="flex items-center gap-3">
                  <Skeleton className="h-11 w-11 rounded-full" />
                  <div className="space-y-2">
                    <Skeleton className="h-4 w-36" />
                    <Skeleton className="h-3 w-24" />
                  </div>
                </div>
                <Skeleton className="mt-4 h-3 w-full" />
              </Card>
              <Card className="space-y-4 p-5">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-6 w-24" />
              </Card>
            </div>
          </div>
          <span className="sr-only">Memuat…</span>
        </div>
      </div>
    );
  }

  const stepIndex = STEPS.findIndex(s => s.key === booking.status);
  const driver = booking.driver;

  const becakAvatar = (
    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-yellow-soft text-amber-700">
      <Bike className="h-6 w-6" />
    </span>
  );

  return (
    <div className="min-h-screen">
      <div className="mx-auto max-w-5xl px-4 py-6 md:py-10">
        <div className="mb-5 flex items-start justify-between gap-3">
          <div>
            <p className="font-mono text-xs text-muted-foreground">{booking.order_number}</p>
            <h1 className="mt-0.5 text-3xl font-extrabold">{booking.status_label}</h1>
          </div>
          <Button variant="outline" size="sm" className="rounded-full" onClick={copyLink}>
            {copied ? <Check /> : <Copy />}
            {copied ? 'Tersalin' : 'Salin link'}
          </Button>
        </div>

        {/* Progres */}
        {booking.status !== 'cancelled' && (
          <ol className="mb-6 grid grid-cols-4 gap-2" aria-label="Progres booking">
            {STEPS.map((s, i) => (
              <li key={s.key} className="flex flex-col gap-2">
                <span className={cn('h-1.5 rounded-full transition-colors', i <= stepIndex ? 'bg-primary' : 'bg-border')} />
                <span className={cn('text-[11px] sm:text-xs', i <= stepIndex ? 'font-bold text-primary' : 'text-muted-foreground')}>
                  {s.key === 'pending' && booking.becak_code ? (driver ? 'Menunggu driver' : 'Tercatat') : s.label}
                </span>
              </li>
            ))}
          </ol>
        )}

        {error && <InlineAlert tone="error" className="mb-4">{error}</InlineAlert>}

        <div className="grid gap-5 md:grid-cols-5">
          <div className="md:col-span-3">
            <div className="relative isolate h-64 overflow-hidden rounded-2xl border bg-muted shadow-soft md:h-[460px]">
              <MapContainer center={mapPoints[0] || DEFAULT_CENTER} zoom={15} zoomSnap={0.5} className="h-full w-full" scrollWheelZoom>
                <TileLayer url={TILE_URL} attribution={TILE_ATTRIBUTION} />
                {booking.status !== 'cancelled' && (
                  <RouteLine
                    route={route}
                    from={booking.pickup.lat != null && booking.pickup.lng != null ? [booking.pickup.lat, booking.pickup.lng] : null}
                    to={booking.drop.lat != null && booking.drop.lng != null ? [booking.drop.lat, booking.drop.lng] : null}
                  />
                )}
                {booking.pickup.lat != null && booking.pickup.lng != null && (
                  <Marker position={[booking.pickup.lat, booking.pickup.lng]} icon={pickupIcon} />
                )}
                {booking.drop.lat != null && booking.drop.lng != null && (
                  <Marker position={[booking.drop.lat, booking.drop.lng]} icon={dropIcon} />
                )}
                {driver?.location && <Marker position={[driver.location.lat, driver.location.lng]} icon={driverIcon} />}
                <FitBounds points={mapPoints} />
              </MapContainer>
            </div>
          </div>

          <div className="space-y-4 md:col-span-2">
            {/* Kartu status */}
            {isActive && !driver && booking.becak_code && (
              <Card className="p-5">
                <div className="flex items-center gap-3">
                  {becakAvatar}
                  <div>
                    <p className="font-bold">Becak {booking.becak_code}</p>
                    <p className="text-sm text-muted-foreground">
                      {booking.status === 'pending'
                        ? 'Pesanan sudah tercatat'
                        : booking.status === 'accepted'
                          ? 'Becak menuju lokasi jemput'
                          : 'Dalam perjalanan ke tujuan'}
                    </p>
                  </div>
                </div>
                <p className="mt-4 rounded-lg bg-muted/60 p-3 text-sm">
                  Tunjukkan halaman ini ke pengemudi becak. Bayar <span className="font-bold">{formatRupiah(booking.price)}</span> langsung ke pengemudi setelah sampai.
                </p>
              </Card>
            )}

            {booking.status === 'pending' && !driver && !booking.becak_code && (
              <Card className="p-5">
                <div className="flex items-center gap-3">
                  <span className="relative flex h-12 w-12 items-center justify-center rounded-full bg-secondary">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-200 opacity-60" />
                    <Search className="relative h-5 w-5 text-primary" />
                  </span>
                  <div>
                    <p className="font-bold">Mencari becak terdekat…</p>
                    {countdown && <p className="tabular text-sm text-muted-foreground">Batas menunggu {countdown}</p>}
                  </div>
                </div>
                <p className="mt-4 text-xs text-muted-foreground">Halaman ini diperbarui otomatis. Biarkan tetap terbuka.</p>
              </Card>
            )}

            {driver && booking.status !== 'cancelled' && (
              <Card className="p-5">
                <div className="flex items-center gap-3">
                  {becakAvatar}
                  <div className="min-w-0">
                    <p className="truncate font-bold">{driver.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {driver.vehicle_number || '-'} · {VEHICLE_LABELS[driver.vehicle_type] || driver.vehicle_type}
                    </p>
                  </div>
                </div>
                {booking.status === 'pending' && (
                  <p className="mt-4 flex items-center gap-2 rounded-lg bg-amber-50 p-3 text-sm font-medium text-amber-900">
                    <Loader2 className="h-4 w-4 shrink-0 animate-spin" /> Pesanan sudah dikirim ke driver, menunggu konfirmasi
                  </p>
                )}
                {booking.status === 'accepted' && (
                  <p className="mt-4 flex items-center gap-2 rounded-lg bg-secondary p-3 text-sm font-medium text-primary">
                    <Navigation className="h-4 w-4 shrink-0" />
                    {driver.eta_min != null
                      ? `Tiba ±${driver.eta_min} menit (${driver.distance_to_pickup_km?.toLocaleString('id-ID')} km)`
                      : 'Driver sedang menuju lokasi jemput'}
                  </p>
                )}
                {booking.status === 'picked_up' && (
                  <p className="mt-4 flex items-center gap-2 rounded-lg bg-secondary p-3 text-sm font-medium text-primary">
                    <Bike className="h-4 w-4 shrink-0" /> Dalam perjalanan ke tujuan
                  </p>
                )}
                {booking.status !== 'completed' && driver.phone && (
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    <Button asChild variant="outline">
                      <a href={`tel:${driver.phone}`}>
                        <Phone /> Telepon
                      </a>
                    </Button>
                    <Button asChild className="bg-[#16A34A] hover:bg-[#15803d]">
                      <a href={`https://wa.me/${toWaNumber(driver.phone)}`} target="_blank" rel="noopener noreferrer">
                        <MessageCircle /> WhatsApp
                      </a>
                    </Button>
                  </div>
                )}
              </Card>
            )}

            {booking.status === 'completed' && (
              <InlineAlert tone="success" icon={<CheckCircle2 className="h-5 w-5 text-green-600" />}>
                <p className="font-bold">Perjalanan selesai {formatTime(booking.completed_at)}</p>
                <p className="mt-0.5 font-normal">
                  Silakan bayar <span className="font-bold">{formatRupiah(booking.price)}</span> ke driver (tunai / QRIS). Terima kasih!
                </p>
              </InlineAlert>
            )}

            {booking.status === 'cancelled' && (
              <InlineAlert tone="error" icon={<XCircle className="h-5 w-5 text-red-600" />}>
                <p className="font-bold">Booking dibatalkan</p>
                {booking.cancel_reason && <p className="mt-0.5 font-normal">{booking.cancel_reason}</p>}
              </InlineAlert>
            )}

            {/* Rincian */}
            <Card className="p-5">
              <div className="relative space-y-4 pl-7">
                <span className="absolute bottom-3 left-[9px] top-3 border-l-2 border-dashed border-border" aria-hidden />
                <div className="relative">
                  <MapPin className="absolute -left-7 top-0.5 h-5 w-5 rounded-full bg-card text-primary" />
                  <p className="text-xs font-medium text-muted-foreground">Jemput</p>
                  <p className="text-sm font-semibold">{booking.pickup.name}</p>
                </div>
                <div className="relative">
                  <Flag className="absolute -left-7 top-0.5 h-5 w-5 bg-card text-red-600" />
                  <p className="text-xs font-medium text-muted-foreground">Tujuan</p>
                  <p className="text-sm font-semibold">{booking.drop.name}</p>
                </div>
              </div>
              <div className="mt-4 flex items-center justify-between border-t pt-4">
                <span className="tabular text-sm text-muted-foreground">{booking.distance_km.toLocaleString('id-ID')} km</span>
                <span className="tabular text-xl font-extrabold">{formatRupiah(booking.price)}</span>
              </div>
            </Card>

            {booking.can_cancel &&
              (confirmCancel ? (
                <Card className="border-red-200 p-4">
                  <p className="mb-3 text-sm font-medium">Yakin ingin membatalkan booking ini?</p>
                  <div className="grid grid-cols-2 gap-2">
                    <Button variant="outline" onClick={() => setConfirmCancel(false)} disabled={cancelling}>
                      Tidak
                    </Button>
                    <Button variant="destructive" onClick={handleCancel} loading={cancelling}>
                      {cancelling ? 'Membatalkan…' : 'Ya, batalkan'}
                    </Button>
                  </div>
                </Card>
              ) : (
                <Button
                  variant="outline"
                  className="w-full border-red-200 text-red-700 hover:bg-red-50"
                  onClick={() => setConfirmCancel(true)}
                >
                  Batalkan booking
                </Button>
              ))}

            {!isActive && (
              <Button asChild size="lg" className="w-full">
                <Link to="/booking">Pesan lagi</Link>
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default BookingStatusPage;
