import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Users, Download, Eye, CheckCircle, XCircle, Clock, Receipt, Search, Check, X, RefreshCcw } from 'lucide-react';
import { PageContainer, PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { EmptyState, ErrorState, InlineAlert } from '@/components/common/States';
import { StatGridSkeleton, TableSkeleton } from '@/components/common/Skeletons';
import { TablePagination } from '@/components/common/TablePagination';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Input, Label, Select, Textarea } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { adminAPI } from '../services/api';
import { showSuccess, showError } from '../utils/toast';

interface WithdrawalRequest {
  id: string;
  driverId: string;
  driverName: string;
  amount: number;
  requestDate: Date;
  status: 'pending' | 'approved' | 'rejected' | 'completed';
  approvedDate?: Date;
  rejectedDate?: Date;
  approvedBy?: string;
  rejectedBy?: string;
  reason?: string;
  bankAccount: {
    bankName: string;
    accountNumber: string;
    accountName: string;
  };
  driverBalance: number;
  totalEarnings: number;
  previousWithdrawals: number;
}

const mockWithdrawalRequests: WithdrawalRequest[] = [
  {
    id: 'W001',
    driverId: 'D001',
    driverName: 'Budi Santoso',
    amount: 500000,
    requestDate: new Date('2024-12-19T10:30:00'),
    status: 'pending',
    bankAccount: {
      bankName: 'Bank BCA',
      accountNumber: '1234567890',
      accountName: 'Budi Santoso'
    },
    driverBalance: 2450000,
    totalEarnings: 3120000,
    previousWithdrawals: 1200000
  },
  {
    id: 'W002',
    driverId: 'D002',
    driverName: 'Siti Rahma',
    amount: 300000,
    requestDate: new Date('2024-12-18T14:20:00'),
    status: 'approved',
    approvedDate: new Date('2024-12-19T09:15:00'),
    approvedBy: 'Admin GreenBecak',
    bankAccount: {
      bankName: 'OVO',
      accountNumber: '081234567890',
      accountName: 'Siti Rahma'
    },
    driverBalance: 1890000,
    totalEarnings: 3340000,
    previousWithdrawals: 1500000
  },
  {
    id: 'W003',
    driverId: 'D003',
    driverName: 'Ahmad Reza',
    amount: 750000,
    requestDate: new Date('2024-12-17T16:45:00'),
    status: 'rejected',
    rejectedDate: new Date('2024-12-18T11:30:00'),
    rejectedBy: 'Admin GreenBecak',
    reason: 'Saldo tidak mencukupi',
    bankAccount: {
      bankName: 'Bank Mandiri',
      accountNumber: '0987654321',
      accountName: 'Ahmad Reza'
    },
    driverBalance: 3200000,
    totalEarnings: 2860000,
    previousWithdrawals: 800000
  },
  {
    id: 'W004',
    driverId: 'D004',
    driverName: 'Dewi Lestari',
    amount: 400000,
    requestDate: new Date('2024-12-19T08:15:00'),
    status: 'pending',
    bankAccount: {
      bankName: 'DANA',
      accountNumber: '081234567891',
      accountName: 'Dewi Lestari'
    },
    driverBalance: 1800000,
    totalEarnings: 2680000,
    previousWithdrawals: 900000
  },
  {
    id: 'W005',
    driverId: 'D005',
    driverName: 'Joko Widodo',
    amount: 250000,
    requestDate: new Date('2024-12-16T12:00:00'),
    status: 'approved',
    approvedDate: new Date('2024-12-17T10:45:00'),
    approvedBy: 'Admin GreenBecak',
    bankAccount: {
      bankName: 'Bank BRI',
      accountNumber: '1122334455',
      accountName: 'Joko Widodo'
    },
    driverBalance: 950000,
    totalEarnings: 1960000,
    previousWithdrawals: 1000000
  }
];

const DetailRow: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="flex justify-between gap-4 py-2 text-sm">
    <dt className="text-muted-foreground">{label}</dt>
    <dd className="text-right font-semibold">{children}</dd>
  </div>
);

