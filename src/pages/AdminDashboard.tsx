import React, { useState, useEffect, useCallback } from 'react';
import { Routes, Route, Link, useNavigate, useLocation } from 'react-router-dom';
import {
  Users, Clock, CheckSquare, BarChart2, DollarSign, UserPlus,
  Car, MapPin, Wallet, ArrowRight, Bell, Inbox, Bike,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import CreateDriver from './CreateDriver';
import CreateUser from './CreateUser';
import EditUser from './EditUser';
import UserManagement from './UserManagement';
import Analytics from './Analytics';
import OrderManagement from './OrderManagement';
import FinanceManagement from './FinanceManagement';
import WithdrawalManagement from './WithdrawalManagement';
import TariffSettings from './TariffSettings';
import DriverPerformance from './DriverPerformance';
import DriverDetail from './DriverDetail';
import CustomerManagement from './CustomerManagement';
import CustomerDetail from './CustomerDetail';
import StandManagement from './StandManagement';
import BookingSettings from './BookingSettings';
import { adminAPI } from '../services/api';
import { bookingAdminAPI, apiErrorMessage, AdminOrderAction } from '../services/bookingService';
import { showSuccess, showError } from '../utils/toast';
import { DashboardLayout, type DashboardNavItem } from '@/components/layout/DashboardLayout';
import { PageContainer, PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { EmptyState, ErrorState, InlineAlert } from '@/components/common/States';
import { StatGridSkeleton, TableSkeleton } from '@/components/common/Skeletons';
import { SimplePagination } from '@/components/common/Pagination';
import { OrderStatusBadge } from '@/components/common/OrderStatusBadge';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { formatRupiah } from '@/lib/utils';

interface DriverStatus {
  id: string;
  name: string;
  status: 'online' | 'offline';
  lastActive: Date;
  location: string;
  totalTrips: number;
  totalEarnings: number;
}

// Langkah berikutnya untuk tiap status (tombol utama di kolom Aksi)
const NEXT_ORDER_ACTION: Record<string, AdminOrderAction | undefined> = {
  pending: 'accepted',
  accepted: 'picked_up',
  picked_up: 'completed',
};

const ORDER_ACTION_LABEL: Record<AdminOrderAction, { button: string; done: string }> = {
  accepted: { button: 'Terima', done: 'Pesanan diterima' },
  picked_up: { button: 'Jemput', done: 'Penumpang dijemput' },
  completed: { button: 'Selesai', done: 'Pesanan selesai' },
  cancelled: { button: 'Batal', done: 'Pesanan dibatalkan' },
};

const todayLabel = () =>
  new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());

const Dashboard: React.FC = () => {
  const location = useLocation();
  const { user } = useAuth();
  const [showSuccessMessage, setShowSuccessMessage] = useState(false);
  const [drivers, setDrivers] = useState<DriverStatus[]>([]);
  const [dashboardOrders, setDashboardOrders] = useState<any[]>([]);
  const [isLoadingDrivers, setIsLoadingDrivers] = useState(true);
  const [loadError, setLoadError] = useState(false);

  // Pagination states
  const [driverPage, setDriverPage] = useState(1);
  const [orderPage, setOrderPage] = useState(1);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const itemsPerPage = 5;

  // Admin memajukan / membatalkan status order secara manual
  const changeOrderStatus = async (orderId: string, status: AdminOrderAction) => {
    if (status === 'cancelled' && !window.confirm('Batalkan pesanan ini?')) return;
    setUpdatingOrderId(orderId);
    try {
      const res = await bookingAdminAPI.updateOrderStatus(orderId, status);
      setDashboardOrders(prev => prev.map(o => (o.id === orderId ? { ...o, status: res.order?.status || status } : o)));
      showSuccess(ORDER_ACTION_LABEL[status].done);
    } catch (err) {
      showError(apiErrorMessage(err, 'Gagal mengubah status pesanan'));
    } finally {
      setUpdatingOrderId(null);
    }
  };

  // Fetch data from API
  const fetchData = useCallback(async () => {
    try {
      setIsLoadingDrivers(true);
      setLoadError(false);
      // Fetch drivers
      const response = await adminAPI.getDrivers();
      const normalized = (response.drivers || []).map((d: any) => ({
        id: d.id?.toString() || d.driver_code || '',
        name: d.name || '',
        status: d.is_active ? 'online' : 'offline', // Using active status as proxy for online for now
        lastActive: d.updated_at ? new Date(d.updated_at) : new Date(),
        location: d.address || 'Tidak diketahui',
        totalTrips: d.total_trips || 0,
        totalEarnings: d.total_earnings || 0
      }));
      setDrivers(normalized);

      // Fetch orders
      const orderResponse = await adminAPI.getAdminOrders();
      const normalizedOrders = (orderResponse.orders || []).map((o: any) => ({
        id: o.id?.toString() || `order-${Date.now()}`,
        orderNumber: o.order_number || `GB-${Date.now()}`,
        vehicleCode: o.becak_code || o.driver?.vehicle_number || o.driver?.driver_code || 'N/A',
        driverName: o.driver?.name || (o.becak_code ? 'Belum Terdaftar' : 'N/A'),
        distance: o.distance ? `${o.distance} km` : 'N/A',
        price: o.price || 0,
        status: o.status || 'pending',
        timestamp: o.created_at ? new Date(o.created_at) : new Date(),
      }));
      setDashboardOrders(normalizedOrders);
    } catch (error) {
      console.error('Failed to fetch data:', error);
      setLoadError(true);
    } finally {
      setIsLoadingDrivers(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Check for success message from navigation state
  useEffect(() => {
    if (location.state?.message) {
      setShowSuccessMessage(true);
      // Clear the message from state
      window.history.replaceState({}, document.title);
      // Auto hide after 5 seconds
      setTimeout(() => setShowSuccessMessage(false), 5000);
    }
  }, [location.state]);

  const activeOrders = dashboardOrders.filter(order => order.status === 'accepted' || order.status === 'ongoing');
  const pendingOrders = dashboardOrders.filter(order => order.status === 'pending');
  const onlineDrivers = drivers.filter(driver => driver.status === 'online');

  const totalSystemEarnings = drivers.reduce((sum, driver) => sum + driver.totalEarnings, 0);
  const totalSystemTrips = drivers.reduce((sum, driver) => sum + driver.totalTrips, 0);

  const driverTotalPages = Math.ceil(drivers.length / itemsPerPage);
  const orderTotalPages = Math.ceil(dashboardOrders.length / itemsPerPage);
  const firstName = (user?.name || user?.username || 'Admin').split(' ')[0];

  return (
    <PageContainer>
      {showSuccessMessage && (
        <InlineAlert tone="success" onClose={() => setShowSuccessMessage(false)} className="mb-6">
          {location.state?.message || 'Driver berhasil ditambahkan!'}
        </InlineAlert>
      )}

      <PageHeader
        title={`Halo, ${firstName}`}
        description={<span className="capitalize">{todayLabel()}</span>}
        actions={
          <Button asChild variant="outline">
            <Link to="/admin/orders">
              Kelola semua pesanan
              <ArrowRight />
            </Link>
          </Button>
        }
      />

      {loadError && !isLoadingDrivers ? (
        <ErrorState
          title="Dashboard gagal dimuat"
          message="Data pengemudi dan pesanan tidak dapat diambil dari server."
          onRetry={fetchData}
        />
      ) : (
        <>
          {/* Perlu perhatian */}
          {!isLoadingDrivers && pendingOrders.length > 0 && (
            <InlineAlert tone="warning" icon={<Bell className="h-5 w-5 text-amber-600" />} className="mb-6">
              <span className="font-semibold">{pendingOrders.length} pesanan</span> menunggu konfirmasi. Tindak lanjuti di tabel
              <span className="font-semibold"> Pesanan Terbaru</span> di bawah.
            </InlineAlert>
          )}

          {isLoadingDrivers ? (
            <StatGridSkeleton className="mb-8" />
          ) : (
            <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                tone="primary"
                label="Pesanan Aktif"
                value={activeOrders.length}
                icon={<Clock />}
                hint={`${pendingOrders.length} menunggu konfirmasi`}
              />
              <StatCard
                label="Driver Online"
                value={onlineDrivers.length}
                icon={<Users />}
                hint={`dari ${drivers.length} driver terdaftar`}
              />
              <StatCard label="Total Perjalanan" value={totalSystemTrips.toLocaleString('id-ID')} icon={<CheckSquare />} />
              <StatCard label="Total Pendapatan" value={formatRupiah(totalSystemEarnings)} icon={<DollarSign />} />
            </div>
          )}

          {/* Pesanan terbaru */}
          <section className="mb-8">
            <Card className="overflow-hidden">
              <CardHeader className="flex-row items-center justify-between space-y-0 border-b">
                <div>
                  <CardTitle>Pesanan Terbaru</CardTitle>
                  <CardDescription>Majukan status pesanan langsung dari sini.</CardDescription>
                </div>
                {!isLoadingDrivers && <Badge variant="neutral">{dashboardOrders.length} pesanan</Badge>}
              </CardHeader>

              {isLoadingDrivers ? (
                <TableSkeleton rows={5} columns={7} withCard={false} />
              ) : (dashboardOrders || []).length > 0 ? (
                <>
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent">
                        <TableHead>ID Pesanan</TableHead>
                        <TableHead>Kode Becak</TableHead>
                        <TableHead>Driver</TableHead>
                        <TableHead>Jarak</TableHead>
                        <TableHead className="text-right">Harga</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Waktu</TableHead>
                        <TableHead>Aksi</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(dashboardOrders || []).slice((orderPage - 1) * itemsPerPage, orderPage * itemsPerPage).map((order) => (
                        <TableRow key={order.id}>
                          <TableCell className="font-semibold">{order.orderNumber}</TableCell>
                          <TableCell>
                            <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-xs">{order.vehicleCode}</span>
                          </TableCell>
                          <TableCell>
                            <span className={order.driverName === 'Belum Terdaftar' ? 'font-medium text-amber-700' : 'text-muted-foreground'}>
                              {order.driverName}
                            </span>
                          </TableCell>
                          <TableCell className="tabular text-muted-foreground">{order.distance}</TableCell>
                          <TableCell className="tabular text-right font-medium">
                            Rp {order.price?.toLocaleString('id-ID') || '0'}
                          </TableCell>
                          <TableCell>
                            <OrderStatusBadge status={order.status} />
                          </TableCell>
                          <TableCell className="text-muted-foreground">
                            {order.timestamp?.toLocaleString('id-ID') || 'N/A'}
                          </TableCell>
                          <TableCell>
                            {NEXT_ORDER_ACTION[order.status] ? (
                              <div className="flex items-center gap-1.5">
                                <Button
                                  size="sm"
                                  onClick={() => changeOrderStatus(order.id, NEXT_ORDER_ACTION[order.status] as AdminOrderAction)}
                                  loading={updatingOrderId === order.id}
                                >
                                  {ORDER_ACTION_LABEL[NEXT_ORDER_ACTION[order.status] as AdminOrderAction].button}
                                </Button>
                                {/* Pintasan: langsung selesai tanpa melewati langkah tengah */}
                                {NEXT_ORDER_ACTION[order.status] !== 'completed' && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => changeOrderStatus(order.id, 'completed')}
                                    disabled={updatingOrderId === order.id}
                                    title="Langsung selesaikan"
                                  >
                                    Selesai
                                  </Button>
                                )}
                                <Button
                                  size="sm"
                                  variant="ghost-destructive"
                                  onClick={() => changeOrderStatus(order.id, 'cancelled')}
                                  disabled={updatingOrderId === order.id}
                                >
                                  Batal
                                </Button>
                              </div>
                            ) : (
                              <span className="text-xs text-muted-foreground">—</span>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  {dashboardOrders.length > itemsPerPage && (
                    <SimplePagination
                      page={orderPage}
                      totalPages={orderTotalPages}
                      onPrev={() => setOrderPage(p => Math.max(1, p - 1))}
                      onNext={() => setOrderPage(p => Math.min(orderTotalPages, p + 1))}
                    />
                  )}
                </>
              ) : (
                <EmptyState
                  icon={<Inbox />}
                  title="Belum ada pesanan"
                  description="Pesanan dari pelanggan akan muncul di sini secara otomatis."
                />
              )}
            </Card>
          </section>

          {/* Pendapatan driver */}
          <section>
            <Card className="overflow-hidden">
              <CardHeader className="flex-row items-center justify-between space-y-0 border-b">
                <div>
                  <CardTitle>Pendapatan Driver</CardTitle>
                  <CardDescription>Ringkasan perjalanan dan pendapatan tiap pengemudi.</CardDescription>
                </div>
                {!isLoadingDrivers && <Badge variant="neutral">{drivers.length} driver</Badge>}
              </CardHeader>

              {isLoadingDrivers ? (
                <TableSkeleton rows={5} columns={6} withCard={false} />
              ) : drivers.length > 0 ? (
                <>
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent">
                        <TableHead>ID Driver</TableHead>
                        <TableHead>Nama</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Total Perjalanan</TableHead>
                        <TableHead className="text-right">Total Pendapatan</TableHead>
                        <TableHead>Lokasi Terakhir</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {drivers.slice((driverPage - 1) * itemsPerPage, driverPage * itemsPerPage).map((driver) => (
                        <TableRow key={driver.id}>
                          <TableCell className="font-mono text-xs text-muted-foreground">{driver.id}</TableCell>
                          <TableCell className="font-semibold">{driver.name}</TableCell>
                          <TableCell>
                            <Badge variant={driver.status === 'online' ? 'success' : 'neutral'} dot>
                              {driver.status === 'online' ? 'Online' : 'Offline'}
                            </Badge>
                          </TableCell>
                          <TableCell className="tabular text-right">{driver.totalTrips}</TableCell>
                          <TableCell className="tabular text-right font-medium">
                            Rp {driver.totalEarnings.toLocaleString('id-ID')}
                          </TableCell>
                          <TableCell className="max-w-[16rem] truncate text-muted-foreground">{driver.location}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                    <TableFooter>
                      <TableRow className="hover:bg-transparent">
                        <TableCell colSpan={3} className="font-semibold">Total Keseluruhan</TableCell>
                        <TableCell className="tabular text-right font-bold">{totalSystemTrips}</TableCell>
                        <TableCell className="tabular text-right font-bold text-primary">
                          Rp {totalSystemEarnings.toLocaleString('id-ID')}
                        </TableCell>
                        <TableCell />
                      </TableRow>
                    </TableFooter>
                  </Table>
                  {drivers.length > itemsPerPage && (
                    <SimplePagination
                      page={driverPage}
                      totalPages={driverTotalPages}
                      onPrev={() => setDriverPage(p => Math.max(1, p - 1))}
                      onNext={() => setDriverPage(p => Math.min(driverTotalPages, p + 1))}
                    />
                  )}
                </>
              ) : (
                <EmptyState
                  icon={<Bike />}
                  title="Belum ada driver"
                  description="Tambahkan pengemudi melalui menu Pengguna."
                  action={
                    <Button asChild>
                      <Link to="/admin/users">
                        <UserPlus />
                        Kelola pengguna
                      </Link>
                    </Button>
                  }
                />
              )}
            </Card>
          </section>
        </>
      )}
    </PageContainer>
  );
};

const SettingsPage: React.FC = () => {
  const sections = [
    { title: 'Pengaturan Umum', desc: 'Pengaturan umum aplikasi BecakJogja.' },
    { title: 'Pengaturan Tarif', desc: 'Atur tarif untuk berbagai jarak perjalanan.' },
    { title: 'Pengaturan Notifikasi', desc: 'Atur notifikasi untuk admin dan pengemudi.' },
  ];
  return (
    <PageContainer>
      <PageHeader title="Pengaturan" />
      <Card className="divide-y">
        {sections.map((s) => (
          <div key={s.title} className="p-6">
            <h3 className="text-base font-semibold">{s.title}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{s.desc}</p>
          </div>
        ))}
      </Card>
    </PageContainer>
  );
};

/*
 * Menu admin. Menu yang dikomentari memang disembunyikan (halaman & route-nya tetap ada):
 *  - { to: '/admin/driver-performance', label: 'Performa Driver', icon: TrendingUp }
 *  - { to: '/admin/customers', label: 'Pelanggan', icon: Users }
 *  - { to: '/admin/analytics', label: 'Analitik & Laporan', icon: BarChart3 }
 *  - { to: '/admin/finance', label: 'Keuangan', icon: DollarSign }
 *  - { to: '/admin/settings', label: 'Pengaturan', icon: Settings }
 *  - { to: '/admin/stands', label: 'Pangkalan', icon: MapPin }
 */
const ADMIN_NAV: DashboardNavItem[] = [
  { to: '/admin', label: 'Dashboard', icon: BarChart2 },
  {
    to: '/admin/users',
    label: 'Pengguna',
    icon: UserPlus,
    match: (p) => p === '/admin/create-user' || p.startsWith('/admin/edit-user') || p === '/admin/create-driver',
  },
  { to: '/admin/orders', label: 'Pesanan', icon: Car },
  { to: '/admin/withdrawals', label: 'Penarikan Dana', icon: Wallet },
  { to: '/admin/tariff', label: 'Pengaturan Tarif', icon: DollarSign },
  { to: '/admin/booking', label: 'Pengaturan Booking', icon: MapPin },
];

const AdminDashboard: React.FC = () => {
  const { logout, user } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <DashboardLayout
      roleLabel="Panel Admin"
      navItems={ADMIN_NAV}
      userName={user?.name || user?.username}
      onLogout={handleLogout}
    >
      <Routes>
        <Route index element={<Dashboard />} />
        <Route path="users" element={<UserManagement />} />
        <Route path="create-user" element={<CreateUser />} />
        <Route path="edit-user/:userId" element={<EditUser />} />
        <Route path="create-driver" element={<CreateDriver />} />
        <Route path="driver-performance" element={<DriverPerformance />} />
        <Route path="driver-detail/:id" element={<DriverDetail />} />
        <Route path="customers" element={<CustomerManagement />} />
        <Route path="customer-detail/:id" element={<CustomerDetail />} />
        <Route path="analytics" element={<Analytics />} />
        <Route path="orders" element={<OrderManagement />} />
        <Route path="finance" element={<FinanceManagement />} />
        <Route path="withdrawals" element={<WithdrawalManagement />} />
        <Route path="tariff" element={<TariffSettings />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="stands" element={<StandManagement />} />
        <Route path="booking" element={<BookingSettings />} />
      </Routes>
    </DashboardLayout>
  );
};

export default AdminDashboard;
