// DriverDashboard.tsx - Panel pengayuh (mobile-first)
import React, { useState, useEffect, useRef } from 'react';
import { Routes, Route, Link, useNavigate } from 'react-router-dom';
import {
  List, User, Clock, AlertCircle, CheckCircle, X, DollarSign, Wallet, TrendingUp,
  CreditCard, ArrowDownLeft, Target, Award, RotateCw, Phone, Navigation, Inbox,
  Bell, ArrowRight, History, Bike,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useOrder } from '../context/OrderContext';
import { driverAPI, authAPI } from '../services/api';
import { DashboardLayout, type DashboardNavItem } from '@/components/layout/DashboardLayout';
import { PageContainer, PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { EmptyState, ErrorState, InlineAlert } from '@/components/common/States';
import { CardListSkeleton, DetailSkeleton, StatGridSkeleton } from '@/components/common/Skeletons';
import { SimplePagination } from '@/components/common/Pagination';
import { Button } from '@/components/ui/button';
import { Badge, type BadgeProps } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Input, Label, Select } from '@/components/ui/input';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

const playNotificationSound = () => {
  try {
    const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();

    // Fungsi untuk memainkan satu "burst" (2 kali bunyi bip keras)
    const playBurst = (startTime: number) => {
      const oscillator = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();

      oscillator.connect(gainNode);
      gainNode.connect(audioCtx.destination);

      // Square wave jauh lebih keras dan nyaring, cocok untuk di jalan/HP
      oscillator.type = 'square';

      const volume = 1.0; // Volume maksimal

      // Bip pertama
      oscillator.frequency.setValueAtTime(800, startTime);
      gainNode.gain.setValueAtTime(0, startTime);
      gainNode.gain.linearRampToValueAtTime(volume, startTime + 0.02);
      gainNode.gain.setValueAtTime(volume, startTime + 0.15);
      gainNode.gain.linearRampToValueAtTime(0, startTime + 0.2);

      // Bip kedua (nada lebih tinggi)
      oscillator.frequency.setValueAtTime(1000, startTime + 0.25);
      gainNode.gain.setValueAtTime(0, startTime + 0.25);
      gainNode.gain.linearRampToValueAtTime(volume, startTime + 0.27);
      gainNode.gain.setValueAtTime(volume, startTime + 0.4);
      gainNode.gain.linearRampToValueAtTime(0, startTime + 0.45);

      oscillator.start(startTime);
      oscillator.stop(startTime + 0.5);
    };

    // Mainkan alarm berulang-ulang (4 kali burst) agar mirip nada dering telepon
    const now = audioCtx.currentTime;
    playBurst(now);          // Detik 0
    playBurst(now + 0.8);    // Detik 0.8
    playBurst(now + 1.6);    // Detik 1.6
    playBurst(now + 2.4);    // Detik 2.4

  } catch (e) {
    console.warn('AudioContext not supported or blocked', e);
  }
};

const playSuccessSound = () => {
  try {
    const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();

    // Suara "Cring" / Koin emas seperti saat mendapatkan uang
    const playCoin = (freq: number, startTime: number) => {
      const oscillator = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();

      oscillator.connect(gainNode);
      gainNode.connect(audioCtx.destination);

      oscillator.type = 'sine';

      oscillator.frequency.setValueAtTime(freq, startTime);

      gainNode.gain.setValueAtTime(0, startTime);
      gainNode.gain.linearRampToValueAtTime(0.5, startTime + 0.05);
      gainNode.gain.exponentialRampToValueAtTime(0.01, startTime + 0.5);

      oscillator.start(startTime);
      oscillator.stop(startTime + 0.5);
    };

    const now = audioCtx.currentTime;
    // Mainkan nada rendah cepat lalu nada tinggi (mirip "Ka-Ching!")
    playCoin(987.77, now);         // Nada B5
    playCoin(1318.51, now + 0.1);  // Nada E6
  } catch (e) {
    console.warn('AudioContext not supported or blocked', e);
  }
};

/* ------------------------------------------------------------------ */
/* Komponen tampilan kecil                                             */
/* ------------------------------------------------------------------ */

/** Rute jemput → tujuan dengan garis penghubung */
const RouteLine: React.FC<{ pickup?: string; drop?: string }> = ({ pickup, drop }) => (
  <div className="relative space-y-3 pl-6">
    <span className="absolute left-[7px] top-2 bottom-2 w-px border-l-2 border-dashed border-border" aria-hidden />
    <div className="relative">
      <span className="absolute -left-6 top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-primary ring-4 ring-secondary" aria-hidden>
        <span className="h-1.5 w-1.5 rounded-full bg-white" />
      </span>
      <p className="text-xs font-medium text-muted-foreground">Titik Jemput</p>
      <p className="text-sm font-semibold leading-snug">{pickup || 'Belum ditentukan'}</p>
    </div>
    <div className="relative">
      <span className="absolute -left-6 top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-brand-yellow ring-4 ring-brand-yellow-soft" aria-hidden>
        <span className="h-1.5 w-1.5 rounded-full bg-brand-deep" />
      </span>
      <p className="text-xs font-medium text-muted-foreground">Tujuan</p>
      <p className="text-sm font-semibold leading-snug">{drop || 'Belum ditentukan'}</p>
    </div>
  </div>
);

const CustomerLine: React.FC<{ name?: string; phone?: string }> = ({ name, phone }) => (
  <div className="flex items-center justify-between gap-3 rounded-lg bg-muted/60 px-3 py-2.5">
    <div className="flex min-w-0 items-center gap-2.5">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-card text-muted-foreground">
        <User className="h-4 w-4" />
      </span>
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold">{name || 'Pelanggan'}</p>
        <p className="truncate text-xs text-muted-foreground">{phone || 'N/A'}</p>
      </div>
    </div>
    {phone && (
      <Button asChild variant="outline" size="icon-sm" aria-label={`Telepon ${name || 'pelanggan'}`}>
        <a href={`tel:${phone}`}>
          <Phone />
        </a>
      </Button>
    )}
  </div>
);

const WITHDRAWAL_STATUS: Record<string, { label: string; variant: BadgeProps['variant'] }> = {
  pending: { label: 'Menunggu', variant: 'warning' },
  approved: { label: 'Disetujui', variant: 'info' },
  completed: { label: 'Selesai', variant: 'success' },
  rejected: { label: 'Ditolak', variant: 'danger' },
};

