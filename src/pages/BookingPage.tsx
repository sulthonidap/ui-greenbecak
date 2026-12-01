import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { MapContainer, TileLayer, Marker } from 'react-leaflet';
import L from 'leaflet';
import {
  MapPin, Flag, Crosshair, Hand, Loader2, Building2, Star, Clock, Route, ChevronRight, Pencil,
  Bike, CheckCircle2,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState, InlineAlert } from '@/components/common/States';
import { cn } from '@/lib/utils';
import PlaceSearch from '../components/booking/PlaceSearch';
import {
  DEFAULT_CENTER, TILE_URL, TILE_ATTRIBUTION, pickupIcon, dropIcon, MapClickHandler, FitBounds, RouteLine,
} from '../components/booking/MapParts';
import {
  bookingAPI, geoAPI, apiErrorMessage, formatRupiah, lastBookingStore,
  BookingConfig, BookingQuote, BookingView, LatLng, Place, PlacePoint,
} from '../services/bookingService';

type Field = 'pickup' | 'drop';

const themeColor = '#047857';

const getCurrentPosition = (): Promise<LatLng> =>
  new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('unsupported'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      pos => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      err => reject(err),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  });


const BookingPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const hotelSlug = searchParams.get('hotel') || '';
  const codeParam = searchParams.get('code') || '';
  const srcParam = searchParams.get('src') || (codeParam ? 'qr_becak' : '');
  const refParam = searchParams.get('ref') || '';

  const [config, setConfig] = useState<BookingConfig | null>(null);
  const [configError, setConfigError] = useState<string | null>(null);

  const [pickup, setPickup] = useState<PlacePoint | null>(null);
  const [drop, setDrop] = useState<PlacePoint | null>(null);
  const [editing, setEditing] = useState<Field | null>(null);
  const [pinMode, setPinMode] = useState<Field | null>(null);
  const [locating, setLocating] = useState(false);
  const [customerPos, setCustomerPos] = useState<LatLng | null>(null);

  // Kode becak (stiker QR): order langsung ke driver tersebut
  const [becakCode, setBecakCode] = useState(codeParam);
  const [codeStatus, setCodeStatus] = useState<'idle' | 'checking' | 'found' | 'not_found'>('idle');
  const [codeDriverName, setCodeDriverName] = useState('');

  const [vehicleType, setVehicleType] = useState('');
  const [quote, setQuote] = useState<BookingQuote | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [activeBooking, setActiveBooking] = useState<{ token: string; booking: BookingView } | null>(null);
  const quoteRequestId = useRef(0);

  const hotel = config?.hotel;

  // ---------- Muat konfigurasi ----------
  const loadConfig = useCallback(async () => {
    setConfigError(null);
    try {
      const cfg = await bookingAPI.getConfig(hotelSlug || undefined);
      setConfig(cfg);
      if (cfg.rates.length > 0) setVehicleType(prev => prev || cfg.rates[0].vehicle_type);
      if (cfg.hotel) {
        setPickup({ lat: cfg.hotel.latitude, lng: cfg.hotel.longitude, name: cfg.hotel.name, address: cfg.hotel.address });
      }
    } catch (err) {
      setConfigError(apiErrorMessage(err, 'Gagal memuat halaman booking'));
    }
  }, [hotelSlug]);

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  // ---------- Booking aktif sebelumnya ----------
  useEffect(() => {
    const token = lastBookingStore.get();
    if (!token) return;
    bookingAPI
      .getStatus(token)
      .then(b => {
        if (b.status === 'pending' || b.status === 'accepted' || b.status === 'picked_up') {
          setActiveBooking({ token, booking: b });
        }
      })
      .catch(() => lastBookingStore.clear());
  }, []);

  // ---------- Set titik + nama dari pin ----------
  const setPoint = useCallback((field: Field, point: PlacePoint | null) => {
    (field === 'pickup' ? setPickup : setDrop)(point);
  }, []);

  const setPointFromCoords = useCallback(
    async (field: Field, lat: number, lng: number) => {
      setPoint(field, { lat, lng, name: 'Memuat alamat...' });
      try {
        const { place, in_service_area } = await geoAPI.reverse(lat, lng);
        setPoint(field, { lat, lng, name: place.name, address: place.address });
        if (!in_service_area) setQuoteError('Titik ini berada di luar area layanan');
      } catch {
        setPoint(field, { lat, lng, name: `Titik ${lat.toFixed(5)}, ${lng.toFixed(5)}` });
      }
    },
    [setPoint]
  );

  const useMyLocation = useCallback(
    async (field: Field, silent = false) => {
      setLocating(true);
      try {
        const pos = await getCurrentPosition();
        setCustomerPos(pos);
        await setPointFromCoords(field, pos.lat, pos.lng);
        setEditing(null);
      } catch {
        if (!silent) setQuoteError('Tidak bisa mengambil lokasi. Izinkan akses lokasi atau pilih lewat peta.');
      } finally {
        setLocating(false);
      }
    },
    [setPointFromCoords]
  );

  // Tanpa hotel: coba isi titik jemput dari GPS saat pertama kali dibuka
  const triedAutoLocate = useRef(false);
  useEffect(() => {
    if (!config || hotel || triedAutoLocate.current) return;
    triedAutoLocate.current = true;
    useMyLocation('pickup', true);
  }, [config, hotel, useMyLocation]);

  const selectPlace = (field: Field, p: Place) => {
    setPoint(field, { lat: p.lat, lng: p.lng, name: p.name, address: p.address });
    setEditing(null);
    setPinMode(null);
  };

  // ---------- Cek kode becak ----------
  useEffect(() => {
    const code = becakCode.trim();
    if (!code) {
      setCodeStatus('idle');
      setCodeDriverName('');
      return;
    }
    setCodeStatus('checking');
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const res = await bookingAPI.checkBecakCode(code);
        if (cancelled) return;
        setCodeStatus(res.exists ? 'found' : 'not_found');
        setCodeDriverName(res.exists ? res.name || '' : '');
      } catch {
        if (!cancelled) setCodeStatus('idle');
      }
    }, 600);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [becakCode]);

  const requireCode = config ? !config.dispatch_enabled : true;
  const usingCode = codeStatus === 'found';
  // Kode belum terdaftar tetap boleh dipakai (sama seperti /pesan), booking dicatat dengan kode itu
  const unregisteredCode = codeStatus === 'not_found' && !!becakCode.trim();
  const codeReady = usingCode || unregisteredCode;
  // Harga baru bisa dihitung kalau kode becak valid (atau boleh tanpa kode saat pencarian driver aktif)
  const canQuote = codeReady || (!requireCode && !becakCode.trim());

  // ---------- Hitung harga ----------
  useEffect(() => {
    if (!canQuote || !pickup || !drop || pickup.name === 'Memuat alamat...' || drop.name === 'Memuat alamat...') {
      setQuote(null);
      setQuoteLoading(false);
      return;
    }
    const id = ++quoteRequestId.current;
    setQuoteLoading(true);
    setQuoteError(null);
    const timer = setTimeout(async () => {
      try {
        const q = await bookingAPI.getQuote(pickup, drop, vehicleType || undefined, codeReady ? becakCode.trim() : undefined);
        if (id === quoteRequestId.current) setQuote(q);
      } catch (err) {
        if (id === quoteRequestId.current) {
          setQuote(null);
          setQuoteError(apiErrorMessage(err, 'Gagal menghitung harga'));
        }
      } finally {
        if (id === quoteRequestId.current) setQuoteLoading(false);
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [pickup, drop, vehicleType, canQuote, codeReady, becakCode]);

  // ---------- Kirim ----------
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    if (codeStatus === 'checking') return setSubmitError('Tunggu sebentar, kode becak sedang dicek');
    if (requireCode && !codeReady) return setSubmitError('Masukkan kode becak (lihat stiker QR di becak)');
    if (!pickup || !drop) return setSubmitError('Pilih titik jemput dan tujuan terlebih dahulu');
    if (!quote) return setSubmitError(quoteError || 'Tunggu harga selesai dihitung');
    if (!name.trim()) return setSubmitError('Nama wajib diisi');

    setSubmitting(true);
    try {
      const res = await bookingAPI.create({
        pickup: { lat: pickup.lat, lng: pickup.lng, name: pickup.name, address: pickup.address },
        drop: { lat: drop.lat, lng: drop.lng, name: drop.name, address: drop.address },
        vehicle_type: quote.vehicle_type,
        customer_name: name.trim(),
        source: srcParam || undefined,
        source_ref: refParam || undefined,
        hotel_slug: hotel ? hotel.slug : undefined,
        customer_lat: customerPos?.lat,
        customer_lng: customerPos?.lng,
        expected_price: quote.price,
        becak_code: codeReady ? becakCode.trim() : undefined,
      });
      lastBookingStore.set(res.tracking_token);
      navigate(`/booking/status/${res.tracking_token}`);
    } catch (err: any) {
      const newQuote = err?.response?.data?.quote as BookingQuote | undefined;
      if (err?.response?.status === 409 && newQuote) {
        setQuote(newQuote);
        setSubmitError(`Harga diperbarui menjadi ${formatRupiah(newQuote.price)}. Tekan Pesan lagi untuk melanjutkan.`);
      } else {
        setSubmitError(apiErrorMessage(err, 'Gagal membuat booking'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const mapPoints = useMemo(() => {
    const pts: [number, number][] = [];
    if (pickup) pts.push([pickup.lat, pickup.lng]);
    if (drop) pts.push([drop.lat, drop.lng]);
    // Rute bisa melengkung keluar dari kotak jemput–tujuan, ikutkan agar terlihat utuh
    if (pickup && drop && quote?.route && !quoteLoading) pts.push(...quote.route);
    return pts;
  }, [pickup, drop, quote, quoteLoading]);

  // ---------- Render ----------
  if (configError) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16">
        <ErrorState title="Halaman booking gagal dimuat" message={configError} onRetry={loadConfig} />
      </div>
    );
  }

  if (!config) {
    return (
      <div className="min-h-screen">
        <div className="mx-auto max-w-6xl px-4 py-6 md:py-10" role="status" aria-label="Memuat halaman booking">
          <Skeleton className="h-9 w-56" />
          <Skeleton className="mt-2 h-4 w-96 max-w-full" />
          <div className="mt-6 grid gap-5 md:grid-cols-5">
            <Skeleton className="h-72 rounded-2xl md:col-span-3 md:h-[560px]" />
            <div className="space-y-4 md:col-span-2">
              <Card className="space-y-5 p-5">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="space-y-2">
                    <Skeleton className="h-3 w-24" />
                    <Skeleton className="h-11 w-full rounded-lg" />
                  </div>
                ))}
              </Card>
              <Card className="space-y-2 p-5">
                <Skeleton className="h-3 w-16" />
                <Skeleton className="h-11 w-full rounded-lg" />
              </Card>
              <Skeleton className="h-12 w-full rounded-xl" />
            </div>
          </div>
          <span className="sr-only">Memuat…</span>
        </div>
      </div>
    );
  }

  if (config.rates.length === 0) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16">
        <Card>
          <EmptyState
            icon={<Bike />}
            title="Layanan booking belum tersedia saat ini."
            action={
              <Button asChild variant="outline">
                <Link to="/pesan">Pesan langsung di becak</Link>
              </Button>
            }
          />
        </Card>
      </div>
    );
  }

  const fieldLabel = 'mb-1.5 block text-xs font-bold uppercase tracking-wide text-muted-foreground';

  const renderField = (field: Field) => {
    const point = field === 'pickup' ? pickup : drop;
    const isPickup = field === 'pickup';
    const Icon = isPickup ? MapPin : Flag;
    const lockedToHotel = isPickup && !!hotel && point?.name === hotel.name;

    return (
      <div className="relative">
        <label className={fieldLabel}>{isPickup ? 'Titik jemput' : 'Tujuan'}</label>

        {editing === field ? (
          <div className="space-y-2">
            <PlaceSearch
              autoFocus
              bias={pickup || customerPos}
              placeholder={isPickup ? 'Cari lokasi jemput...' : 'Mau ke mana? Cari tempat...'}
              onSelect={p => selectPlace(field, p)}
              onCancel={() => setEditing(null)}
            />
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="rounded-full"
                onClick={() => useMyLocation(field)}
                disabled={locating}
              >
                {locating ? <Loader2 className="animate-spin" /> : <Crosshair />}
                Lokasi saya
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="rounded-full"
                onClick={() => {
                  setPinMode(field);
                  setEditing(null);
                }}
              >
                <Hand />
                Pilih di peta
              </Button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setEditing(field)}
            className={cn(
              'flex w-full items-center gap-3 rounded-lg border px-3 py-2.5 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              pinMode === field ? 'border-primary bg-secondary ring-2 ring-primary/20' : 'border-input bg-card hover:bg-muted/50'
            )}
          >
            <span
              className={cn(
                'flex h-8 w-8 shrink-0 items-center justify-center rounded-full',
                isPickup ? 'bg-secondary text-primary' : 'bg-red-50 text-red-600'
              )}
            >
              <Icon className="h-4 w-4" />
            </span>
            <span className="min-w-0 flex-1">
              {pinMode === field ? (
                <span className="block text-sm font-semibold text-primary">Ketuk peta untuk memilih titik…</span>
              ) : point ? (
                <>
                  <span className="block truncate text-sm font-semibold">
                    {lockedToHotel && <Building2 className="-mt-0.5 mr-1 inline h-3.5 w-3.5 text-primary" />}
                    {point.name}
                  </span>
                  {point.address && <span className="block truncate text-xs text-muted-foreground">{point.address}</span>}
                </>
              ) : (
                <span className="block text-sm text-muted-foreground">{isPickup ? 'Pilih lokasi jemput' : 'Mau ke mana?'}</span>
              )}
            </span>
            <Pencil className="h-4 w-4 shrink-0 text-muted-foreground" />
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen">
      <div className="mx-auto max-w-6xl px-4 py-6 md:py-10">
        <div className="mb-5">
          <h1 className="text-3xl font-extrabold">Booking Becak</h1>
          <p className="mt-1 text-sm text-muted-foreground md:text-base">
            {requireCode
              ? 'Masukkan kode becak, pilih tujuan, dan harga dihitung per km sesuai rute.'
              : 'Pilih titik jemput dan tujuan, becak terdekat akan datang menjemputmu.'}
          </p>
        </div>

        {hotel && (
          <InlineAlert tone="success" icon={<Building2 className="h-5 w-5 text-green-700" />} className="mb-4">
            Dijemput dari <span className="font-bold">{hotel.name}</span>
          </InlineAlert>
        )}

        {activeBooking && (
          <Link
            to={`/booking/status/${activeBooking.token}`}
            className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 transition-colors hover:bg-amber-100"
          >
            <span className="flex items-center gap-2 text-sm text-amber-900">
              <span className="relative flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-amber-500" />
              </span>
              Kamu punya booking aktif: <span className="font-bold">{activeBooking.booking.status_label}</span>
            </span>
            <ChevronRight className="h-4 w-4 text-amber-700" />
          </Link>
        )}

        <div className="grid gap-5 md:grid-cols-5">
          {/* Peta */}
          <div className="md:order-1 md:col-span-3">
            <div className="relative isolate h-72 overflow-hidden rounded-2xl border bg-muted shadow-soft md:sticky md:top-24 md:h-[560px]">
              <MapContainer center={DEFAULT_CENTER} zoom={14} zoomSnap={0.5} className="h-full w-full" scrollWheelZoom>
                <TileLayer url={TILE_URL} attribution={TILE_ATTRIBUTION} />
                <MapClickHandler
                  enabled={!!pinMode}
                  onClick={(lat, lng) => {
                    if (!pinMode) return;
                    setPointFromCoords(pinMode, lat, lng);
                    setPinMode(null);
                  }}
                />
                {pickup && (
                  <Marker
                    position={[pickup.lat, pickup.lng]}
                    icon={pickupIcon}
                    draggable
                    eventHandlers={{
                      dragend: e => {
                        const ll = (e.target as L.Marker).getLatLng();
                        setPointFromCoords('pickup', ll.lat, ll.lng);
                      },
                    }}
                  />
                )}
                {drop && (
                  <Marker
                    position={[drop.lat, drop.lng]}
                    icon={dropIcon}
                    draggable
                    eventHandlers={{
                      dragend: e => {
                        const ll = (e.target as L.Marker).getLatLng();
                        setPointFromCoords('drop', ll.lat, ll.lng);
                      },
                    }}
                  />
                )}
                {pickup && drop && (
                  <RouteLine
                    route={!quoteLoading ? quote?.route : null}
                    from={[pickup.lat, pickup.lng]}
                    to={[drop.lat, drop.lng]}
                    color={themeColor}
                  />
                )}
                <FitBounds points={mapPoints} />
              </MapContainer>

              {pinMode && (
                <div className="absolute left-1/2 top-3 z-[500] flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full bg-brand-deep/95 px-4 py-2 text-sm text-white shadow-lg">
                  <Hand className="h-4 w-4 text-brand-yellow" />
                  Ketuk peta untuk {pinMode === 'pickup' ? 'titik jemput' : 'tujuan'}
                  <button type="button" onClick={() => setPinMode(null)} className="ml-1 font-semibold text-white/80 underline">
                    Batal
                  </button>
                </div>
              )}
            </div>
            <p className="mt-2 text-xs text-muted-foreground">Pin bisa digeser untuk menyesuaikan titik.</p>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4 md:order-2 md:col-span-2">
            <Card className="space-y-5 p-5">
              <div>
                <label htmlFor="bk-code" className={fieldLabel}>
                  Kode becak {!requireCode && <span className="font-medium normal-case text-muted-foreground/70">(opsional)</span>}
                </label>
                <div className="relative">
                  <Bike className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="bk-code"
                    value={becakCode}
                    onChange={e => setBecakCode(e.target.value.toUpperCase())}
                    autoCapitalize="characters"
                    autoComplete="off"
                    placeholder="Mis. BL001"
                    className={cn(
                      'h-11 pl-10 pr-10 font-semibold tracking-wide',
                      codeStatus === 'found' && 'border-green-500 bg-green-50/60',
                      codeStatus === 'not_found' && 'border-amber-400 bg-amber-50/60'
                    )}
                  />
                  {codeStatus === 'checking' && <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground" />}
                  {codeStatus === 'found' && <CheckCircle2 className="absolute right-3 top-1/2 h-5 w-5 -translate-y-1/2 text-green-600" />}
                </div>
                {codeStatus === 'found' ? (
                  <p className="mt-1.5 text-xs text-green-800">Becak milik <span className="font-bold">{codeDriverName}</span> — pesanan langsung dikirim ke driver ini.</p>
                ) : codeStatus === 'not_found' ? (
                  <p className="mt-1.5 text-xs text-amber-800">
                    Kode ini belum terdaftar di sistem. Pesanan tetap dicatat untuk becak <span className="font-bold">{becakCode.trim()}</span>, pilih jenis kendaraannya di bawah.
                  </p>
                ) : (
                  <p className="mt-1.5 text-xs text-muted-foreground">
                    {requireCode ? 'Lihat kode pada stiker QR di becak.' : 'Kosongkan untuk dicarikan becak terdekat.'}
                  </p>
                )}
              </div>

              {renderField('pickup')}
              {renderField('drop')}

              {!drop && editing !== 'drop' && config.destinations.length > 0 && (
                <div>
                  <p className="mb-2 text-xs font-medium text-muted-foreground">Tujuan populer</p>
                  <div className="flex flex-wrap gap-2">
                    {config.destinations.slice(0, 8).map(d => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => selectPlace('drop', { name: d.name, address: d.address, lat: d.latitude, lng: d.longitude, type: 'destination' })}
                        className="inline-flex items-center gap-1 rounded-full border bg-card px-3 py-1.5 text-xs font-medium transition-colors hover:border-green-300 hover:bg-secondary hover:text-primary"
                      >
                        <Star className="h-3 w-3 text-amber-500" fill="currentColor" />
                        {d.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Pilih kendaraan: saat kode belum terdaftar (jenisnya tidak diketahui) atau tanpa kode */}
              {config.rates.length > 1 && !usingCode && (unregisteredCode || !requireCode) && (
                <div>
                  <label className={fieldLabel}>Kendaraan</label>
                  <div className="grid grid-cols-2 gap-2">
                    {config.rates.map(r => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => setVehicleType(r.vehicle_type)}
                        aria-pressed={vehicleType === r.vehicle_type}
                        className={cn(
                          'rounded-lg border-2 px-3 py-2 text-left transition-colors',
                          vehicleType === r.vehicle_type ? 'border-primary bg-secondary' : 'border-border bg-card hover:bg-muted/50'
                        )}
                      >
                        <span className="block text-sm font-bold">{r.label}</span>
                        <span className="block text-xs text-muted-foreground">{formatRupiah(r.per_km)}/km</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </Card>

            {/* Harga */}
            {!canQuote && pickup && drop && (
              <Card className="p-5 text-sm text-muted-foreground">
                Masukkan kode becak untuk melihat harga.
              </Card>
            )}
            {canQuote && (quoteLoading || quote || quoteError) && (
              <Card className="overflow-hidden">
                {quoteLoading ? (
                  <div className="p-5" role="status" aria-label="Menghitung harga">
                    <div className="flex items-end justify-between">
                      <div className="space-y-2">
                        <Skeleton className="h-3 w-20" />
                        <Skeleton className="h-8 w-32" />
                      </div>
                      <div className="space-y-2">
                        <Skeleton className="ml-auto h-4 w-16" />
                        <Skeleton className="ml-auto h-4 w-20" />
                      </div>
                    </div>
                    <Skeleton className="mt-4 h-3 w-3/4" />
                    <span className="sr-only">Menghitung harga…</span>
                  </div>
                ) : quoteError ? (
                  <div className="p-4">
                    <InlineAlert tone="error" className="border-0 bg-transparent p-0">{quoteError}</InlineAlert>
                  </div>
                ) : quote ? (
                  <div>
                    <div className="flex items-end justify-between gap-3 bg-secondary/60 p-5">
                      <div>
                        <p className="text-xs font-semibold text-primary">{quote.label}</p>
                        <p className="tabular text-3xl font-extrabold">{formatRupiah(quote.price)}</p>
                      </div>
                      <div className="space-y-0.5 text-right text-sm font-medium text-muted-foreground">
                        <p className="flex items-center justify-end gap-1">
                          <Route className="h-4 w-4" /> {quote.distance_km.toLocaleString('id-ID')} km
                        </p>
                        <p className="flex items-center justify-end gap-1">
                          <Clock className="h-4 w-4" /> ±{quote.duration_min} menit
                        </p>
                      </div>
                    </div>
                    <div className="space-y-1.5 p-5 pt-4 text-xs text-muted-foreground">
                      <p>
                        {formatRupiah(quote.base_fare)} + {formatRupiah(quote.per_km)}/km · minimal {formatRupiah(quote.min_fare)}
                        {quote.distance_source === 'estimate' && ' · jarak perkiraan'}
                      </p>
                      {quote.driver && (
                        <p className="flex items-center gap-1.5 font-medium text-foreground">
                          <Bike className="h-3.5 w-3.5 text-primary" />
                          {quote.driver.name}{quote.driver.vehicle_number ? ` · ${quote.driver.vehicle_number}` : ''}
                        </p>
                      )}
                      {quote.nearby_drivers > 0 && (
                        <p className="font-medium text-green-700">{quote.nearby_drivers} becak online di sekitar titik jemput</p>
                      )}
                      <p>Bayar langsung ke driver setelah sampai (tunai / QRIS).</p>
                    </div>
                  </div>
                ) : null}
              </Card>
            )}

            {/* Data penumpang */}
            <Card className="p-5">
              <Label htmlFor="bk-name" className="mb-1.5 block">Nama</Label>
              <Input
                id="bk-name"
                value={name}
                onChange={e => setName(e.target.value)}
                maxLength={100}
                autoComplete="name"
                className="h-11"
                placeholder="Nama kamu"
              />
            </Card>

            {submitError && <InlineAlert tone="error">{submitError}</InlineAlert>}

            <Button
              type="submit"
              size="xl"
              className="w-full"
              disabled={submitting || quoteLoading || !quote}
              loading={submitting}
            >
              {submitting ? 'Memesan…' : quote ? `Pesan Becak · ${formatRupiah(quote.price)}` : 'Pesan Becak'}
            </Button>

            <p className="text-center text-xs text-muted-foreground">
              Sudah di dekat becak?{' '}
              <Link to="/pesan" className="font-semibold text-primary underline-offset-2 hover:underline">Pesan langsung lewat QR</Link>
            </p>
          </form>
        </div>
      </div>
    </div>
  );
};

export default BookingPage;