const WithdrawalManagement: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const navigate = useNavigate();
  const [requests, setRequests] = useState<WithdrawalRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<'all' | 'pending' | 'approved' | 'rejected' | 'completed'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedRequest, setSelectedRequest] = useState<WithdrawalRequest | null>(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [confirmAction, setConfirmAction] = useState<'approve' | 'reject' | 'complete' | null>(null);
  const [confirmRequest, setConfirmRequest] = useState<WithdrawalRequest | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(6);

  // Fetch withdrawal data from API
  const fetchWithdrawals = async () => {
    try {
      setLoading(true);
      setError(null);

      console.log('Fetching withdrawal data...');
      const response = await adminAPI.getWithdrawals();
      console.log('Withdrawal response:', response);

      // Transform API response to match interface
      const transformedData: WithdrawalRequest[] = (response.withdrawals || []).map((w: any) => ({
        id: w.id?.toString() || `withdrawal-${Date.now()}`,
        driverId: w.driver_id?.toString() || 'N/A',
        driverName: w.driver?.name || w.driver_name || 'Unknown Driver',
        amount: w.amount || 0,
        requestDate: w.created_at ? new Date(w.created_at) : new Date(),
        status: w.status || 'pending',
        approvedDate: w.approved_at ? new Date(w.approved_at) : undefined,
        rejectedDate: w.rejected_at ? new Date(w.rejected_at) : undefined,
        approvedBy: w.approved_by || 'Admin GreenBecak',
        rejectedBy: w.rejected_by || 'Admin GreenBecak',
        reason: w.notes || w.reason,
        bankAccount: {
          bankName: w.bank_name || 'N/A',
          accountNumber: w.account_number || 'N/A',
          accountName: w.account_name || 'N/A'
        },
        driverBalance: w.driver?.available_balance || w.driver?.total_earnings || 0,
        totalEarnings: w.driver?.total_earnings || 0,
        previousWithdrawals: w.driver?.completed_withdrawals || 0
      }));

      setRequests(transformedData);

    } catch (error: any) {
      console.error('Failed to fetch withdrawal data:', error);
      console.error('Error details:', {
        message: error.message,
        status: error.response?.status,
        statusText: error.response?.statusText,
        data: error.response?.data
      });

      // Provide specific error messages
      if (error.response?.status === 401) {
        setError('Anda harus login sebagai admin untuk mengakses data withdrawal');
      } else if (error.response?.status === 403) {
        setError('Anda tidak memiliki akses ke data withdrawal');
      } else if (error.code === 'ERR_NETWORK') {
        setError('Tidak dapat terhubung ke server. Pastikan backend sudah running di port 8080');
      } else if (error.response?.status === 500) {
        setError('Terjadi kesalahan internal server. Silakan coba lagi nanti.');
      } else {
        setError(error.response?.data?.message || 'Gagal memuat data withdrawal. Silakan coba lagi.');
      }

      // Fallback to mock data for development
      if (import.meta.env.DEV) {
        console.log('Using mock data as fallback...');
        setRequests(mockWithdrawalRequests);
      }
    } finally {
      setLoading(false);
    }
  };

  // Load data on component mount
  useEffect(() => {
    fetchWithdrawals();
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

  const filteredRequests = requests.filter(request => {
    const matchesStatus = filterStatus === 'all' || request.status === filterStatus;
    const matchesSearch = request.driverName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      request.id.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  // Pagination logic
  const totalPages = Math.ceil(filteredRequests.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const currentRequests = filteredRequests.slice(startIndex, endIndex);

  // Reset to first page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [filterStatus, searchTerm]);

  const stats = {
    total: requests.length,
    pending: requests.filter(r => r.status === 'pending').length,
    approved: requests.filter(r => r.status === 'approved').length,
    rejected: requests.filter(r => r.status === 'rejected').length,
    completed: requests.filter(r => r.status === 'completed').length,
    totalAmount: requests.reduce((sum, r) => sum + r.amount, 0),
    pendingAmount: requests.filter(r => r.status === 'pending').reduce((sum, r) => sum + r.amount, 0)
  };

  const handleApprove = async (requestId: string) => {
    try {
      await adminAPI.updateWithdrawal(requestId, {
        status: 'approved',
        approved_by: 'Admin GreenBecak'
      });

      // Update local state
      setRequests(prev => prev.map(req =>
        req.id === requestId
          ? { ...req, status: 'approved' as const, approvedDate: new Date(), approvedBy: 'Admin GreenBecak' }
          : req
      ));

      showSuccess('Withdrawal berhasil disetujui! Saldo driver telah terpotong.');
    } catch (error: any) {
      console.error('Failed to approve withdrawal:', error);
      if (error.response?.status === 401) {
        showError('Anda harus login sebagai admin untuk menyetujui withdrawal');
      } else if (error.response?.status === 403) {
        showError('Anda tidak memiliki akses untuk menyetujui withdrawal');
      } else if (error.code === 'ERR_NETWORK') {
        showError('Tidak dapat terhubung ke server. Pastikan backend sudah running');
      } else {
        showError(error.response?.data?.message || 'Gagal menyetujui withdrawal');
      }
    }
  };

  const handleReject = async (requestId: string, reason: string) => {
    try {
      await adminAPI.updateWithdrawal(requestId, {
        status: 'rejected',
        rejected_by: 'Admin GreenBecak',
        notes: reason
      });

      // Update local state
      setRequests(prev => prev.map(req =>
        req.id === requestId
          ? { ...req, status: 'rejected' as const, rejectedDate: new Date(), rejectedBy: 'Admin GreenBecak', reason }
          : req
      ));

      showSuccess('Withdrawal berhasil ditolak!');
    } catch (error: any) {
      console.error('Failed to reject withdrawal:', error);
      if (error.response?.status === 401) {
        showError('Anda harus login sebagai admin untuk menolak withdrawal');
      } else if (error.response?.status === 403) {
        showError('Anda tidak memiliki akses untuk menolak withdrawal');
      } else if (error.code === 'ERR_NETWORK') {
        showError('Tidak dapat terhubung ke server. Pastikan backend sudah running');
      } else {
        showError(error.response?.data?.message || 'Gagal menolak withdrawal');
      }
    }
  };

  const handleMarkAsCompleted = async (requestId: string) => {
    try {
      await adminAPI.updateWithdrawal(requestId, {
        status: 'completed'
      });

      // Update local state
      setRequests(prev => prev.map(req =>
        req.id === requestId
          ? { ...req, status: 'completed' as const }
          : req
      ));

      showSuccess('Withdrawal berhasil ditandai sebagai selesai! Transfer dana telah dikonfirmasi.');
    } catch (error: any) {
      console.error('Failed to mark withdrawal as completed:', error);
      if (error.response?.status === 401) {
        showError('Anda harus login sebagai admin untuk mengubah status withdrawal');
      } else if (error.response?.status === 403) {
        showError('Anda tidak memiliki akses untuk mengubah status withdrawal');
      } else if (error.code === 'ERR_NETWORK') {
        showError('Tidak dapat terhubung ke server. Pastikan backend sudah running');
      } else {
        showError(error.response?.data?.message || 'Gagal mengubah status withdrawal');
      }
    }
  };

  const openDetailModal = (request: WithdrawalRequest) => {
    setSelectedRequest(request);
    setShowDetailModal(true);
  };

  const openConfirmModal = (action: 'approve' | 'reject' | 'complete', request: WithdrawalRequest) => {
    setConfirmAction(action);
    setConfirmRequest(request);
    setRejectReason('');
    setShowConfirmModal(true);
  };

  const closeConfirmModal = () => {
    setShowConfirmModal(false);
    setConfirmAction(null);
    setConfirmRequest(null);
    setRejectReason('');
  };

  const handleConfirmAction = async () => {
    if (!confirmRequest || !confirmAction) return;

    try {
      if (confirmAction === 'approve') {
        await handleApprove(confirmRequest.id);
      } else if (confirmAction === 'reject') {
        await handleReject(confirmRequest.id, rejectReason || 'Ditolak oleh admin');
      } else if (confirmAction === 'complete') {
        await handleMarkAsCompleted(confirmRequest.id);
      }
      closeConfirmModal();
    } catch (error) {
      // Error handling is already done in the individual functions
      console.error('Error in confirm action:', error);
    }
  };

  const statusLabel = (status: string) =>
    status === 'approved' ? 'Disetujui' :
      status === 'pending' ? 'Pending' :
        status === 'completed' ? 'Selesai' : 'Ditolak';

  const statusVariant = (status: string) =>
    status === 'approved' ? 'info' :
      status === 'pending' ? 'warning' :
        status === 'completed' ? 'success' : 'danger';


  const content = (
    <>
      {!embedded && (
        <div className="mb-6">
          <Button variant="ghost" size="sm" className="-ml-2 mb-3 text-muted-foreground" onClick={() => navigate('/admin/finance')}>
            <ArrowLeft />
            Kembali ke Financial Management
          </Button>
          <PageHeader
            className="mb-0"
            title="Penarikan Dana"
            description="Kelola permintaan penarikan saldo driver"
            actions={
              <>
                <Button variant="outline" onClick={fetchWithdrawals} disabled={loading}>
                  <RefreshCcw className={cn(loading && 'animate-spin')} />
                  {loading ? 'Memuat…' : 'Refresh'}
                </Button>
                <Button onClick={() => window.print()}>
                  <Download />
                  Export Laporan
                </Button>
              </>
            }
          />
        </div>
      )}

      {/* Error State */}
      {error && !loading && (
        <ErrorState className="mb-6" title="Data withdrawal gagal dimuat" message={`Error: ${error}`} onRetry={fetchWithdrawals} />
      )}

      {/* Statistics */}
      {loading ? (
        <StatGridSkeleton count={5} className="mb-6 xl:grid-cols-5" />
      ) : (
        <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-5">
          <StatCard label="Total Permintaan" value={stats.total} icon={<Receipt />} />
          <StatCard
            tone="primary"
            label="Pending"
            value={stats.pending}
            icon={<Clock />}
            hint={`${formatCurrency(stats.pendingAmount)} total`}
          />
          <StatCard label="Disetujui" value={stats.approved} icon={<CheckCircle />} />
          <StatCard label="Ditolak" value={stats.rejected} icon={<XCircle />} />
          <StatCard label="Selesai" value={stats.completed} icon={<CheckCircle />} />
        </div>
      )}

      <Card className="overflow-hidden">
        {/* Filters */}
        <div className="flex flex-col gap-3 border-b p-4 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="text"
                placeholder="Cari driver atau ID..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9 sm:w-64"
              />
            </div>
            <Select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value as any)} className="sm:w-44" aria-label="Filter status">
              <option value="all">Semua Status</option>
              <option value="pending">Pending</option>
              <option value="approved">Disetujui</option>
              <option value="rejected">Ditolak</option>
              <option value="completed">Selesai</option>
            </Select>
          </div>
          {embedded && (
            <div className="flex gap-2">
              <Button variant="outline" onClick={fetchWithdrawals} disabled={loading}>
                <RefreshCcw className={cn(loading && 'animate-spin')} />
                {loading ? 'Memuat…' : 'Refresh'}
              </Button>
              <Button onClick={() => window.print()}>
                <Download />
                Export Laporan
              </Button>
            </div>
          )}
        </div>

        {/* Withdrawal Requests Table */}
        {loading ? (
          <TableSkeleton rows={6} columns={6} withCard={false} />
        ) : currentRequests.length > 0 ? (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Driver</TableHead>
                <TableHead>Jumlah</TableHead>
                <TableHead>Bank</TableHead>
                <TableHead>Tanggal Request</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {currentRequests.map((request) => (
                <TableRow key={request.id}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-secondary text-primary">
                        <Users className="h-4 w-4" />
                      </span>
                      <div>
                        <div className="font-semibold">{request.driverName}</div>
                        <div className="text-xs text-muted-foreground">ID: {request.driverId}</div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="tabular font-bold">{formatCurrency(request.amount)}</div>
                    <div className="tabular text-xs text-muted-foreground">Saldo: {formatCurrency(request.driverBalance)}</div>
                  </TableCell>
                  <TableCell>
                    <div className="font-medium">{request.bankAccount.bankName}</div>
                    <div className="font-mono text-xs text-muted-foreground">{request.bankAccount.accountNumber}</div>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{formatDate(request.requestDate)}</TableCell>
                  <TableCell>
                    <Badge variant={statusVariant(request.status)} dot>{statusLabel(request.status)}</Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center justify-end gap-1.5">
                      <Button variant="ghost" size="icon-sm" onClick={() => openDetailModal(request)} aria-label="Lihat detail" title="Lihat detail">
                        <Eye />
                      </Button>
                      {request.status === 'pending' && (
                        <>
                          <Button size="sm" onClick={() => openConfirmModal('approve', request)} title="Approve">
                            <Check />
                            Setuju
                          </Button>
                          <Button size="sm" variant="destructive" onClick={() => openConfirmModal('reject', request)} title="Reject">
                            <X />
                            Tolak
                          </Button>
                        </>
                      )}
                      {request.status === 'approved' && (
                        <Button size="sm" variant="secondary" onClick={() => openConfirmModal('complete', request)} title="Mark as Completed">
                          <CheckCircle />
                          Selesai
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <EmptyState
            icon={<Receipt />}
            title="Tidak ada data withdrawal"
            description={
              filteredRequests.length === 0
                ? 'Belum ada permintaan withdrawal yang ditemukan.'
                : 'Tidak ada data yang sesuai dengan filter yang dipilih.'
            }
          />
        )}

        {/* Pagination */}
        {!loading && totalPages > 1 && (
          <TablePagination
            currentPage={currentPage}
            totalPages={totalPages}
            startIndex={startIndex}
            endIndex={endIndex}
            total={filteredRequests.length}
            unit="hasil"
            onPageChange={setCurrentPage}
          />
        )}
      </Card>

      {/* Detail Modal */}
      <Dialog open={showDetailModal && !!selectedRequest} onOpenChange={setShowDetailModal}>
        <DialogContent className="max-w-2xl">
          {selectedRequest && (
            <>
              <DialogHeader>
                <div className="flex flex-wrap items-center gap-3">
                  <DialogTitle>Detail Penarikan</DialogTitle>
                  <Badge variant={statusVariant(selectedRequest.status)} dot>{statusLabel(selectedRequest.status)}</Badge>
                </div>
                <DialogDescription>ID: {selectedRequest.id}</DialogDescription>
              </DialogHeader>

              <div className="grid gap-6 md:grid-cols-2">
                <section>
                  <h4 className="mb-1 text-sm font-bold">Informasi Driver</h4>
                  <dl className="divide-y">
                    <DetailRow label="Nama">{selectedRequest.driverName}</DetailRow>
                    <DetailRow label="ID Driver">{selectedRequest.driverId}</DetailRow>
                    <DetailRow label="Saldo Saat Ini">{formatCurrency(selectedRequest.driverBalance)}</DetailRow>
                    <DetailRow label="Total Pendapatan">{formatCurrency(selectedRequest.totalEarnings)}</DetailRow>
                    <DetailRow label="Penarikan Sebelumnya">{formatCurrency(selectedRequest.previousWithdrawals)}</DetailRow>
                    <DetailRow label="Persentase Penarikan">{((selectedRequest.amount / selectedRequest.totalEarnings) * 100).toFixed(1)}%</DetailRow>
                  </dl>
                </section>

                <section>
                  <h4 className="mb-1 text-sm font-bold">Informasi Penarikan</h4>
                  <dl className="divide-y">
                    <DetailRow label="ID Withdrawal">{selectedRequest.id}</DetailRow>
                    <DetailRow label="Jumlah">{formatCurrency(selectedRequest.amount)}</DetailRow>
                    <DetailRow label="Tanggal Request">{formatDate(selectedRequest.requestDate)}</DetailRow>
                    <DetailRow label="Status">
                      <Badge variant={statusVariant(selectedRequest.status)}>{statusLabel(selectedRequest.status)}</Badge>
                    </DetailRow>
                    {selectedRequest.approvedDate && (
                      <DetailRow label="Tanggal Disetujui">{formatDate(selectedRequest.approvedDate)}</DetailRow>
                    )}
                    {selectedRequest.approvedBy && <DetailRow label="Disetujui Oleh">{selectedRequest.approvedBy}</DetailRow>}
                    {selectedRequest.rejectedDate && (
                      <DetailRow label="Tanggal Ditolak">{formatDate(selectedRequest.rejectedDate)}</DetailRow>
                    )}
                    {selectedRequest.rejectedBy && <DetailRow label="Ditolak Oleh">{selectedRequest.rejectedBy}</DetailRow>}
                    {selectedRequest.status === 'completed' && (
                      <DetailRow label="Status Transfer"><span className="text-primary">Transfer dana telah selesai</span></DetailRow>
                    )}
                  </dl>
                </section>

                <section>
                  <h4 className="mb-1 text-sm font-bold">Informasi Bank</h4>
                  <dl className="divide-y">
                    <DetailRow label="Bank/E-Wallet">{selectedRequest.bankAccount.bankName}</DetailRow>
                    <DetailRow label="Nomor Rekening/ID"><span className="font-mono">{selectedRequest.bankAccount.accountNumber}</span></DetailRow>
                    <DetailRow label="Nama Pemilik">{selectedRequest.bankAccount.accountName}</DetailRow>
                  </dl>
                </section>

                <section>
                  <h4 className="mb-1 text-sm font-bold">Ringkasan Keuangan</h4>
                  <dl className="divide-y">
                    <DetailRow label="Total Pendapatan">{formatCurrency(selectedRequest.totalEarnings)}</DetailRow>
                    <DetailRow label="Penarikan Sebelumnya">{formatCurrency(selectedRequest.previousWithdrawals)}</DetailRow>
                    <DetailRow label="Saldo Setelah Penarikan">{formatCurrency(selectedRequest.driverBalance - selectedRequest.amount)}</DetailRow>
                  </dl>
                </section>
              </div>

              {selectedRequest.status === 'rejected' && selectedRequest.reason && (
                <InlineAlert tone="error">
                  <p className="font-bold">Alasan Penolakan</p>
                  <p className="mt-0.5 font-normal">{selectedRequest.reason}</p>
                </InlineAlert>
              )}

              {selectedRequest.status === 'completed' && (
                <InlineAlert tone="success">
                  <p className="font-bold">Transfer Dana Selesai</p>
                  <p className="mt-0.5 font-normal">Dana telah berhasil ditransfer ke rekening driver. Proses withdrawal telah selesai.</p>
                </InlineAlert>
              )}

              {selectedRequest.status === 'pending' && (
                <DialogFooter className="border-t pt-4">
                  <Button variant="outline" className="border-red-200 text-red-700 hover:bg-red-50" onClick={() => openConfirmModal('reject', selectedRequest)}>
                    Tolak
                  </Button>
                  <Button onClick={() => openConfirmModal('approve', selectedRequest)}>Setujui</Button>
                </DialogFooter>
              )}
              {selectedRequest.status === 'approved' && (
                <DialogFooter className="border-t pt-4">
                  <Button onClick={() => openConfirmModal('complete', selectedRequest)}>Tandai Selesai</Button>
                </DialogFooter>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Confirmation Modal */}
      <Dialog open={showConfirmModal && !!confirmRequest} onOpenChange={(open) => { if (!open) closeConfirmModal(); }}>
        <DialogContent>
          {confirmRequest && (
            <>
              <DialogHeader>
                <DialogTitle>
                  {confirmAction === 'approve' && 'Konfirmasi Persetujuan'}
                  {confirmAction === 'reject' && 'Konfirmasi Penolakan'}
                  {confirmAction === 'complete' && 'Konfirmasi Penyelesaian'}
                </DialogTitle>
              </DialogHeader>

              <dl className="divide-y rounded-xl bg-muted/60 px-4 py-1">
                <DetailRow label="Driver">{confirmRequest.driverName}</DetailRow>
                <DetailRow label="Jumlah">{formatCurrency(confirmRequest.amount)}</DetailRow>
                <DetailRow label="Bank">{confirmRequest.bankAccount.bankName} - {confirmRequest.bankAccount.accountNumber}</DetailRow>
              </dl>

              {confirmAction === 'approve' && (
                <InlineAlert tone="success">
                  Dengan menyetujui withdrawal ini, saldo driver akan terpotong sebesar {formatCurrency(confirmRequest.amount)}.
                </InlineAlert>
              )}

              {confirmAction === 'reject' && (
                <>
                  <InlineAlert tone="error">
                    Dengan menolak withdrawal ini, driver akan menerima notifikasi penolakan.
                  </InlineAlert>
                  <div className="space-y-1.5">
                    <Label htmlFor="reject-reason">Alasan Penolakan (Opsional)</Label>
                    <Textarea
                      id="reject-reason"
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      placeholder="Masukkan alasan penolakan..."
                      rows={3}
                    />
                  </div>
                </>
              )}

              {confirmAction === 'complete' && (
                <InlineAlert tone="info">
                  Dengan menandai sebagai selesai, Anda mengkonfirmasi bahwa transfer dana telah dilakukan ke rekening driver.
                </InlineAlert>
              )}

              <DialogFooter>
                <Button variant="outline" onClick={closeConfirmModal}>Batal</Button>
                <Button variant={confirmAction === 'reject' ? 'destructive' : 'default'} onClick={handleConfirmAction}>
                  {confirmAction === 'approve' && 'Setujui'}
                  {confirmAction === 'reject' && 'Tolak'}
                  {confirmAction === 'complete' && 'Tandai Selesai'}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );

  return embedded ? <div>{content}</div> : <PageContainer>{content}</PageContainer>;
};

export default WithdrawalManagement;
