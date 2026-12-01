import React, { useState, useRef, useEffect } from 'react';
import { Navigate, useNavigate, useLocation } from 'react-router-dom';
import { CheckCircle, Download, Share2, Camera, Scan, QrCode, Banknote, Home, ArrowLeft, Lightbulb, BadgeCheck } from 'lucide-react';
import Confetti from 'react-confetti';
import { useOrder } from '../context/OrderContext';
import { ordersAPI } from '../services/api';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { FlowSteps } from '@/components/common/FlowSteps';
import { cn } from '@/lib/utils';

const Row: React.FC<{ label: string; children: React.ReactNode; className?: string }> = ({ label, children, className }) => (
  <div className={cn('flex items-start justify-between gap-4 py-2.5', className)}>
    <dt className="text-sm text-muted-foreground">{label}</dt>
    <dd className="text-right text-sm font-semibold">{children}</dd>
  </div>
);

const PaymentPage: React.FC = () => {
  const { currentOrder, clearCurrentOrder } = useOrder();
  const [paymentStatus, setPaymentStatus] = useState<'pending' | 'processing' | 'success'>('pending');
  const [showConfetti, setShowConfetti] = useState(true);
  const [paymentMethod, setPaymentMethod] = useState<'qris' | 'cash'>('qris');
  const [isScanning, setIsScanning] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const receiptRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  // Transaction ID dibuat sekali saja agar tidak berubah tiap render
  const [transactionId] = useState(() => `TXN-${Date.now().toString().slice(-8)}`);

  // Get order ID from navigation state
  const orderId = location.state?.orderId;
  const orderNumber = location.state?.orderNumber;

  // Set default payment method based on tariff settings
  useEffect(() => {
    if (currentOrder && currentOrder.distanceOption.isNonTunai === false) {
      setPaymentMethod('cash');
    }
  }, [currentOrder]);

  if (!currentOrder) {
    return <Navigate to="/pesan" replace />;
  }

  const handlePayment = async () => {
    // If orderId exists, call the API to update status in backend
    if (orderId) {
      try {
        await ordersAPI.confirmOrderPaymentPublic(orderId.toString());
      } catch (err) {
        console.error('Error confirming payment:', err);
      }
    }

    if (currentOrder?.distanceOption.isSubsidi) {
      setPaymentStatus('success');
      return;
    }

    setPaymentStatus('processing');

    setTimeout(() => {
      setPaymentStatus('success');
      // Order already created, just show success
    }, 2000);
  };

  const handleScanClick = () => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setIsScanning(true);
      // Simulate scanning process
      setTimeout(() => {
        setIsScanning(false);
        handlePayment();
      }, 3000);
    }
  };

  const handleBackToHome = () => {
    clearCurrentOrder();
    navigate('/');
  };

  const handleDownloadReceipt = async () => {
    if (!receiptRef.current) return;

    try {
      // In a real app, you would use a library like html2canvas
      // For now, we'll just show an alert
      alert('Fitur download bukti pembayaran akan segera tersedia!');
    } catch (error) {
      console.error('Failed to download receipt:', error);
    }
  };

  const handleShareReceipt = () => {
    if (navigator.share) {
      navigator.share({
        title: 'Bukti Pembayaran BecakJogja',
        text: `Pembayaran berhasil untuk pesanan ${orderNumber}`,
        url: window.location.href,
      });
    } else {
      // Fallback: copy to clipboard
      navigator.clipboard.writeText(`Bukti Pembayaran BecakJogja - Order: ${orderNumber}`);
      alert('Link bukti pembayaran telah disalin ke clipboard!');
    }
  };

  const price = `Rp ${currentOrder.distanceOption.price.toLocaleString('id-ID')}`;
  const isSubsidi = !!currentOrder.distanceOption.isSubsidi;

  const methodOption = (value: 'qris' | 'cash', icon: React.ReactNode, title: string, desc: string) => {
    const selected = paymentMethod === value;
    return (
      <label
        htmlFor={value}
        className={cn(
          'flex cursor-pointer items-center gap-3 rounded-xl border-2 p-4 transition-colors',
          selected ? 'border-primary bg-secondary/70' : 'border-border hover:bg-muted/40'
        )}
      >
        <input
          id={value}
          type="radio"
          name="payment-method"
          checked={selected}
          onChange={() => setPaymentMethod(value)}
          className="sr-only"
        />
        <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-lg', selected ? 'bg-primary text-white' : 'bg-muted text-muted-foreground')}>
          {icon}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold">{title}</span>
          <span className="block text-xs text-muted-foreground">{desc}</span>
        </span>
        <span className={cn('h-5 w-5 shrink-0 rounded-full border-2', selected ? 'border-[6px] border-primary' : 'border-input')} aria-hidden />
      </label>
    );
  };

  return (
    <div className="relative mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      {isSubsidi && showConfetti && (
        <div className="pointer-events-none fixed inset-0 z-50">
          <Confetti
            width={window.innerWidth}
            height={window.innerHeight}
            recycle={false}
            numberOfPieces={400}
            onConfettiComplete={() => setShowConfetti(false)}
          />
        </div>
      )}

      <FlowSteps steps={['Isi pesanan', 'Pembayaran', 'Selesai']} current={paymentStatus === 'success' ? 2 : 1} className="mb-8" />

      {paymentStatus !== 'success' && (
        <div className="mb-6">
          <h1 className="text-3xl font-extrabold">Pembayaran</h1>
          <p className="mt-1 text-muted-foreground">
            {isSubsidi
              ? 'Biaya perjalanan ini di dukung oleh Dinas Perhubungan DIY'
              : 'Selesaikan pembayaran untuk pesanan Anda'}
          </p>
        </div>
      )}

      {paymentStatus !== 'success' && (
        <div className="grid gap-6 md:grid-cols-[1fr_1.1fr]">
          {/* Rincian */}
          <Card className="h-fit overflow-hidden">
            <div className="relative bg-primary px-5 py-5 text-primary-foreground">
              <div className="bg-weave pointer-events-none absolute inset-0 opacity-60" aria-hidden />
              <div className="relative">
                <p className="text-xs font-medium text-white/75">Total Pembayaran</p>
                <p className="tabular text-3xl font-extrabold">{price}</p>
                {orderNumber && <p className="mt-1 text-xs text-white/75">No. {orderNumber}</p>}
              </div>
            </div>
            <dl className="divide-y px-5 py-2">
              <Row label="Status Pesanan">
                <Badge variant="warning">Menunggu Pembayaran</Badge>
              </Row>
              <Row label="Kode Kendaraan">
                <span className="font-mono">{currentOrder.pedicabCode}</span>
              </Row>
              <Row label="Nomor WhatsApp">{currentOrder.whatsappNumber || '-'}</Row>
              <Row label="Jenis Transportasi">{currentOrder.pedicabCode.startsWith('DL') ? 'Delman' : 'Becak Listrik'}</Row>
              <Row label="Paket Perjalanan">{currentOrder.distanceOption.name}</Row>
              <Row label="Jarak Tempuh">{currentOrder.distanceOption.distance}</Row>
              {currentOrder.distanceOption.destination && (
                <Row label="Destinasi">{currentOrder.distanceOption.destination}</Row>
              )}
              <Row label="Lokasi Penjemputan">Malioboro Mall</Row>
              <Row label="Tanggal Pesanan">
                {currentOrder.timestamp.toLocaleDateString('id-ID', {
                  weekday: 'long',
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric'
                })}
              </Row>
              <Row label="Waktu Pesanan">
                {currentOrder.timestamp.toLocaleTimeString('id-ID', {
                  hour: '2-digit',
                  minute: '2-digit'
                })}
              </Row>
              <Row label="Estimasi Waktu">15-30 menit</Row>
              <Row label="Metode Pembayaran">
                {currentOrder.distanceOption.isNonTunai === false ? 'Tunai (Bayar di Tempat)' : 'QRIS (E-Wallet)'}
              </Row>
            </dl>
          </Card>

          {/* Informasi pembayaran */}
          <div className="space-y-4">
            <h2 className="text-lg font-bold">Informasi Pembayaran</h2>

            {isSubsidi ? (
              <Card className="border-green-200 bg-green-50 p-6 text-center">
                <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-white text-green-600 shadow-soft">
                  <BadgeCheck className="h-8 w-8" />
                </div>
                <h3 className="text-lg font-bold text-green-900">Subsidi Dishub</h3>
                <p className="mt-1 font-medium text-green-800">
                  Selamat paket perjalanan anda telah di bayarkan oleh dishub
                </p>
              </Card>
            ) : (
              <>
                <div className="grid gap-3">
                  {currentOrder.distanceOption.isNonTunai !== false &&
                    methodOption('qris', <QrCode className="h-5 w-5" />, 'QRIS', 'OVO, GoPay, Dana, LinkAja, dll')}
                  {methodOption('cash', <Banknote className="h-5 w-5" />, 'Tunai', 'Bayar di tempat')}
                </div>

                {paymentMethod === 'qris' && (
                  <Card className="p-5">
                    <div className="text-center">
                      <h3 className="font-bold">Instruksi Pembayaran QRIS</h3>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Scan kode QRIS yang ada pada driver untuk melakukan pembayaran otomatis.
                      </p>

                      <input
                        type="file"
                        ref={fileInputRef}
                        onChange={handleFileChange}
                        accept="image/*"
                        capture="environment"
                        className="hidden"
                      />

                      {!isScanning ? (
                        <Button onClick={handleScanClick} size="lg" className="mt-4 rounded-full">
                          <Camera />
                          Buka Kamera & Scan QRIS
                        </Button>
                      ) : (
                        <div className="relative mx-auto mt-4 flex h-48 w-48 items-center justify-center overflow-hidden rounded-2xl bg-brand-deep">
                          <div className="z-10 flex flex-col items-center text-white">
                            <Scan size={48} className="mb-2 animate-pulse" />
                            <span className="font-mono text-xs">Menganalisa QR...</span>
                          </div>
                          {/* Scanning line animation */}
                          <div className="animate-scan-line left-0 right-0 h-1 bg-green-400 shadow-[0_0_10px_#4ade80]"></div>
                        </div>
                      )}

                      <p className="mt-4 text-xs italic text-muted-foreground">
                        Atau ikuti instruksi manual di bawah jika scan otomatis bermasalah
                      </p>
                    </div>

                    <div className="mt-5 flex gap-4 rounded-xl bg-muted/60 p-4">
                      <div className="relative hidden h-24 w-24 shrink-0 items-center justify-center rounded-lg border bg-white p-2 opacity-60 sm:flex">
                        <img src="/image/mockup-qr.png" alt="QR Code Pembayaran" className="h-full w-full object-contain" />
                        <div className="absolute inset-0 flex items-center justify-center bg-white/60">
                          <span className="text-[9px] font-bold uppercase text-muted-foreground">QR Statis Driver</span>
                        </div>
                      </div>
                      <div>
                        <h4 className="text-sm font-bold">Instruksi Manual</h4>
                        <ol className="mt-1.5 space-y-1 text-xs text-muted-foreground">
                          <li>1. Buka aplikasi e-wallet (OVO, GoPay, Dana, dll)</li>
                          <li>2. Pilih menu "Scan QR"</li>
                          <li>3. Arahkan ke QR code driver</li>
                          <li>4. Masukkan jumlah: <strong className="text-foreground">{price}</strong></li>
                        </ol>
                      </div>
                    </div>
                  </Card>
                )}

                {paymentMethod === 'cash' && (
                  <Card className="p-5">
                    <h3 className="font-bold">Pembayaran Tunai</h3>
                    <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
                      <li className="flex gap-2"><CheckCircle className="mt-0.5 h-4 w-4 shrink-0 text-primary" />Pembayaran dilakukan langsung kepada driver saat perjalanan dimulai</li>
                      <li className="flex gap-2"><CheckCircle className="mt-0.5 h-4 w-4 shrink-0 text-primary" /><span>Siapkan uang tunai sebesar: <strong className="text-foreground">{price}</strong></span></li>
                      <li className="flex gap-2"><CheckCircle className="mt-0.5 h-4 w-4 shrink-0 text-primary" />Pastikan uang yang disiapkan dalam kondisi baik dan tidak rusak</li>
                      <li className="flex gap-2"><CheckCircle className="mt-0.5 h-4 w-4 shrink-0 text-primary" />Driver akan memberikan struk pembayaran setelah pembayaran diterima</li>
                    </ul>
                    <p className="mt-4 flex items-center gap-2 rounded-lg bg-brand-yellow-soft px-3 py-2 text-xs font-medium text-amber-900">
                      <Lightbulb className="h-4 w-4 shrink-0" />
                      Tips: Siapkan uang pas untuk memudahkan transaksi
                    </p>
                  </Card>
                )}
              </>
            )}

            {paymentStatus === 'pending' && (
              <div className="grid grid-cols-[auto_1fr] gap-3 pt-2">
                <Button variant="outline" size="lg" onClick={() => navigate('/pesan')}>
                  <ArrowLeft />
                  Kembali
                </Button>
                <Button size="lg" onClick={handlePayment}>
                  {isSubsidi ? 'Konfirmasi Pesanan' : 'Bayar Sekarang'}
                </Button>
              </div>
            )}

            {paymentStatus === 'processing' && (
              <Card className="flex items-center gap-4 p-5" role="status">
                <span className="relative flex h-10 w-10 shrink-0 items-center justify-center">
                  <span className="absolute inset-0 animate-ping rounded-full bg-green-200 opacity-60" />
                  <span className="relative h-10 w-10 animate-spin rounded-full border-4 border-secondary border-t-primary" />
                </span>
                <div>
                  <p className="font-bold">Memproses pembayaran...</p>
                  <p className="text-sm text-muted-foreground">Mohon tunggu sebentar.</p>
                </div>
              </Card>
            )}
          </div>
        </div>
      )}

      {paymentStatus === 'success' && (
        <div className="mx-auto max-w-xl animate-fade-up">
          {/* Success Header */}
          <div className="mb-8 text-center">
            <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-secondary text-primary ring-8 ring-secondary/50">
              <CheckCircle className="h-10 w-10" />
            </div>
            <h1 className="text-3xl font-extrabold">Pembayaran Berhasil!</h1>
            <p className="mt-2 text-muted-foreground">
              Pesanan Anda telah berhasil dibuat dan pembayaran telah diterima.
            </p>
          </div>

          {/* Bukti Pembayaran */}
          <div ref={receiptRef}>
            <Card className="overflow-hidden">
              <div className="border-b border-dashed px-6 py-5 text-center">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">Bukti Pembayaran</p>
                <p className="tabular mt-2 text-3xl font-extrabold">{price}</p>
                <Badge variant="success" className="mt-2">Pembayaran Berhasil</Badge>
              </div>
              <dl className="divide-y px-6 py-2">
                <Row label="Nomor Pesanan"><span className="text-primary">{orderNumber}</span></Row>
                <Row label="Tanggal Pembayaran">
                  {new Date().toLocaleDateString('id-ID', {
                    weekday: 'long',
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric'
                  })}
                </Row>
                <Row label="Waktu Pembayaran">
                  {new Date().toLocaleTimeString('id-ID', {
                    hour: '2-digit',
                    minute: '2-digit'
                  })}
                </Row>
                <Row label="Metode Pembayaran">{paymentMethod === 'qris' ? 'QRIS' : 'Tunai'}</Row>
                <Row label="Kode Kendaraan"><span className="font-mono">{currentOrder.pedicabCode}</span></Row>
                <Row label="Paket Perjalanan">{currentOrder.distanceOption.name}</Row>
                <Row label="Jarak Tempuh">{currentOrder.distanceOption.distance}</Row>
                <Row label="Lokasi Penjemputan">Malioboro Mall</Row>
                <Row label="Transaction ID">
                  <span className="rounded bg-muted px-2 py-0.5 font-mono text-xs">{transactionId}</span>
                </Row>
              </dl>
              <div className="grid grid-cols-2 gap-3 border-t bg-muted/40 p-4">
                <Button variant="outline" onClick={handleDownloadReceipt}>
                  <Download />
                  Download Bukti
                </Button>
                <Button variant="outline" onClick={handleShareReceipt}>
                  <Share2 />
                  Bagikan
                </Button>
              </div>
            </Card>
          </div>

          {/* Next Steps (Hidden temporarily)
          <div>
            <h4>Langkah Selanjutnya:</h4>
            <p>• Driver akan menghubungi Anda dalam 5-10 menit</p>
            <p>• Pastikan nomor WhatsApp aktif untuk komunikasi</p>
            <p>• Siapkan diri di lokasi penjemputan (Malioboro Mall)</p>
            <p>• Simpan bukti pembayaran ini untuk referensi</p>
          </div>
          */}

          {/* Contact Info */}
          <div className="mt-6 rounded-xl border bg-card p-5 text-center text-sm text-muted-foreground">
            <p className="font-semibold text-foreground">Layanan ini didukung oleh PT. Terus Melayani Bangsa</p>
            <p className="mt-1">Email: admin@tembang.com</p>
          </div>

          <div className="mt-6 text-center">
            <Button size="lg" onClick={handleBackToHome}>
              <Home />
              Kembali ke Beranda
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

export default PaymentPage;
