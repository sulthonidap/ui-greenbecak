import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useOrder, DistanceOption } from '../context/OrderContext';
import { tariffsAPI, ordersAPI, driverAPI } from '../services/api';
import { MapPin, CheckCircle, Phone, AlertCircle, Loader2, ArrowRight, Check, Route } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, InlineAlert } from '@/components/common/States';
import { FlowSteps } from '@/components/common/FlowSteps';
import { cn } from '@/lib/utils';

interface TariffOption {
  id: string;
  name: string;
  distance: string;
  price: number;
  destination: string;
  minDistance: number;
  maxDistance: number;
  isActive: boolean;
  isGojek: boolean;
  isSubsidi: boolean;
  isNonTunai: boolean;
}

const OrderPage: React.FC = () => {
  const { distanceOptions, setOrder } = useOrder();
  const [searchParams] = useSearchParams();
  const [tariffs, setTariffs] = useState<TariffOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [pedicabCode, setPedicabCode] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [selectedOption, setSelectedOption] = useState<TariffOption | null>(null);
  const [codeFromQR, setCodeFromQR] = useState(false);
  const [isGojek, setIsGojek] = useState(false);
  const [driverCheckStatus, setDriverCheckStatus] = useState<'idle' | 'loading' | 'found' | 'not_found'>('idle');
  const [driverInfo, setDriverInfo] = useState<{ name: string; message: string } | null>(null);
  const [customerPos, setCustomerPos] = useState<{ lat: number; lng: number } | null>(null);
  const navigate = useNavigate();

  // Asal order: ?src=... (mis. qr-statis), atau qr_becak kalau dibuka dari QR di becak (?code=...)
  const orderSource = searchParams.get('src') || (searchParams.get('code') ? 'qr_becak' : 'web');

  // GPS penumpang (opsional): kalau ditolak / gagal, order tetap jalan seperti biasa
  useEffect(() => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      pos => setCustomerPos({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => { /* abaikan */ },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 }
    );
  }, []);

  // Read code parameter from URL and auto-fill pedicab code
  useEffect(() => {
    const codeFromUrl = searchParams.get('code');
    if (codeFromUrl) {
      setPedicabCode(codeFromUrl);
      setCodeFromQR(true);
      // Clear the indicator after 5 seconds
      setTimeout(() => setCodeFromQR(false), 5000);
    }
  }, [searchParams]);

  // Fetch active tariffs from backend (public endpoint - no login required)
  const fetchTariffs = async () => {
    try {
      setLoading(true);
      setError('');

      console.log('Fetching tariffs from backend (public endpoint)...');
      const response = await tariffsAPI.getTariffsPublic();
      console.log('Tariffs response:', response);

      const normalized = (response.tariffs || []).map((t: any) => ({
        id: t.id?.toString() || '1', // Ensure valid numeric ID
        name: t.name,
        distance: `${t.min_distance} - ${t.max_distance} km`,
        price: t.price,
        destination: t.destinations || '',
        minDistance: t.min_distance,
        maxDistance: t.max_distance,
        isActive: t.is_active,
        isGojek: t.is_gojek,
        isSubsidi: t.is_subsidi,
        isNonTunai: t.is_non_tunai !== undefined ? t.is_non_tunai : true,
      }));
      console.log('Normalized tariffs:', normalized);
      setTariffs(normalized);

    } catch (error: any) {
      console.error('Failed to fetch tariffs:', error);

      // Use fallback data from context
      const fallbackTariffs = distanceOptions.map(option => ({
        id: option.id,
        name: option.name,
        distance: option.distance,
        price: option.price,
        destination: option.destination,
        minDistance: 0,
        maxDistance: 0,
        isActive: true,
        isGojek: false,
        isSubsidi: false,
        isNonTunai: true,
      }));

      console.log('Using fallback tariffs from context:', fallbackTariffs);
      setTariffs(fallbackTariffs);
    } finally {
      setLoading(false);
    }
  };

  // Load tariffs on component mount
  useEffect(() => {
    fetchTariffs();
  }, []);

  // Update isGojek when selectedOption changes
  useEffect(() => {
    if (selectedOption) {
      setIsGojek(selectedOption.isGojek);
    } else {
      setIsGojek(false);
    }
  }, [selectedOption]);

  // Check driver code when pedicabCode changes (debounced)
  useEffect(() => {
    if (!pedicabCode.trim()) {
      setDriverCheckStatus('idle');
      setDriverInfo(null);
      return;
    }

    const checkTimer = setTimeout(async () => {
      try {
        setDriverCheckStatus('loading');
        const response = await driverAPI.checkDriverCode(pedicabCode);
        if (response.exists) {
          setDriverCheckStatus('found');
          setDriverInfo({ name: response.name, message: response.message });
        } else {
          setDriverCheckStatus('not_found');
          setDriverInfo({ name: '', message: response.message || 'Driver tidak terdaftar.' });
        }
      } catch (err) {
        console.error('Check driver error:', err);
        setDriverCheckStatus('idle');
      }
    }, 800);

    return () => clearTimeout(checkTimer);
  }, [pedicabCode]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!pedicabCode.trim()) {
      setError('Kode Becak harus diisi!');
      return;
    }

    if (isGojek && !whatsappNumber.trim()) {
      setError('ID Order Gojek harus diisi!');
      return;
    }

    if (!selectedOption) {
      setError('Silahkan pilih jarak perjalanan!');
      return;
    }

    // Validate tariff ID
    const tariffId = parseInt(selectedOption.id);
    if (isNaN(tariffId) || tariffId <= 0) {
      setError('ID tarif tidak valid. Silakan pilih jarak perjalanan lagi.');
      return;
    }

    // Prepare order data for API
    const orderData = {
      becak_code: pedicabCode,
      customer_phone: isGojek ? whatsappNumber : '08123456789', // Default phone if not Gojek
      customer_name: isGojek ? `Gojek-${whatsappNumber}` : `Customer ${pedicabCode}`,
      tariff_id: tariffId,
      notes: isGojek ? `Transport: Gojek Order` : `Transport: Becak`,
      source: orderSource,
      ...(customerPos ? { customer_lat: customerPos.lat, customer_lng: customerPos.lng } : {}),
    };

    try {
      setSubmitting(true);
      setError('');

      console.log('Sending order data:', orderData);

      // Create order via API
      const response = await ordersAPI.createOrder(orderData);

      // Set order in context for payment page
      const distanceOption: DistanceOption = {
        id: selectedOption.id,
        name: selectedOption.name,
        distance: selectedOption.distance,
        price: selectedOption.price,
        destination: selectedOption.destination,
        isSubsidi: selectedOption.isSubsidi,
        isNonTunai: selectedOption.isNonTunai,
      };

      setOrder(pedicabCode, distanceOption, whatsappNumber);

      // Navigate to payment page with order ID
      navigate('/pembayaran', {
        state: {
          orderId: response.order?.id || response.id,
          orderNumber: response.order?.order_number || response.order_number
        }
      });

    } catch (error: any) {
      console.error('Failed to create order:', error);
      console.error('Request data:', orderData);

      if (error.response?.status === 400) {
        const errorMessage = error.response?.data?.error || error.response?.data?.message || 'Data pesanan tidak valid. Silakan cek kembali informasi yang dimasukkan.';
        setError(errorMessage);
      } else if (error.response?.status === 409) {
        setError('Kode kendaraan tidak ditemukan atau tidak tersedia.');
      } else if (error.code === 'ERR_NETWORK') {
        setError('Tidak dapat terhubung ke server. Silakan coba lagi.');
      } else if (error.message && error.message !== 'Failed to fetch') {
        // Handle error message from API response
        setError(error.message);
      } else {
        setError(error.response?.data?.error || error.response?.data?.message || 'Gagal membuat pesanan. Silakan coba lagi.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const pageShell = (children: React.ReactNode) => (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      <FlowSteps steps={['Isi pesanan', 'Pembayaran', 'Selesai']} current={0} className="mb-8" />
      <div className="mb-6">
        <h1 className="text-3xl font-extrabold">Pesan Becak</h1>
        <p className="mt-1 text-muted-foreground">Isi formulir di bawah untuk memesan perjalanan Anda</p>
      </div>
      {children}
    </div>
  );

  if (loading) {
    return pageShell(
      <Card className="p-5 sm:p-6" role="status" aria-label="Memuat data tarif">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="mt-2 h-11 w-full rounded-lg" />
        <Skeleton className="mt-2 h-3 w-3/4" />
        <Skeleton className="mt-8 h-4 w-40" />
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="rounded-xl border p-4">
              <Skeleton className="h-4 w-20" />
              <Skeleton className="mt-2 h-3 w-16" />
              <Skeleton className="mt-4 h-6 w-24" />
            </div>
          ))}
        </div>
        <Skeleton className="mt-8 h-12 w-full rounded-xl" />
        <span className="sr-only">Memuat data tarif...</span>
      </Card>
    );
  }

  return pageShell(
    <form onSubmit={handleSubmit}>
      <Card className="overflow-hidden">
        <div className="space-y-8 p-5 sm:p-6">
          {error && <InlineAlert tone="error" onClose={() => setError('')}>{error}</InlineAlert>}

          {/* Kode becak */}
          <section>
            <div className="mb-3 flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-secondary text-xs font-bold text-primary">1</span>
              <Label htmlFor="pedicabCode" className="text-base font-bold">Kode Becak</Label>
            </div>

            {codeFromQR && (
              <InlineAlert tone="success" className="mb-3 animate-fade-in py-2">
                Kode becak telah terisi otomatis dari QR code
              </InlineAlert>
            )}

            <div className="relative">
              <MapPin className="pointer-events-none absolute left-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted-foreground" />
              <Input
                type="text"
                id="pedicabCode"
                value={pedicabCode}
                onChange={(e) => {
                  setPedicabCode(e.target.value);
                  setError('');
                  setCodeFromQR(false);
                }}
                disabled={submitting}
                className={cn(
                  'h-12 pl-10 pr-10 text-base font-semibold tracking-wide',
                  codeFromQR && 'border-green-300',
                  driverCheckStatus === 'found' && 'border-green-500 bg-green-50/50',
                  driverCheckStatus === 'not_found' && 'border-amber-400 bg-amber-50/50'
                )}
                placeholder="Masukkan kode becak (contoh: DL-123)"
                autoComplete="off"
              />
              {driverCheckStatus === 'loading' && (
                <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground" />
              )}
              {driverCheckStatus === 'found' && (
                <CheckCircle className="absolute right-3 top-1/2 h-5 w-5 -translate-y-1/2 text-green-600" />
              )}
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              Kode becak terdapat pada bagian depan becak atau bisa ditanyakan kepada pengemudi
            </p>

            {/* Driver Status Warning/Info */}
            {driverCheckStatus === 'found' && driverInfo && (
              <InlineAlert tone="success" className="mt-3 animate-fade-in">
                {driverInfo.message}
              </InlineAlert>
            )}
            {driverCheckStatus === 'found' && (
              <Link
                to={`/booking?code=${encodeURIComponent(pedicabCode)}&src=${encodeURIComponent(orderSource)}`}
                className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
              >
                Mau harga sesuai jarak tujuan? Pesan per km dengan becak ini
                <ArrowRight className="h-4 w-4" />
              </Link>
            )}

            {driverCheckStatus === 'not_found' && driverInfo && (
              <InlineAlert tone="warning" className="mt-3" icon={<AlertCircle className="h-5 w-5 text-amber-600" />}>
                <p className="font-semibold">Peringatan: Driver Belum Terdaftar</p>
                <p className="mt-0.5 text-xs font-normal">
                  Kode becak <strong>{pedicabCode}</strong> belum ada di sistem kami. Anda tetap bisa melanjutkan pesanan, namun data driver akan diproses secara manual oleh admin.
                </p>
              </InlineAlert>
            )}
          </section>

          {/* Manual Gojek Toggle removed as requested - now triggered by specific tariff selection */}

          {/* Pilih jarak */}
          <section>
            <div className="mb-3 flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-secondary text-xs font-bold text-primary">2</span>
              <h3 className="text-base font-bold">Pilih Jarak Perjalanan</h3>
            </div>
            {tariffs.length === 0 ? (
              <div className="rounded-xl border border-dashed">
                <EmptyState compact icon={<Route />} title="Tidak ada tarif yang tersedia saat ini" />
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Pilih jarak perjalanan">
                {tariffs.map((option) => {
                  const selected = selectedOption?.id === option.id;
                  return (
                    <button
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      key={option.id}
                      disabled={submitting}
                      onClick={() => {
                        if (!submitting) {
                          setSelectedOption(option);
                          setError('');
                        }
                      }}
                      className={cn(
                        'relative flex flex-col rounded-xl border-2 p-4 text-left transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50',
                        selected ? 'border-primary bg-secondary/70 shadow-lift' : 'border-border bg-card hover:border-green-300 hover:bg-muted/40'
                      )}
                    >
                      <span className="flex items-start justify-between gap-2">
                        <span className="font-bold">{option.name}</span>
                        <span
                          className={cn(
                            'flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors',
                            selected ? 'border-primary bg-primary text-white' : 'border-input'
                          )}
                          aria-hidden
                        >
                          {selected && <Check className="h-3 w-3" strokeWidth={3} />}
                        </span>
                      </span>
                      <span className="mt-0.5 text-sm text-muted-foreground">{option.distance}</span>
                      <span className="tabular mt-3 text-xl font-extrabold">Rp {option.price.toLocaleString('id-ID')}</span>
                      {option.destination && (
                        <span className="mt-1 text-xs text-muted-foreground">* {option.destination}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {isGojek && (
            <section className="animate-fade-in">
              <Label htmlFor="whatsappNumber" className="mb-2 block text-base font-bold">ID Order Gojek</Label>
              <div className="relative">
                <Phone className="pointer-events-none absolute left-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="text"
                  id="whatsappNumber"
                  value={whatsappNumber}
                  onChange={(e) => {
                    setWhatsappNumber(e.target.value);
                    setError('');
                  }}
                  disabled={submitting}
                  className="h-12 pl-10"
                  placeholder="tempel nomor order gojekmu disini"
                />
              </div>
            </section>
          )}
        </div>

        {/* Ringkasan + tombol (menempel di bawah layar HP) */}
        <div className="sticky bottom-0 flex items-center gap-4 border-t bg-card/95 p-4 backdrop-blur sm:p-5">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-muted-foreground">{selectedOption ? selectedOption.name : 'Belum memilih jarak'}</p>
            <p className="tabular truncate text-lg font-extrabold">
              {selectedOption ? `Rp ${selectedOption.price.toLocaleString('id-ID')}` : '—'}
            </p>
          </div>
          <Button type="submit" size="lg" loading={submitting} className="shrink-0">
            {submitting ? 'Membuat Pesanan...' : 'Lanjutkan ke Pembayaran'}
          </Button>
        </div>
      </Card>
    </form>
  );
};

export default OrderPage;
