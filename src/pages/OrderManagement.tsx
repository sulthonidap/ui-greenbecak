import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Plus, Car, Clock, CheckCircle, XCircle, AlertCircle, Phone, User, DollarSign, Star, CalendarDays, Download, FileSpreadsheet, RotateCcw, Inbox } from 'lucide-react';
import { PageContainer, PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { EmptyState, ErrorState } from '@/components/common/States';
import { DashboardPageSkeleton } from '@/components/common/Skeletons';
import { TablePagination } from '@/components/common/TablePagination';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { adminAPI, tariffsAPI } from '../services/api';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

// Semua tanggal dihitung dalam zona waktu WIB, bukan UTC,
// supaya order jam 00:00-06:59 tidak terhitung ke hari sebelumnya.
const WIB_TZ = 'Asia/Jakarta';

const wibDateKeyFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: WIB_TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Mengembalikan tanggal dalam format YYYY-MM-DD menurut WIB. */
const toWibDateKey = (date: Date) => wibDateKeyFormatter.format(date);

const shiftDateKey = (key: string, days: number) => {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

const formatDateKey = (key: string) =>
  new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(`${key}T00:00:00Z`));

type DatePreset = 'today' | '7days' | 'month' | 'all' | 'custom';

const getPresetRange = (preset: Exclude<DatePreset, 'custom'>): { from: string; to: string } => {
  const today = toWibDateKey(new Date());
  switch (preset) {
    case 'today': return { from: today, to: today };
    case '7days': return { from: shiftDateKey(today, -6), to: today };
    case 'month': return { from: `${today.slice(0, 8)}01`, to: today };
    case 'all': return { from: '', to: '' };
  }
};

const csvEscape = (value: string | number) => {
  const s = String(value ?? '');
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

interface Order {
  id: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  destination: string;
  driverName: string;
  driverPhone: string;
  vehicleType: 'becak-listrik' | 'delman';
  vehicleCode: string;
  distance: string;
  price: number;
  status: 'pending' | 'accepted' | 'ongoing' | 'completed' | 'cancelled';
  paymentStatus: 'pending' | 'paid' | 'failed';
  orderDate: Date;
  orderDateKey: string; // YYYY-MM-DD (WIB)
  pickupTime?: Date;
  completionTime?: Date;
  rating?: number;
  review?: string;
  estimatedTime: string;
  actualTime?: string;
  notes?: string;
  becakCode?: string;
  tariffId?: number;
  tariffName?: string;
  orderType: 'langsung' | 'booking';
  source: string; // qr_becak, qr_hotel, qr_statis, web, ...
  sourceRef?: string;
  hotelName?: string;
  pickupName?: string;
}

const SOURCE_LABELS: Record<string, string> = {
  qr_becak: 'QR Becak',
  qr_hotel: 'QR Hotel',
  qr_statis: 'QR Statis',
  web: 'Website',
  '': 'Tidak tercatat',
};

const sourceLabel = (s: string) => SOURCE_LABELS[s] ?? s.replace(/_/g, ' ');


const OrderManagement: React.FC = () => {
  const navigate = useNavigate();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'accepted' | 'ongoing' | 'completed' | 'cancelled'>('all');
  const [paymentFilter, setPaymentFilter] = useState<'all' | 'pending' | 'paid' | 'failed'>('all');
  const [vehicleFilter, setVehicleFilter] = useState<'all' | 'becak-listrik' | 'delman'>('all');
  const [tariffFilter, setTariffFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'langsung' | 'booking'>('all');
  const [sourceFilter, setSourceFilter] = useState<string>('all');
  const [tariffs, setTariffs] = useState<any[]>([]);
  const [datePreset, setDatePreset] = useState<DatePreset>('today');
  const [dateFrom, setDateFrom] = useState<string>(() => getPresetRange('today').from);
  const [dateTo, setDateTo] = useState<string>(() => getPresetRange('today').to);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  const applyPreset = (preset: DatePreset) => {
    setDatePreset(preset);
    if (preset !== 'custom') {
      const range = getPresetRange(preset);
      setDateFrom(range.from);
      setDateTo(range.to);
    }
  };

  // Fetch orders from backend
  const fetchOrders = async () => {
    try {
      setLoading(true);
      setError(null);

      const response = await adminAPI.getAdminOrders();

      const normalized = (response.orders || []).map((o: any) => {
        const orderDate = o.created_at ? new Date(o.created_at) : new Date();
        return {
        id: o.id?.toString() || `order-${Date.now()}`,
        orderNumber: o.order_number || `GB-${Date.now()}`,
        customerName: o.customer_name || o.customer?.name || 'Unknown Customer',
        customerPhone: o.customer_phone || o.customer?.phone || 'N/A',
        customerAddress: o.pickup_location || 'N/A',
        destination: o.drop_location || o.tariff?.destinations || 'N/A',
        tariffName: o.tariff?.name || 'N/A',
        // Kode becak belum terdaftar → "Unknown Driver" (sama seperti order langsung)
        driverName: o.driver?.name || (o.order_type === 'booking' && !o.becak_code ? 'Belum ada driver' : 'Unknown Driver'),
        driverPhone: o.driver?.phone || 'N/A',
        vehicleType: o.driver?.vehicle_type === 'andong' ? 'delman' :
          o.driver?.vehicle_type === 'becak_listrik' ? 'becak-listrik' :
            o.driver?.vehicle_type === 'becak_motor' ? 'becak-listrik' :
              o.driver?.vehicle_type === 'becak_manual' ? 'becak-listrik' : 'becak-listrik',
        vehicleCode: o.becak_code || o.driver?.vehicle_number || o.driver?.driver_code || 'N/A',
        distance: o.distance ? `${o.distance} km` : 'N/A',
        price: o.price || 0,
        // picked_up (booking: penumpang sudah dijemput) ditampilkan sebagai "Sedang Berjalan"
        status: o.status === 'picked_up' ? 'ongoing' : (o.status || 'pending'),
        orderType: o.order_type === 'booking' ? 'booking' : 'langsung',
        source: o.source || '',
        sourceRef: o.source_ref || undefined,
        hotelName: o.hotel?.name || undefined,
        pickupName: o.pickup_location || undefined,
        paymentStatus: o.payment_status || 'pending',
        orderDate,
        orderDateKey: toWibDateKey(orderDate),
        pickupTime: o.accepted_at ? new Date(o.accepted_at) : undefined,
        completionTime: o.completed_at ? new Date(o.completed_at) : undefined,
        rating: o.rating,
        review: o.notes,
        estimatedTime: o.eta ? `${o.eta} menit` : 'N/A',
        actualTime: o.completed_at && o.accepted_at ?
          `${Math.round((new Date(o.completed_at).getTime() - new Date(o.accepted_at).getTime()) / 60000)} menit` : undefined,
        };
      });
      setOrders(normalized);

    } catch (error: any) {
      console.error('Failed to fetch orders:', error);

      if (error.response?.status === 401) {
        setError('Anda harus login sebagai admin untuk mengakses data order');
      } else if (error.response?.status === 403) {
        setError('Anda tidak memiliki akses ke halaman ini');
      } else if (error.response?.status === 404) {
        setError('Endpoint admin orders belum tersedia di backend');
      } else if (error.code === 'ERR_NETWORK') {
        setError('Tidak dapat terhubung ke server. Pastikan backend sudah running dan dapat diakses.');
      } else {
        setError(error.response?.data?.message || 'Gagal mengambil data order');
      }
    } finally {
      setLoading(false);
    }
  };

  const fetchTariffs = async () => {
    try {
      const response = await tariffsAPI.getTariffs();
      setTariffs(response.tariffs || []);
    } catch (error) {
      console.error('Failed to fetch tariffs:', error);
    }
  };

  // Load orders on component mount
  useEffect(() => {
    fetchOrders();
    fetchTariffs();
  }, []);

  // Order dalam periode tanggal terpilih (WIB) — dipakai untuk kartu statistik
  const ordersInPeriod = orders.filter(order =>
    (!dateFrom || order.orderDateKey >= dateFrom) && (!dateTo || order.orderDateKey <= dateTo)
  );

  const filteredOrders = ordersInPeriod.filter(order => {
    const matchesSearch = order.orderNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
      order.customerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      order.driverName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      order.customerPhone.includes(searchTerm);
    const matchesStatus = statusFilter === 'all' || order.status === statusFilter;
    const matchesPayment = paymentFilter === 'all' || order.paymentStatus === paymentFilter;
    const matchesVehicle = vehicleFilter === 'all' || order.vehicleType === vehicleFilter;
    const matchesTariff = tariffFilter === 'all' || order.tariffName === tariffFilter;
    
    const matchesType = typeFilter === 'all' || order.orderType === typeFilter;
    const matchesSource = sourceFilter === 'all' || order.source === sourceFilter;

    return matchesSearch && matchesStatus && matchesPayment && matchesVehicle && matchesTariff && matchesType && matchesSource;
  });

  // Pagination logic
  const totalPages = Math.ceil(filteredOrders.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const currentOrders = filteredOrders.slice(startIndex, endIndex);

  // Reset to first page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, statusFilter, paymentFilter, vehicleFilter, tariffFilter, typeFilter, sourceFilter, dateFrom, dateTo, itemsPerPage]);

  // Pilihan sumber diambil dari data yang ada
  const sourceOptions = Array.from(new Set(orders.map(o => o.source))).sort();

  const periodLabel = !dateFrom && !dateTo
    ? 'Semua tanggal'
    : dateFrom === dateTo
      ? formatDateKey(dateFrom)
      : `${dateFrom ? formatDateKey(dateFrom) : 'Awal'} s/d ${dateTo ? formatDateKey(dateTo) : 'Sekarang'}`;

  const exportFileSuffix = !dateFrom && !dateTo
    ? 'semua'
    : dateFrom === dateTo ? dateFrom : `${dateFrom || 'awal'}_sd_${dateTo || 'sekarang'}`;

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending': return { color: 'bg-yellow-100 text-yellow-800', icon: <Clock className="w-4 h-4" />, text: 'Pending' };
      case 'accepted': return { color: 'bg-blue-100 text-blue-800', icon: <AlertCircle className="w-4 h-4" />, text: 'Diterima' };
      case 'ongoing': return { color: 'bg-purple-100 text-purple-800', icon: <Car className="w-4 h-4" />, text: 'Sedang Berjalan' };
      case 'completed': return { color: 'bg-green-100 text-green-800', icon: <CheckCircle className="w-4 h-4" />, text: 'Selesai' };
      case 'cancelled': return { color: 'bg-red-100 text-red-800', icon: <XCircle className="w-4 h-4" />, text: 'Dibatalkan' };
      default: return { color: 'bg-gray-100 text-gray-800', icon: <Clock className="w-4 h-4" />, text: status };
    }
  };

  const getPaymentBadge = (status: string) => {
    switch (status) {
      case 'pending': return { color: 'bg-yellow-100 text-yellow-800', text: 'Pending' };
      case 'paid': return { color: 'bg-green-100 text-green-800', text: 'Lunas' };
      case 'failed': return { color: 'bg-red-100 text-red-800', text: 'Gagal' };
      default: return { color: 'bg-gray-100 text-gray-800', text: status };
    }
  };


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
      minute: '2-digit',
      timeZone: WIB_TZ,
    }).format(date);
  };

  const filteredTotal = filteredOrders.reduce((sum, o) => sum + o.price, 0);
  const filteredPaidTotal = filteredOrders.filter(o => o.paymentStatus === 'paid').reduce((sum, o) => sum + o.price, 0);

  const exportToPDF = () => {
    const doc = new jsPDF({ orientation: 'landscape' });

    doc.setFontSize(16);
    doc.text('Rekapitulasi Order GreenBecak', 14, 18);

    doc.setFontSize(10);
    doc.text(`Periode: ${periodLabel}`, 14, 26);
    doc.text(`Tanggal Cetak: ${formatDate(new Date())} WIB`, 14, 32);
    doc.text(
      `Jumlah Order: ${filteredOrders.length}   |   Total Nilai: ${formatCurrency(filteredTotal)}   |   Lunas: ${formatCurrency(filteredPaidTotal)}`,
      14, 38
    );

    const tableColumn = ['No', 'No Order', 'Waktu Order (WIB)', 'Tipe', 'Sumber', 'Customer', 'No HP', 'Driver', 'Kode Becak', 'Tarif / Rute', 'Status', 'Pembayaran', 'Total (Rp)'];
    const tableRows = filteredOrders.map((order, i) => [
      i + 1,
      order.orderNumber,
      formatDate(order.orderDate),
      order.orderType === 'booking' ? 'Booking' : 'Langsung',
      order.hotelName ? `${sourceLabel(order.source)} (${order.hotelName})` : sourceLabel(order.source),
      order.customerName,
      order.customerPhone,
      order.driverName,
      order.vehicleCode,
      order.orderType === 'booking'
        ? `${order.pickupName || '-'} → ${order.destination} (${order.distance})`
        : order.tariffName && order.tariffName !== 'N/A' ? order.tariffName : order.distance,
      getStatusBadge(order.status).text,
      getPaymentBadge(order.paymentStatus).text,
      order.price.toLocaleString('id-ID'),
    ]);

    autoTable(doc, {
      head: [tableColumn],
      body: tableRows,
      foot: [['', '', '', '', '', '', '', '', '', '', '', 'TOTAL', filteredTotal.toLocaleString('id-ID')]],
      startY: 44,
      theme: 'grid',
      styles: { fontSize: 7 },
      headStyles: { fillColor: [21, 128, 61] }, // bg-green-700
      footStyles: { fillColor: [240, 253, 244], textColor: [20, 83, 45], fontStyle: 'bold' },
      columnStyles: { 0: { halign: 'right' }, 12: { halign: 'right' } },
    });

    doc.save(`Rekap_Order_GreenBecak_${exportFileSuffix}.pdf`);
  };

  // CSV dengan pemisah ";" + BOM UTF-8 supaya langsung rapi saat dibuka di Excel (locale Indonesia)
  const exportToExcel = () => {
    const header = ['No', 'No Order', 'Tanggal (WIB)', 'Jam (WIB)', 'Tipe', 'Sumber', 'Ref Sumber', 'Hotel', 'Customer', 'No HP', 'Driver', 'No HP Driver', 'Kode Becak', 'Tarif', 'Jarak (km)', 'Jemput', 'Tujuan', 'Status', 'Pembayaran', 'Harga (Rp)', 'Waktu Diterima', 'Waktu Selesai'];
    const timeFormatter = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: WIB_TZ });
    // Bungkus nomor HP sebagai teks agar angka 0 di depan tidak hilang di Excel
    const asText = (v: string) => (v && v !== 'N/A' ? `="${v}"` : '');

    const rows = filteredOrders.map((order, i) => [
      i + 1,
      order.orderNumber,
      order.orderDateKey,
      timeFormatter.format(order.orderDate),
      order.orderType === 'booking' ? 'Booking' : 'Langsung',
      sourceLabel(order.source),
      order.sourceRef || '',
      order.hotelName || '',
      order.customerName,
      asText(order.customerPhone),
      order.driverName,
      asText(order.driverPhone),
      order.vehicleCode,
      order.tariffName && order.tariffName !== 'N/A' ? order.tariffName : '',
      order.distance.replace(' km', '').replace('N/A', ''),
      order.pickupName && order.pickupName !== 'N/A' ? order.pickupName : '',
      order.destination !== 'N/A' ? order.destination : '',
      getStatusBadge(order.status).text,
      getPaymentBadge(order.paymentStatus).text,
      order.price,
      order.pickupTime ? formatDate(order.pickupTime) : '',
      order.completionTime ? formatDate(order.completionTime) : '',
    ]);

    const csv = [header, ...rows]
      .map(row => row.map(cell => (typeof cell === 'string' && cell.startsWith('="') ? cell : csvEscape(cell))).join(';'))
      .join('\r\n');

    const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Rekap_Order_GreenBecak_${exportFileSuffix}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const stats = {
    total: ordersInPeriod.length,
    pending: ordersInPeriod.filter(o => o.status === 'pending').length,
    // "accepted" juga dihitung sebagai ongoing karena driver sedang menjalankan trip
    ongoing: ordersInPeriod.filter(o => o.status === 'ongoing' || o.status === 'accepted').length,
    completed: ordersInPeriod.filter(o => o.status === 'completed').length,
    cancelled: ordersInPeriod.filter(o => o.status === 'cancelled').length,
    totalRevenue: ordersInPeriod.filter(o => o.paymentStatus === 'paid').reduce((sum, o) => sum + o.price, 0)
  };

  if (loading) {
    return (
      <PageContainer>
        <DashboardPageSkeleton stats={6} rows={8} columns={4} />
      </PageContainer>
    );
  }

  if (error) {
    return (
      <PageContainer>
        <PageHeader title="Pesanan" description="Kelola semua order BecakJogja" />
        <ErrorState title="Data order gagal dimuat" message={`Error: ${error}`} onRetry={fetchOrders} />
      </PageContainer>
    );
  }

  const pill = (classes: string, children: React.ReactNode) => (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold [&_svg]:h-3.5 [&_svg]:w-3.5', classes)}>
      {children}
    </span>
  );

  return (
    <PageContainer>
      <PageHeader
        title="Pesanan"
        description={
          <>
            Kelola semua order BecakJogja · Statistik periode: <span className="font-semibold text-foreground">{periodLabel}</span>
          </>
        }
        actions={
          <>
            <Button
              variant="outline"
              onClick={exportToExcel}
              disabled={filteredOrders.length === 0}
              title={`Download ${filteredOrders.length} order (${periodLabel}) sebagai Excel`}
            >
              <FileSpreadsheet />
              Download Excel
            </Button>
            <Button
              onClick={exportToPDF}
              disabled={filteredOrders.length === 0}
              title={`Download ${filteredOrders.length} order (${periodLabel}) sebagai PDF`}
            >
              <Download />
              Download PDF
            </Button>
          </>
        }
      />

      {/* Statistics */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-6">
        <StatCard tone="primary" label="Total Order" value={stats.total} icon={<Car />} />
        <StatCard label="Pending" value={stats.pending} icon={<Clock />} />
        <StatCard label="Ongoing" value={stats.ongoing} icon={<Car />} />
        <StatCard label="Completed" value={stats.completed} icon={<CheckCircle />} />
        <StatCard label="Cancelled" value={stats.cancelled} icon={<XCircle />} />
        <StatCard label="Revenue" value={formatCurrency(stats.totalRevenue)} icon={<DollarSign />} className="[&_p.tabular]:text-xl" />
      </div>

      <Card className="overflow-hidden">
        {/* Filter tanggal */}
        <div className="flex flex-col gap-3 border-b p-4 lg:flex-row lg:items-center">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <CalendarDays className="h-4 w-4 text-muted-foreground" />
            Periode
          </div>
          <div className="flex flex-wrap gap-1.5 rounded-lg bg-muted/60 p-1">
            {([
              ['today', 'Hari ini'],
              ['7days', '7 hari terakhir'],
              ['month', 'Bulan ini'],
              ['all', 'Semua'],
            ] as const).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => applyPreset(value)}
                aria-pressed={datePreset === value}
                className={cn(
                  'rounded-md px-3 py-1.5 text-sm font-semibold transition-colors',
                  datePreset === value ? 'bg-card text-primary shadow-sm' : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <Input
              type="date"
              value={dateFrom}
              max={dateTo || undefined}
              onChange={(e) => { setDatePreset('custom'); setDateFrom(e.target.value); }}
              aria-label="Dari tanggal"
              className="h-9 w-auto"
            />
            <span className="text-sm text-muted-foreground">s/d</span>
            <Input
              type="date"
              value={dateTo}
              min={dateFrom || undefined}
              onChange={(e) => { setDatePreset('custom'); setDateTo(e.target.value); }}
              aria-label="Sampai tanggal"
              className="h-9 w-auto"
            />
          </div>
          <div className="text-sm text-muted-foreground lg:ml-auto">
            <span className="font-bold text-foreground">{filteredOrders.length}</span> order · {formatCurrency(filteredTotal)}
          </div>
        </div>

        {/* Filter dan Search */}
        <div className="grid grid-cols-1 gap-3 border-b bg-muted/30 p-4 sm:grid-cols-2 lg:grid-cols-5">
          <Select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'all' | 'langsung' | 'booking')}
            aria-label="Tipe order"
          >
            <option value="all">Semua Tipe</option>
            <option value="langsung">Langsung (QR becak)</option>
            <option value="booking">Booking</option>
          </Select>
          <Select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
            aria-label="Sumber order"
          >
            <option value="all">Semua Sumber</option>
            {sourceOptions.map(s => (
              <option key={s || 'none'} value={s}>{sourceLabel(s)}</option>
            ))}
          </Select>
          <div className="relative sm:col-span-2 lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="text"
              placeholder="Cari nomor order, nama customer, atau driver..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as any)} aria-label="Filter status">
            <option value="all">Semua Status</option>
            <option value="pending">Pending</option>
            <option value="accepted">Diterima</option>
            <option value="ongoing">Sedang Berjalan</option>
            <option value="completed">Selesai</option>
            <option value="cancelled">Dibatalkan</option>
          </Select>
          <Select value={paymentFilter} onChange={(e) => setPaymentFilter(e.target.value as any)} aria-label="Filter pembayaran">
            <option value="all">Semua Payment</option>
            <option value="pending">Pending</option>
            <option value="paid">Lunas</option>
            <option value="failed">Gagal</option>
          </Select>
          <Select value={vehicleFilter} onChange={(e) => setVehicleFilter(e.target.value as any)} aria-label="Filter kendaraan">
            <option value="all">Semua Kendaraan</option>
            <option value="becak-listrik">Becak Listrik</option>
            <option value="delman">Delman</option>
          </Select>
          <Select value={tariffFilter} onChange={(e) => setTariffFilter(e.target.value)} aria-label="Filter tarif">
            <option value="all">Semua Tarif</option>
            {tariffs.map((t) => (
              <option key={t.id} value={t.name}>{t.name}</option>
            ))}
          </Select>
          <Button
            variant="outline"
            onClick={() => {
              setSearchTerm('');
              setStatusFilter('all');
              setPaymentFilter('all');
              setVehicleFilter('all');
              setTariffFilter('all');
              setTypeFilter('all');
              setSourceFilter('all');
              applyPreset('all');
            }}
          >
            <RotateCcw />
            Reset Filter
          </Button>
        </div>

        {/* Tabel Order */}
        {currentOrders.length > 0 ? (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Order Info</TableHead>
                <TableHead>Customer & Driver</TableHead>
                <TableHead>Trip Details</TableHead>
                <TableHead>Status & Payment</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {currentOrders.map((order) => (
                <TableRow key={order.id} className="align-top">
                  <TableCell className="align-top">
                    <div className="font-semibold">{order.orderNumber}</div>
                    <div className="text-muted-foreground">{formatDate(order.orderDate)}</div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1">
                      <span className={cn(
                        'rounded px-1.5 py-0.5 text-[10px] font-bold',
                        order.orderType === 'booking' ? 'bg-secondary text-primary' : 'bg-muted text-muted-foreground'
                      )}>
                        {order.orderType === 'booking' ? 'Booking' : 'Langsung'}
                      </span>
                      {order.source && (
                        <span className="rounded bg-brand-yellow-soft px-1.5 py-0.5 text-[10px] font-semibold text-amber-900" title={order.sourceRef || undefined}>
                          {sourceLabel(order.source)}{order.hotelName ? ` · ${order.hotelName}` : ''}
                        </span>
                      )}
                    </div>
                    {order.pickupTime && (
                      <div className="mt-1 text-xs text-muted-foreground">Pickup: {formatDate(order.pickupTime)}</div>
                    )}
                    {order.completionTime && (
                      <div className="text-xs text-muted-foreground">Selesai: {formatDate(order.completionTime)}</div>
                    )}
                  </TableCell>
                  <TableCell className="align-top">
                    <div className="flex items-center gap-1.5 font-medium">
                      <User className="h-3.5 w-3.5 text-muted-foreground" />
                      {order.customerName}
                    </div>
                    <div className="flex items-center gap-1.5 text-muted-foreground">
                      <Phone className="h-3.5 w-3.5" />
                      {order.customerPhone}
                    </div>
                    <div className="mt-2 font-semibold">
                      {order.driverName}
                      {order.vehicleCode && order.vehicleCode !== 'N/A' && (
                        <span className="ml-1.5 rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] font-semibold">{order.vehicleCode}</span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="align-top">
                    <div className="tabular text-muted-foreground">{order.distance}</div>
                    {order.orderType === 'booking' ? (
                      <div className="max-w-xs whitespace-normal text-muted-foreground">
                        {order.pickupName || '-'} <span className="text-muted-foreground/60">→</span> {order.destination}
                      </div>
                    ) : (
                      <div className="text-muted-foreground">{order.destination}</div>
                    )}
                    <div className="tabular mt-1 font-bold">{formatCurrency(order.price)}</div>
                    {order.tariffName && order.tariffName !== 'N/A' && (
                      <div className="mt-1 text-xs font-semibold text-primary">{order.tariffName}</div>
                    )}
                    {order.notes && <div className="mt-1 text-xs text-muted-foreground">{order.notes}</div>}
                  </TableCell>
                  <TableCell className="align-top">
                    <div className="flex flex-col items-start gap-1.5">
                      {pill(getStatusBadge(order.status).color, <>{getStatusBadge(order.status).icon}{getStatusBadge(order.status).text}</>)}
                      {pill(getPaymentBadge(order.paymentStatus).color, getPaymentBadge(order.paymentStatus).text)}
                      {order.rating && (
                        <div className="flex items-center text-xs text-muted-foreground">
                          <Star className="mr-1 h-3 w-3 text-amber-400" fill="currentColor" />
                          {order.rating}/5
                        </div>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <EmptyState
            icon={<Inbox />}
            title={filteredOrders.length === 0 ? 'Tidak ada order yang ditemukan' : 'Tidak ada data untuk halaman ini'}
            description={filteredOrders.length === 0 ? 'Coba ubah periode atau filter.' : undefined}
          />
        )}

        {/* Pagination */}
        {filteredOrders.length > 0 && (
          <TablePagination
            currentPage={currentPage}
            totalPages={totalPages}
            startIndex={startIndex}
            endIndex={endIndex}
            total={filteredOrders.length}
            unit="order"
            itemsPerPage={itemsPerPage}
            onItemsPerPageChange={setItemsPerPage}
            onPageChange={setCurrentPage}
          />
        )}
      </Card>
    </PageContainer>
  );
};

export default OrderManagement;