const WithdrawalStatusBadge: React.FC<{ status?: string }> = ({ status }) => {
  const s = WITHDRAWAL_STATUS[status || ''] ?? { label: status || '-', variant: 'neutral' as const };
  return <Badge variant={s.variant} className="capitalize">{s.label}</Badge>;
};

/* ------------------------------------------------------------------ */
/* Beranda pengayuh                                                    */
/* ------------------------------------------------------------------ */

const DriverHome: React.FC = () => {
  const { orders, cancelOrder } = useOrder();
  const { user } = useAuth();
  const [isOnline, setIsOnline] = useState(true);
  const [driverId, setDriverId] = useState<string>('1');

  console.log('Auth user data:', user);
  console.log('Driver ID being used:', driverId);

  // New state for real API data
  const [driverOrders, setDriverOrders] = useState<any[]>([]);
  const [driverEarnings, setDriverEarnings] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  // Skeleton hanya untuk muatan pertama; refresh berikutnya tidak mengosongkan layar
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState('');

  // Helper function for currency formatting
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0
    }).format(amount);
  };

  // New state for accept order improvements
  const [acceptingOrderId, setAcceptingOrderId] = useState<string | null>(null);
  const [showAcceptConfirmation, setShowAcceptConfirmation] = useState<string | null>(null);
  const [completingOrderId, setCompletingOrderId] = useState<string | null>(null);
  const [showCompleteConfirmation, setShowCompleteConfirmation] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState('');
  const [showNewOrderNotification, setShowNewOrderNotification] = useState(false);
  const [updatingOnlineStatus, setUpdatingOnlineStatus] = useState(false);
  const [historyPage, setHistoryPage] = useState(1);
  const notifiedOrderIds = useRef<Set<string>>(new Set());

  // Fetch online status only
  const fetchOnlineStatus = async () => {
    try {
      const locationResponse = await driverAPI.getOnlineStatus();
      const currentStatus = locationResponse.is_online || false;

      // Force online if offline
      if (!currentStatus) {
        await driverAPI.setOnlineStatus(true);
      }
      setIsOnline(true);
    } catch (error) {
      console.log('Could not fetch online status:', error);
      // Tetap anggap online meskipun gagal fetch
      setIsOnline(true);
    }
  };

  // Fetch driver data from API
  const fetchDriverData = async () => {
    try {
      setLoading(true);
      setError('');

      // Debug: Check token
      const token = localStorage.getItem('authToken');
      console.log('Current auth token:', token ? 'Token exists' : 'No token');
      console.log('User data:', user);

      console.log('Using driver ID:', driverId);

      // Fetch online status first
      await fetchOnlineStatus();

      console.log('Fetching driver orders...');
      // Fetch orders for logged-in driver
      const ordersResponse = await driverAPI.getDriverOrders();
      console.log('Orders response:', ordersResponse);
      console.log('Orders array:', ordersResponse.orders);
      console.log('First order (if exists):', ordersResponse.orders?.[0]);
      setDriverOrders(ordersResponse.orders || []);

      console.log('Fetching driver earnings...');
      // Fetch earnings
      const earningsResponse = await driverAPI.getDriverEarnings();
      console.log('Earnings response:', earningsResponse);
      setDriverEarnings(earningsResponse.earnings || null);

    } catch (error: any) {
      console.error('Failed to fetch driver data:', error);
      console.error('Error details:', {
        message: error.message,
        status: error.response?.status,
        data: error.response?.data,
        config: error.config
      });
      setError(`Gagal memuat data driver: ${error.message || 'Silakan coba lagi.'}`);

      // Try fallback to direct driver ID if auth fails
      try {
        console.log('Trying fallback with driver ID...');
        const fallbackResponse = await driverAPI.getOrdersByDriverID(driverId);
        console.log('Fallback response:', fallbackResponse);
        setDriverOrders(fallbackResponse.orders || []);
        setDriverEarnings(null);
        setError(''); // Clear error if fallback works
      } catch (fallbackError) {
        console.error('Fallback also failed:', fallbackError);

        // Final fallback to mock data for development
        const pendingOrders = orders.filter(order => order.status === 'pending');
        const myActiveOrders = orders.filter(
          order => order.status === 'accepted' && order.driverId === driverId
        );
        const completedOrders = orders.filter(
          order => order.status === 'completed' && order.driverId === driverId
        );

        setDriverOrders([...pendingOrders, ...myActiveOrders, ...completedOrders]);
        setDriverEarnings(null); // Set to null for fallback
      }
    } finally {
      setLoading(false);
      setHasLoaded(true);
    }
  };

  // Update driver ID when user data changes
  useEffect(() => {
    const updateDriverId = async () => {
      // First try to get from user data
      if ((user as any)?.driver_id) {
        setDriverId((user as any).driver_id.toString());
        return;
      }

      // If no driver_id in user data, try profile API
      if (user?.role === 'driver') {
        try {
          const profileResponse = await authAPI.getProfile();
          if (profileResponse.user?.driver_id) {
            setDriverId(profileResponse.user.driver_id.toString());
            console.log('Driver ID updated from profile:', profileResponse.user.driver_id);
            return;
          }
        } catch (error) {
          console.error('Failed to get profile:', error);
        }
      }

      // Fallback to user ID or hardcoded
      setDriverId(user?.id?.toString() || '1');
    };

    updateDriverId();
  }, [user]);

  // Load data on component mount
  useEffect(() => {
    fetchDriverData();
  }, []);

  // Auto refresh online status and orders every 10 seconds (silent poll)
  useEffect(() => {
    const silentPoll = async () => {
      try {
        await fetchOnlineStatus();

        // Hanya ambil order terbaru jika driver berstatus Online
        if (isOnline) {
          const ordersResponse = await driverAPI.getDriverOrders();
          if (ordersResponse.orders) {
            setDriverOrders(ordersResponse.orders);
          }
        }
      } catch (error) {
        console.error('Silent poll failed:', error);
      }
    };

    const interval = setInterval(silentPoll, 10000); // Polling setiap 10 detik

    return () => clearInterval(interval);
  }, [isOnline]);

  // Filter orders by status
  const pendingOrders = driverOrders.filter(order => order.status === 'pending');
  const myActiveOrders = driverOrders.filter(order => order.status === 'accepted');
  const completedOrders = driverOrders.filter(order => order.status === 'completed');

  // Pagination for history
  const historyItemsPerPage = 5;
  const historyTotalPages = Math.ceil(completedOrders.length / historyItemsPerPage);
  const paginatedHistory = completedOrders.slice(
    (historyPage - 1) * historyItemsPerPage,
    historyPage * historyItemsPerPage
  );

  // Show notification when new orders arrive
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;

    if (pendingOrders.length > 0 && isOnline) {
      setShowNewOrderNotification(true);
      // Auto hide after 5 seconds
      timer = setTimeout(() => setShowNewOrderNotification(false), 5000);

        // Find orders that haven't been notified yet
        const newOrders = pendingOrders.filter(order => !notifiedOrderIds.current.has(order.id));

        if (newOrders.length > 0) {
          // Play sound for new order
          playNotificationSound();

          try {
            if ('Notification' in window && window.Notification && Notification.permission === 'granted') {
              // Send notification for the first new order
              const latestOrder = newOrders[0];
              const notification = new Notification('Pesanan Baru Masuk!', {
                body: `Titik Jemput: ${latestOrder.pickup_location || 'Belum ditentukan'}`,
                icon: '/favicon.ico', // You can replace this with your app's icon URL
                vibrate: [200, 100, 200]
              } as NotificationOptions & { vibrate?: number[] });

              // Open the window if the notification is clicked
              notification.onclick = () => {
                window.focus();
                notification.close();
              };
            }
          } catch (e) {
            console.warn('Browser does not fully support Notification API', e);
          }

          // Mark these orders as notified
          newOrders.forEach(order => notifiedOrderIds.current.add(order.id));
        }
    }

    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [pendingOrders.length, isOnline]);

  console.log('Filtered orders:', {
    total: driverOrders.length,
    pending: pendingOrders.length,
    active: myActiveOrders.length,
    completed: completedOrders.length
  });

  const totalEarnings = driverEarnings?.total_earnings || completedOrders.reduce(
    (sum, order) => sum + (order.price || order.distanceOption?.price || 0),
    0
  );

  const handleAcceptOrder = async (orderId: string) => {
    try {
      setAcceptingOrderId(orderId);
      setError('');
      setSuccessMessage('');

      console.log('Accepting order:', orderId);
      await driverAPI.acceptOrder(orderId);

      // Show success message
      setSuccessMessage('Pesanan berhasil diterima!');

      // Refresh orders after accepting
      await fetchDriverData();

      // Clear success message after 3 seconds
      setTimeout(() => setSuccessMessage(''), 3000);

    } catch (error: any) {
      console.error('Failed to accept order:', error);

      // More specific error messages
      if (error.response?.status === 409) {
        setError('Pesanan sudah diterima driver lain.');
      } else if (error.response?.status === 404) {
        setError('Pesanan tidak ditemukan.');
      } else if (error.code === 'ERR_NETWORK') {
        setError('Tidak dapat terhubung ke server. Silakan coba lagi.');
      } else {
        setError(error.response?.data?.message || 'Gagal menerima pesanan. Silakan coba lagi.');
      }
    } finally {
      setAcceptingOrderId(null);
      setShowAcceptConfirmation(null);
    }
  };

  const handleAcceptConfirmation = (orderId: string) => {
    setShowAcceptConfirmation(orderId);
  };

  const handleCancelAccept = () => {
    setShowAcceptConfirmation(null);
  };

  const handleCompleteConfirmation = (orderId: string) => {
    setShowCompleteConfirmation(orderId);
  };

  const handleCancelComplete = () => {
    setShowCompleteConfirmation(null);
  };

  const handleCompleteOrder = async (orderId: string) => {
    try {
      setCompletingOrderId(orderId);
      await driverAPI.completeOrder(orderId);
      setSuccessMessage('Pesanan berhasil diselesaikan!');
      playSuccessSound(); // Mainkan suara "cring" saat sukses
      // Refresh orders and earnings after completing
      await fetchDriverData();
      setTimeout(() => setSuccessMessage(''), 3000);
    } catch (error: any) {
      console.error('Failed to complete order:', error);
      setError('Gagal menyelesaikan pesanan. Silakan coba lagi.');
    } finally {
      setCompletingOrderId(null);
      setShowCompleteConfirmation(null);
    }
  };

  const handleCancelOrder = (orderId: string) => {
    cancelOrder(orderId);
  };

  const toggleOnlineStatus = async () => {
    try {
      setUpdatingOnlineStatus(true);
      const newStatus = !isOnline;
      await driverAPI.setOnlineStatus(newStatus);
      setIsOnline(newStatus);
      setSuccessMessage(`Status berhasil diubah menjadi ${newStatus ? 'Online' : 'Offline'}`);

      // Request notification permission if going online (user gesture)
      if (newStatus === true) {
        try {
          if ('Notification' in window && window.Notification && Notification.permission !== 'granted' && Notification.permission !== 'denied') {
            Notification.requestPermission().catch(e => console.warn('Notification permission error', e));
          }
        } catch (e) {
          console.warn('Could not request notification permission', e);
        }
      }

      // Auto clear success message after 3 seconds
      setTimeout(() => {
        setSuccessMessage('');
      }, 3000);
    } catch (error: any) {
      console.error('Failed to update online status:', error);
      setError('Gagal mengubah status online. Silakan coba lagi.');
    } finally {
      setUpdatingOnlineStatus(false);
    }
  };
  // Status selalu Online (dipaksa oleh fetchOnlineStatus); toggle disimpan untuk dipakai lagi nanti.
  void toggleOnlineStatus;
  void updatingOnlineStatus;

  const firstName = (user?.name || user?.username || 'Pengayuh').split(' ')[0];

  // Muatan pertama: tampilkan kerangka (skeleton) sesuai bentuk halaman
  if (loading && !hasLoaded) {
    return (
      <PageContainer className="max-w-3xl">
        <div className="mb-6 flex items-end justify-between">
          <div className="space-y-2">
            <Skeleton className="h-8 w-44" />
            <Skeleton className="h-4 w-56" />
          </div>
          <Skeleton className="h-10 w-28 rounded-lg" />
        </div>
        <StatGridSkeleton count={2} className="mb-8 sm:grid-cols-2 xl:grid-cols-2" />
        <Skeleton className="mb-4 h-6 w-40" />
        <CardListSkeleton count={2} />
      </PageContainer>
    );
  }

  const sectionTitle = (icon: React.ReactNode, title: string, count?: number) => (
    <div className="mb-3 flex items-center justify-between">
      <h2 className="flex items-center gap-2 text-lg font-bold">
        <span className="text-primary [&_svg]:h-5 [&_svg]:w-5">{icon}</span>
        {title}
      </h2>
      {count !== undefined && <Badge variant="neutral">{count}</Badge>}
    </div>
  );

  return (
    <PageContainer className="max-w-3xl">
      <PageHeader
        title={`Halo, ${firstName}`}
        description="Pesanan baru diperbarui otomatis setiap 10 detik."
        actions={
          <>
            <span
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-secondary px-3 text-sm font-semibold text-primary"
              title="Status Anda selalu Online"
            >
              <span className="relative flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-500 opacity-60" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-green-600" />
              </span>
              Online
            </span>
            <Button variant="outline" onClick={fetchDriverData} disabled={loading} aria-label="Muat ulang">
              <RotateCw className={cn(loading && 'animate-spin')} />
              <span className="hidden sm:inline">{loading ? 'Memuat…' : 'Refresh'}</span>
            </Button>
          </>
        }
      />

      <div className="space-y-3 empty:hidden">
        {/* Error Message */}
        {error && (
          <InlineAlert tone="error" onClose={() => setError('')}>{error}</InlineAlert>
        )}

        {/* Success Message */}
        {successMessage && (
          <InlineAlert tone="success" onClose={() => setSuccessMessage('')}>{successMessage}</InlineAlert>
        )}

        {/* New Order Notification */}
        {showNewOrderNotification && (
          <InlineAlert
            tone="info"
            icon={<Bell className="h-5 w-5 text-sky-600" />}
            onClose={() => setShowNewOrderNotification(false)}
          >
            Ada {pendingOrders.length} pesanan baru tersedia!
          </InlineAlert>
        )}
      </div>

      {!isOnline && (
        <InlineAlert tone="warning" icon={<AlertCircle className="h-5 w-5 text-amber-600" />} className="mt-3">
          Anda sedang offline. Aktifkan status online untuk menerima pesanan.
        </InlineAlert>
      )}

      {isOnline && (
        <div className="mt-6 space-y-8">
          {/* Ringkasan hari ini */}
          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            <StatCard
              tone="primary"
              label="Pendapatan Hari Ini"
              value={formatCurrency(driverEarnings?.today_earnings || 0)}
              icon={<DollarSign />}
              hint={`Total: ${formatCurrency(driverEarnings?.total_earnings || 0)}`}
            />
            <StatCard
              label="Perjalanan Hari Ini"
              value={driverEarnings?.today_trips || 0}
              icon={<Bike />}
              hint={`Total: ${driverEarnings?.completed_orders || 0} perjalanan`}
            />
          </div>
          <div className="-mt-5 flex justify-end">
            <Link to="/driver/finance" className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
              Lihat detail keuangan
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {/* Pesanan tersedia */}
          <section>
            {sectionTitle(<Inbox />, 'Pesanan Tersedia', pendingOrders.length)}
            {pendingOrders.length > 0 ? (
              <div className="grid gap-4">
                {pendingOrders.map(order => (
                  <Card key={order.id} className="overflow-hidden border-amber-200 animate-fade-up">
                    <div className="flex items-center justify-between gap-3 border-b border-amber-100 bg-amber-50/70 px-5 py-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold">Order #{order.order_number}</p>
                        <p className="text-xs text-muted-foreground">{new Date(order.created_at).toLocaleString('id-ID')}</p>
                      </div>
                      <Badge variant="warning" dot>Menunggu</Badge>
                    </div>
                    <CardContent className="space-y-4 pt-4 sm:pt-5">
                      <div className="flex items-end justify-between gap-4">
                        <div>
                          <p className="text-xs font-medium text-muted-foreground">Biaya</p>
                          <p className="tabular text-2xl font-extrabold text-primary sm:text-3xl">
                            Rp {(order.price || 0).toLocaleString('id-ID')}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-xs font-medium text-muted-foreground">Jarak</p>
                          <p className="tabular text-lg font-bold">{order.distance || 0} km</p>
                        </div>
                      </div>
                      <RouteLine pickup={order.pickup_location} drop={order.drop_location} />
                      <CustomerLine name={order.customer_name} phone={order.customer_phone} />
                      <Button
                        size="lg"
                        className="w-full"
                        onClick={() => handleAcceptConfirmation(order.id)}
                        loading={acceptingOrderId === order.id}
                      >
                        {acceptingOrderId === order.id ? 'Menerima…' : 'Terima Pesanan'}
                      </Button>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <Card>
                <EmptyState
                  compact
                  icon={<Clock />}
                  title="Belum ada pesanan baru saat ini"
                  description={
                    <ul className="mt-1 space-y-0.5">
                      <li>Pastikan status Anda Online</li>
                      <li>Pesanan akan muncul secara otomatis</li>
                      <li>Tekan Refresh untuk update terbaru</li>
                    </ul>
                  }
                />
              </Card>
            )}
          </section>

          {/* Pesanan aktif */}
          <section>
            {sectionTitle(<Navigation />, 'Pesanan Aktif', myActiveOrders.length)}
            {myActiveOrders.length > 0 ? (
              <div className="grid gap-4">
                {myActiveOrders.map(order => (
                  <Card key={order.id} className="overflow-hidden border-sky-200">
                    <div className="flex items-center justify-between gap-3 border-b border-sky-100 bg-sky-50/70 px-5 py-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold">Order #{order.order_number}</p>
                        <p className="text-xs text-muted-foreground">{new Date(order.created_at).toLocaleString('id-ID')}</p>
                      </div>
                      <Badge variant="info" dot>Aktif</Badge>
                    </div>
                    <CardContent className="space-y-4 pt-4 sm:pt-5">
                      <div className="flex items-end justify-between gap-4">
                        <div>
                          <p className="text-xs font-medium text-muted-foreground">Biaya</p>
                          <p className="tabular text-2xl font-extrabold text-primary">
                            Rp {(order.price || 0).toLocaleString('id-ID')}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-xs font-medium text-muted-foreground">Jarak</p>
                          <p className="tabular text-lg font-bold">{order.distance || 0} km</p>
                        </div>
                      </div>
                      <RouteLine pickup={order.pickup_location} drop={order.drop_location} />
                      <CustomerLine name={order.customer_name} phone={order.customer_phone} />
                      <div className="grid grid-cols-2 gap-3">
                        <Button
                          size="lg"
                          onClick={() => handleCompleteConfirmation(order.id)}
                          loading={completingOrderId === order.id}
                        >
                          {completingOrderId !== order.id && <CheckCircle />}
                          {completingOrderId === order.id ? 'Selesai…' : 'Selesai'}
                        </Button>
                        <Button
                          size="lg"
                          variant="outline"
                          className="border-red-200 text-red-700 hover:bg-red-50"
                          onClick={() => handleCancelOrder(order.id)}
                        >
                          <X />
                          Batalkan
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <Card>
                <EmptyState compact icon={<Navigation />} title="Anda belum memiliki pesanan aktif" />
              </Card>
            )}
          </section>

          {/* Riwayat */}
          <section>
            {sectionTitle(<History />, 'Riwayat Perjalanan', completedOrders.length)}
            <Card className="overflow-hidden">
              {completedOrders.length > 0 ? (
                <>
                  <ul className="divide-y">
                    {paginatedHistory.map((order) => (
                      <li key={order.id} className="flex items-center justify-between gap-4 px-5 py-3.5">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold">{order.order_number || 'N/A'}</p>
                          <p className="truncate text-xs text-muted-foreground">
                            {new Date(order.completed_at).toLocaleString('id-ID')} · {order.customer_name || order.customer?.name || 'N/A'}
                          </p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="tabular text-sm font-bold">Rp {(order.price || 0).toLocaleString('id-ID')}</p>
                          <p className="tabular text-xs text-muted-foreground">{order.distance || 0} km</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                  <div className="flex items-center justify-between border-t bg-muted/40 px-5 py-3.5">
                    <span className="text-sm font-semibold">Total Pendapatan</span>
                    <span className="tabular text-base font-extrabold text-primary">{formatCurrency(totalEarnings)}</span>
                  </div>
                  {historyTotalPages > 1 && (
                    <SimplePagination
                      page={historyPage}
                      totalPages={historyTotalPages}
                      onPrev={() => setHistoryPage(prev => Math.max(prev - 1, 1))}
                      onNext={() => setHistoryPage(prev => Math.min(prev + 1, historyTotalPages))}
                    />
                  )}
                </>
              ) : (
                <EmptyState compact icon={<History />} title="Belum ada perjalanan yang diselesaikan" />
              )}
            </Card>
          </section>
        </div>
      )}

      {/* Accept Order Confirmation Modal */}
      <Dialog
        open={!!showAcceptConfirmation}
        onOpenChange={(open) => {
          if (!open && acceptingOrderId !== showAcceptConfirmation) handleCancelAccept();
        }}
      >
        <DialogContent hideClose className="max-w-sm text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-secondary text-primary">
            <Inbox className="h-7 w-7" />
          </div>
          <DialogHeader className="pr-0 text-center">
            <DialogTitle className="text-center text-xl">Terima Pesanan</DialogTitle>
            <DialogDescription className="text-center">Anda yakin ingin menerima pesanan ini?</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <Button
              variant="outline"
              size="lg"
              onClick={handleCancelAccept}
              disabled={acceptingOrderId === showAcceptConfirmation}
            >
              Batal
            </Button>
            <Button
              size="lg"
              onClick={() => showAcceptConfirmation && handleAcceptOrder(showAcceptConfirmation)}
              loading={acceptingOrderId === showAcceptConfirmation}
            >
              {acceptingOrderId === showAcceptConfirmation ? 'Menerima…' : 'Ya, Terima'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Complete Order Confirmation Modal */}
      <Dialog
        open={!!showCompleteConfirmation}
        onOpenChange={(open) => {
          if (!open && completingOrderId !== showCompleteConfirmation) handleCancelComplete();
        }}
      >
        <DialogContent hideClose className="max-w-sm text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-secondary text-primary">
            <CheckCircle className="h-7 w-7" />
          </div>
          <DialogHeader className="pr-0 text-center">
            <DialogTitle className="text-center text-xl">Selesaikan Pesanan</DialogTitle>
            <DialogDescription className="text-center">
              Anda yakin telah menyelesaikan pesanan ini dan penumpang sudah sampai di tujuan?
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <Button
              variant="outline"
              size="lg"
              onClick={handleCancelComplete}
              disabled={completingOrderId === showCompleteConfirmation}
            >
              Batal
            </Button>
            <Button
              size="lg"
              onClick={() => showCompleteConfirmation && handleCompleteOrder(showCompleteConfirmation)}
              loading={completingOrderId === showCompleteConfirmation}
            >
              {completingOrderId === showCompleteConfirmation ? 'Memproses…' : 'Ya, Selesai'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
};

/* ------------------------------------------------------------------ */
/* Profil                                                              */
/* ------------------------------------------------------------------ */

const ProfileField: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div>
    <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
    <dd className="mt-1 text-sm font-semibold">{children}</dd>
  </div>
);

const Profile: React.FC = () => {
  const [driverProfile, setDriverProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Fetch driver profile from API
  const fetchDriverProfile = async () => {
    try {
      setLoading(true);
      setError('');

      console.log('Fetching driver profile...');
      const profileResponse = await authAPI.getProfile();
      console.log('Profile response:', profileResponse);

      // Extract user data from response
      const userData = profileResponse.user;
      console.log('User data:', userData);

      if (userData) {
        // Fetch additional driver data (earnings, trips, etc.)
        let totalTrips = 0;
        let rating = 'N/A';

        try {
          const earningsResponse = await driverAPI.getDriverEarnings();
          console.log('Earnings response for profile:', earningsResponse);

          if (earningsResponse.earnings) {
            totalTrips = earningsResponse.earnings.total_trips || 0;
            // Calculate rating based on completed orders (mock calculation)
            const completedOrders = earningsResponse.earnings.completed_orders || 0;
            if (completedOrders > 0) {
              rating = '4.8'; // Mock rating, in real app would be calculated from reviews
            }
          }
        } catch (earningsError) {
          console.log('Could not fetch earnings data:', earningsError);
        }

        setDriverProfile({
          name: userData.name || 'Driver',
          email: userData.email || 'N/A',
          phone: userData.phone || 'N/A',
          driver_code: userData.driver_code || 'N/A',
          status: userData.status || 'inactive',
          join_date: userData.created_at || null,
          vehicle_type: userData.vehicle_type || 'delman',
          total_trips: userData.total_trips || totalTrips,
          rating: userData.rating ? userData.rating.toString() : rating
        });
      } else {
        throw new Error('No user data received');
      }

    } catch (error: any) {
      console.error('Failed to fetch driver profile:', error);
      console.error('Profile error details:', {
        message: error.message,
        status: error.response?.status,
        data: error.response?.data
      });
      setError(`Gagal memuat profil driver: ${error.message || 'Silakan coba lagi.'}`);

      // Fallback to mock data for development
      setDriverProfile({
        name: 'Budi Santoso',
        email: 'budi.santoso@example.com',
        phone: '+62 812-3456-7890',
        driver_code: 'BEC001',
        status: 'active',
        join_date: '2024-01-15',
        vehicle_type: 'becak_listrik',
        total_trips: 127,
        rating: 4.8
      });
    } finally {
      setLoading(false);
    }
  };

  // Load profile on component mount
  useEffect(() => {
    fetchDriverProfile();
  }, []);

  if (loading) {
    return (
      <PageContainer className="max-w-3xl">
        <Skeleton className="mb-6 h-8 w-40" />
        <DetailSkeleton />
      </PageContainer>
    );
  }

  const vehicleLabel =
    driverProfile?.vehicle_type === 'becak_listrik' ? 'Becak Listrik' :
    driverProfile?.vehicle_type === 'becak_motor' ? 'Becak Motor' :
    driverProfile?.vehicle_type === 'becak_manual' ? 'Becak Manual' :
    driverProfile?.vehicle_type === 'andong' ? 'Andong' : 'Delman';

  const isActive = driverProfile?.status === 'active';
  const initials = (driverProfile?.name || 'D').split(' ').slice(0, 2).map((p: string) => p[0]).join('').toUpperCase();


  return (
    <PageContainer className="max-w-3xl">
      <PageHeader title="Profil Saya" />

      {error && (
        <InlineAlert tone="error" className="mb-6">
          <span>{error}</span>
          <button onClick={fetchDriverProfile} className="ml-2 font-semibold underline underline-offset-2">Coba lagi</button>
        </InlineAlert>
      )}

      <Card className="overflow-hidden">
        <div className="relative bg-primary px-6 pb-6 pt-8 text-primary-foreground">
          <div className="bg-weave pointer-events-none absolute inset-0 opacity-60" aria-hidden />
          <div className="relative flex items-center gap-5">
            <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-brand-yellow text-2xl font-extrabold text-brand-deep shadow-lg">
              {initials}
            </span>
            <div className="min-w-0">
              <h2 className="truncate text-xl font-bold">{driverProfile?.name || 'Driver'}</h2>
              <p className="mt-0.5 text-sm text-white/80">ID: {driverProfile?.driver_code || 'N/A'}</p>
              <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-semibold">
                <span className={cn('h-1.5 w-1.5 rounded-full', isActive ? 'bg-green-300' : 'bg-white/50')} />
                {isActive ? 'Aktif' : 'Tidak Aktif'}
              </span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 divide-x border-b">
          <div className="p-5 text-center">
            <p className="tabular text-2xl font-extrabold">{driverProfile?.total_trips || 0}</p>
            <p className="text-xs font-medium text-muted-foreground">Total Perjalanan</p>
          </div>
          <div className="p-5 text-center">
            <p className="tabular text-2xl font-extrabold">{driverProfile?.rating ? `${driverProfile.rating}` : 'N/A'}<span className="text-sm font-semibold text-muted-foreground">/5.0</span></p>
            <p className="text-xs font-medium text-muted-foreground">Rating</p>
          </div>
        </div>

        <CardHeader className="pb-3">
          <CardTitle>Informasi Pribadi</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <ProfileField label="Email">{driverProfile?.email || 'N/A'}</ProfileField>
            <ProfileField label="Nomor Telepon">{driverProfile?.phone || 'N/A'}</ProfileField>
            <ProfileField label="Tanggal Bergabung">
              {driverProfile?.join_date ? new Date(driverProfile.join_date).toLocaleDateString('id-ID') : 'N/A'}
            </ProfileField>
            <ProfileField label="Status">{isActive ? 'Aktif' : 'Tidak Aktif'}</ProfileField>
          </dl>
        </CardContent>

        <div className="border-t" />
        <CardHeader className="pb-3">
          <CardTitle>Informasi Becak</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <ProfileField label="Kode Becak">
              <span className="rounded-md bg-muted px-2 py-0.5 font-mono">{driverProfile?.driver_code || 'N/A'}</span>
            </ProfileField>
            <ProfileField label="Jenis Kendaraan">{vehicleLabel}</ProfileField>
          </dl>
        </CardContent>
      </Card>
    </PageContainer>
  );
};

/* ------------------------------------------------------------------ */
/* Keuangan                                                            */
/* ------------------------------------------------------------------ */

const DriverFinance: React.FC = () => {
  const [showWithdrawalModal, setShowWithdrawalModal] = useState(false);
  const [showTransactionModal, setShowTransactionModal] = useState(false);
  const [selectedTransaction, setSelectedTransaction] = useState<any>(null);
  const [withdrawalAmount, setWithdrawalAmount] = useState('');
  const [selectedBank, setSelectedBank] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountName, setAccountName] = useState('');

  // Real API data state
  const [driverEarnings, setDriverEarnings] = useState<any>(null);
  const [driverWithdrawals, setDriverWithdrawals] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  // Error khusus formulir penarikan (ditampilkan di dalam dialog)
  const [formError, setFormError] = useState('');
  const [submittingWithdrawal, setSubmittingWithdrawal] = useState(false);

  // Fetch driver financial data from API
  const fetchDriverFinancialData = async () => {
    try {
      setLoading(true);
      setError('');

      // Fetch earnings
      const earningsResponse = await driverAPI.getDriverEarnings();
      setDriverEarnings(earningsResponse.earnings || null);

      // Fetch withdrawals
      const withdrawalsResponse = await driverAPI.getDriverWithdrawals();
      setDriverWithdrawals(withdrawalsResponse.withdrawals || []);

    } catch (error: any) {
      console.error('Failed to fetch driver financial data:', error);
      setError('Gagal memuat data keuangan. Silakan coba lagi.');

      // Set empty data if API fails
      setDriverEarnings(null);
      setDriverWithdrawals([]);
    } finally {
      setLoading(false);
    }
  };

  // Load data on component mount
  useEffect(() => {
    fetchDriverFinancialData();
  }, []);

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0
    }).format(amount);
  };

  const formatDate = (date: Date) => {
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(date);
  };

  const handleWithdrawalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!withdrawalAmount || !selectedBank || !accountNumber || !accountName) {
      setFormError('Semua field harus diisi!');
      return;
    }

    const amount = parseFloat(withdrawalAmount);
    if (isNaN(amount) || amount <= 0) {
      setFormError('Jumlah penarikan harus valid!');
      return;
    }

    try {
      setSubmittingWithdrawal(true);
      setFormError('');

      const withdrawalData = {
        amount: amount,
        bank_name: selectedBank,
        account_number: accountNumber,
        account_name: accountName,
        notes: `Penarikan ke ${selectedBank}`
      };

      await driverAPI.createWithdrawal(withdrawalData);

      // Refresh data after successful withdrawal
      await fetchDriverFinancialData();

      setShowWithdrawalModal(false);
      // Reset form
      setWithdrawalAmount('');
      setSelectedBank('');
      setAccountNumber('');
      setAccountName('');

    } catch (error: any) {
      console.error('Failed to create withdrawal:', error);
      setFormError('Gagal mengajukan penarikan. Silakan coba lagi.');
    } finally {
      setSubmittingWithdrawal(false);
    }
  };

  const handleTransactionClick = (transaction: any) => {
    setSelectedTransaction(transaction);
    setShowTransactionModal(true);
  };

  const banks = [
    { code: 'BCA', name: 'Bank Central Asia (BCA)' },
    { code: 'BNI', name: 'Bank Negara Indonesia (BNI)' },
    { code: 'BRI', name: 'Bank Rakyat Indonesia (BRI)' },
    { code: 'MDR', name: 'Bank Mandiri' },
    { code: 'CIMB', name: 'CIMB Niaga' },
    { code: 'DBS', name: 'DBS Indonesia' }
  ];

  const pendingTotal = driverWithdrawals.filter(w => w.status === 'pending').reduce((sum, w) => sum + w.amount, 0);
  const completedTotal = driverWithdrawals.filter(w => w.status === 'completed').reduce((sum, w) => sum + w.amount, 0);
  const avgPerTrip = driverEarnings?.total_earnings && driverEarnings?.completed_orders && driverEarnings.completed_orders > 0
    ? driverEarnings.total_earnings / driverEarnings.completed_orders
    : 0;

  return (
    <PageContainer>
      <PageHeader
        title="Keuangan Saya"
        description="Kelola pendapatan dan penarikan saldo Anda."
        actions={
          <Button onClick={() => { setFormError(''); setShowWithdrawalModal(true); }}>
            <Wallet />
            Ajukan Penarikan
          </Button>
        }
      />

      {/* Key Metrics */}
      {loading ? (
        <StatGridSkeleton className="mb-8" />
      ) : error ? (
        <ErrorState className="mb-8" title="Data keuangan gagal dimuat" message={error} onRetry={fetchDriverFinancialData} />
      ) : (
        <div className="mb-8 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          <StatCard tone="primary" label="Total Pendapatan" value={formatCurrency(driverEarnings?.total_earnings || 0)} icon={<Wallet />} />
          <StatCard
            label="Pendapatan Hari Ini"
            value={formatCurrency(driverEarnings?.today_earnings || 0)}
            icon={<TrendingUp />}
            hint={`Bulan ini: ${formatCurrency(driverEarnings?.monthly_earnings || 0)}`}
          />
          <StatCard
            label="Perjalanan Hari Ini"
            value={driverEarnings?.today_trips || 0}
            icon={<Target />}
            hint={`Bulan ini: ${driverEarnings?.monthly_trips || 0} • Total: ${driverEarnings?.completed_orders || 0}`}
          />
          <StatCard label="Rata-rata per Trip" value={formatCurrency(avgPerTrip)} icon={<Award />} />
        </div>
      )}

      <div className="mb-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Status Penarikan */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-primary" />
              Status Penarikan
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {loading ? (
              <>
                <Skeleton className="h-16 w-full rounded-lg" />
                <Skeleton className="h-16 w-full rounded-lg" />
              </>
            ) : driverWithdrawals.length > 0 ? (
              <>
                <div className="flex items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4">
                  <div>
                    <p className="text-sm font-semibold text-amber-900">Penarikan Pending</p>
                    <p className="text-xs text-amber-700">Menunggu approval admin</p>
                  </div>
                  <span className="tabular text-lg font-bold text-amber-900">{formatCurrency(pendingTotal)}</span>
                </div>
                <div className="flex items-center justify-between gap-3 rounded-lg border border-green-200 bg-green-50 p-4">
                  <div>
                    <p className="text-sm font-semibold text-green-900">Penarikan Selesai</p>
                    <p className="text-xs text-green-700">Total yang sudah ditarik</p>
                  </div>
                  <span className="tabular text-lg font-bold text-green-900">{formatCurrency(completedTotal)}</span>
                </div>
              </>
            ) : (
              <EmptyState compact icon={<CreditCard />} title="Belum ada data penarikan" className="py-4" />
            )}
          </CardContent>
        </Card>

        {/* Ringkasan */}
        <Card>
          <CardHeader>
            <CardTitle>Ringkasan Performa</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="divide-y">
              {[
                { label: 'Hari Ini', value: driverEarnings?.today_earnings },
                { label: 'Bulan Ini', value: driverEarnings?.monthly_earnings },
                { label: 'Total Semua Waktu', value: driverEarnings?.total_earnings },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between py-3 first:pt-0 last:pb-0">
                  <dt className="text-sm text-muted-foreground">{row.label}</dt>
                  <dd className="tabular font-semibold">
                    {loading ? <Skeleton className="h-5 w-24" /> : formatCurrency(row.value || 0)}
                  </dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>
      </div>

      {/* Recent Transactions */}
      <Card className="overflow-hidden">
        <CardHeader className="border-b">
          <CardTitle>Transaksi Terbaru</CardTitle>
          <CardDescription>Ketuk transaksi untuk melihat detailnya.</CardDescription>
        </CardHeader>
        {loading ? (
          <div className="divide-y">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="flex items-center justify-between px-6 py-4">
                <div className="flex items-center gap-3">
                  <Skeleton className="h-9 w-9 rounded-full" />
                  <div className="space-y-2">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-3 w-24" />
                  </div>
                </div>
                <Skeleton className="h-5 w-20" />
              </div>
            ))}
          </div>
        ) : driverWithdrawals.length > 0 ? (
          <ul className="divide-y">
            {driverWithdrawals.map((withdrawal: any) => (
              <li key={withdrawal.id}>
                <button
                  className="flex w-full items-center justify-between gap-4 px-6 py-4 text-left transition-colors hover:bg-muted/50"
                  onClick={() => handleTransactionClick(withdrawal)}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-600">
                      <ArrowDownLeft className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">Penarikan #{withdrawal.id}</p>
                      <p className="text-xs text-muted-foreground">{formatDate(new Date(withdrawal.created_at))}</p>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="tabular text-sm font-bold text-red-600">-{formatCurrency(withdrawal.amount)}</p>
                    <WithdrawalStatusBadge status={withdrawal.status} />
                  </div>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState compact icon={<CreditCard />} title="Belum ada transaksi penarikan" />
        )}
      </Card>

      {/* Transaction Detail Modal */}
      <Dialog open={showTransactionModal && !!selectedTransaction} onOpenChange={setShowTransactionModal}>
        <DialogContent>
          {selectedTransaction && (
            <>
              <DialogHeader>
                <DialogTitle>Detail Transaksi</DialogTitle>
                <DialogDescription>Penarikan #{selectedTransaction.id}</DialogDescription>
              </DialogHeader>
              <div className="rounded-xl bg-muted/60 p-4 text-center">
                <p className="text-xs font-medium text-muted-foreground">Jumlah</p>
                <p className="tabular text-2xl font-extrabold text-red-600">-{formatCurrency(selectedTransaction.amount)}</p>
                <div className="mt-2"><WithdrawalStatusBadge status={selectedTransaction.status} /></div>
              </div>
              <dl className="divide-y text-sm">
                {[
                  ['Jenis Transaksi', 'Penarikan'],
                  ['ID Penarikan', `#${selectedTransaction.id}`],
                  ['Jumlah', formatCurrency(selectedTransaction.amount)],
                  ['Tanggal Dibuat', formatDate(new Date(selectedTransaction.created_at))],
                  ...(selectedTransaction.updated_at
                    ? [['Tanggal Update', formatDate(new Date(selectedTransaction.updated_at))]]
                    : []),
                ].map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4 py-2.5">
                    <dt className="text-muted-foreground">{k}</dt>
                    <dd className="font-semibold">{v}</dd>
                  </div>
                ))}
              </dl>
              <Button variant="outline" className="w-full" onClick={() => setShowTransactionModal(false)}>
                Tutup
              </Button>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Withdrawal Modal */}
      <Dialog open={showWithdrawalModal} onOpenChange={(open) => !submittingWithdrawal && setShowWithdrawalModal(open)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ajukan Penarikan Saldo</DialogTitle>
            <DialogDescription>Dana akan ditransfer setelah disetujui admin.</DialogDescription>
          </DialogHeader>

          <form onSubmit={handleWithdrawalSubmit} className="space-y-4">
            {formError && <InlineAlert tone="error" onClose={() => setFormError('')}>{formError}</InlineAlert>}

            <div className="space-y-1.5">
              <Label htmlFor="wd-amount">Jumlah Penarikan</Label>
              <Input
                id="wd-amount"
                type="number"
                inputMode="numeric"
                value={withdrawalAmount}
                onChange={(e) => setWithdrawalAmount(e.target.value)}
                placeholder="Masukkan jumlah"
                min="10000"
                max={driverEarnings?.total_earnings || 0}
                required
              />
              <p className="text-xs text-muted-foreground">
                Saldo tersedia: <span className="font-semibold text-foreground">{formatCurrency(driverEarnings?.total_earnings || 0)}</span>
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="wd-bank">Bank</Label>
              <Select id="wd-bank" value={selectedBank} onChange={(e) => setSelectedBank(e.target.value)} required>
                <option value="">Pilih Bank</option>
                {banks.map((bank) => (
                  <option key={bank.code} value={bank.code}>
                    {bank.name}
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="wd-account">Nomor Rekening</Label>
              <Input
                id="wd-account"
                type="text"
                inputMode="numeric"
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                placeholder="Masukkan nomor rekening"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="wd-name">Nama Pemilik Rekening</Label>
              <Input
                id="wd-name"
                type="text"
                value={accountName}
                onChange={(e) => setAccountName(e.target.value)}
                placeholder="Masukkan nama pemilik rekening"
                required
              />
            </div>

            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" onClick={() => setShowWithdrawalModal(false)} disabled={submittingWithdrawal}>
                Batal
              </Button>
              <Button type="submit" loading={submittingWithdrawal}>
                {submittingWithdrawal ? 'Mengajukan…' : 'Ajukan Penarikan'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
};

/* ------------------------------------------------------------------ */
/* Shell                                                               */
/* ------------------------------------------------------------------ */

const DRIVER_NAV: DashboardNavItem[] = [
  { to: '/driver', label: 'Beranda', icon: List },
  { to: '/driver/finance', label: 'Keuangan', icon: DollarSign },
  { to: '/driver/profile', label: 'Profil', icon: User },
];

const DriverDashboard: React.FC = () => {
  const { logout, user } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <DashboardLayout
      roleLabel="Panel Pengayuh"
      navItems={DRIVER_NAV}
      userName={user?.name || user?.username}
      onLogout={handleLogout}
      mobileBottomNav
    >
      <Routes>
        <Route path="/" element={<DriverHome />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/finance" element={<DriverFinance />} />
      </Routes>
    </DashboardLayout>
  );
};

export default DriverDashboard;
