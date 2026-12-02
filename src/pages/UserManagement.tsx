import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Edit3, Trash2, Plus, Users, Phone, Car, CheckSquare, Shield, Key, QrCode, Download, Copy, AlertTriangle, Search } from 'lucide-react';
import { PageContainer, PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { EmptyState, ErrorState, InlineAlert } from '@/components/common/States';
import { DashboardPageSkeleton } from '@/components/common/Skeletons';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { adminAPI } from '../services/api';
import { showSuccess, showError } from '../utils/toast';
import { useAuth } from '../context/AuthContext';
import { TablePagination } from '@/components/common/TablePagination';
import { QRCodeSVG, QRCodeCanvas } from 'qrcode.react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  username: string;
  role: 'admin' | 'driver' | 'customer';
  vehicleType?: 'becak-listrik' | 'delman';
  vehicleCode?: string;
  /** Kode driver — dipakai backend untuk mencocokkan order dari QR */
  driverCode?: string;
  licenseNumber?: string;
  address: string;
  emergencyContact?: string;
  emergencyPhone?: string;
  status: 'active' | 'inactive';
  totalTrips?: number;
  totalEarnings?: number;
  lastLogin?: Date;
  joinDate?: Date;
  created_at?: Date;
  driver?: {
    vehicle_number: string;
    vehicle_type: string;
    id_card: string;
    total_trips: number;
    total_earnings: number;
  };
}

type QRMode = 'pilih' | 'langsung' | 'booking';

type QRModeInfo = {
  path: string;
  label: string;
  badge: string;
  tagline: string;
  file: string;
  /** Warna label mode di kartu cetak (hex untuk canvas, rgb untuk PDF) */
  color: string;
  rgb: [number, number, number];
  /** Teks kartu QR statis (tanpa kode becak) */
  staticTitle: string;
  staticTagline: string;
  /** Keterangan di jendela QR driver */
  description: string;
};

const QR_MODES: Record<QRMode, QRModeInfo> = {
  // Default: penumpang memilih sendiri Paket Trip (/pesan) atau Order Manual (/booking)
  pilih: {
    path: '/scan',
    label: 'Pilih Layanan',
    badge: 'PAKET TRIP · ORDER MANUAL',
    tagline: 'Scan · pilih paket trip atau order manual',
    file: 'Pilih',
    color: '#a16207',
    rgb: [161, 98, 7],
    staticTitle: 'PESAN BECAK',
    staticTagline: 'Scan · pilih paket trip atau order manual',
    description: 'Scan untuk memilih layanan: Paket Trip (harga paket) atau Order Manual (tujuan di peta), order langsung ke becak ',
  },
  langsung: {
    path: '/pesan',
    label: 'Mode Langsung',
    badge: 'PESAN LANGSUNG',
    tagline: 'Scan untuk memesan perjalanan',
    file: 'Langsung',
    color: '#264A7C',
    rgb: [38, 74, 124],
    staticTitle: 'PESAN SEKARANG',
    staticTagline: 'Scan untuk memesan perjalanan',
    description: 'Scan untuk pesan langsung (harga paket) dengan becak ',
  },
  booking: {
    path: '/booking',
    label: 'Booking per km',
    badge: 'BOOKING PER KM',
    tagline: 'Scan · pilih tujuan · harga per km',
    file: 'Booking',
    color: '#047857',
    rgb: [4, 120, 87],
    staticTitle: 'BOOKING BECAK',
    staticTagline: 'Scan · masukkan kode becak · pilih tujuan',
    description: 'Scan untuk booking per km: penumpang memilih tujuan di peta, harga dihitung sesuai rute, order langsung ke becak ',
  },
};

const UserManagement: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [roleFilter, setRoleFilter] = useState<'all' | 'admin' | 'driver' | 'customer'>('all');
  const [showSuccessMessage, setShowSuccessMessage] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [confirmAction, setConfirmAction] = useState<'delete' | 'resetPassword' | 'toggleStatus' | null>(null);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [resetResult, setResetResult] = useState<{ name: string; username: string; password: string } | null>(null);
  const [showQRModal, setShowQRModal] = useState(false);
  const [selectedDriverCode, setSelectedDriverCode] = useState<string>('');
  const [selectedDriverName, setSelectedDriverName] = useState<string>('');
  const [bulkQRValue, setBulkQRValue] = useState<string>('');
  // Jenis QR yang dibuat: pilih layanan (/scan, default), mode langsung (/pesan) atau booking per km (/booking)
  const [qrMode, setQrModeState] = useState<QRMode>(() => {
    try {
      const saved = localStorage.getItem('admin:qrMode');
      return saved && saved in QR_MODES ? (saved as QRMode) : 'pilih';
    } catch {
      return 'pilih';
    }
  });
  const setQrMode = (m: QRMode) => {
    setQrModeState(m);
    try {
      localStorage.setItem('admin:qrMode', m);
    } catch {
      /* abaikan */
    }
  };
  const qrInfo = QR_MODES[qrMode];

  // Pilihan jenis QR (dipakai di header tabel & jendela QR driver)
  const renderQRModeToggle = () => (
    <div className="inline-flex items-center rounded-lg border bg-muted/60 p-0.5" role="group" aria-label="Jenis QR">
      <span className="px-2 text-xs font-medium text-muted-foreground">Jenis QR:</span>

      {(Object.keys(QR_MODES) as QRMode[]).map(m => (
        <button
          key={m}
          type="button"
          onClick={() => setQrMode(m)}
          aria-pressed={qrMode === m}
          className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
            qrMode === m ? 'bg-card text-primary shadow-sm' : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          {QR_MODES[m].label}
        </button>
      ))}
    </div>
  );
  
  // Helper untuk format tanggal yang aman terhadap undefined/string
  const formatDate = (date: any) => {
    if (!date) return '-';
    const d = date instanceof Date ? date : new Date(date);
    return isNaN(d.getTime()) ? '-' : d.toLocaleDateString('id-ID');
  };
  
  // Fetch users from backend
  const fetchUsers = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const response = await adminAPI.getUsers();
      console.log('Raw users data:', response.users);
      
             const normalized = (response.users || []).map((u: any) => ({
         ...u,
         id: String(u.id),
         name: u.name || '',
         username: u.username || '',
         email: u.email || '',
         phone: u.phone || '',
         address: u.address || '',
         driverCode: u.driver?.driver_code,
         // Map status from is_active boolean to status string
         status: u.is_active ? 'active' : 'inactive',
         // Map driver data to user fields
         vehicleType: u.driver?.vehicle_type === 'andong' ? 'delman' : 
                     u.driver?.vehicle_type === 'becak_listrik' ? 'becak-listrik' : 
                     u.driver?.vehicle_type === 'becak_motor' ? 'becak-listrik' : 
                     u.driver?.vehicle_type === 'becak_manual' ? 'becak-listrik' : undefined,
         vehicleCode: u.driver?.vehicle_number,
         licenseNumber: u.driver?.id_card,
         totalTrips: u.driver?.total_trips,
         totalEarnings: u.driver?.total_earnings,
         joinDate: u?.created_at ? new Date(u.created_at) : undefined,
         lastLogin: u?.lastLogin ? new Date(u.lastLogin) : undefined,
       }));
      
      console.log('Normalized users data:', normalized);
      setUsers(normalized);
      
    } catch (error: any) {
      console.error('Failed to fetch users:', error);
      
      // If it's an authentication error, show specific message
      if (error.response?.status === 401) {
        setError('Anda harus login sebagai admin untuk mengakses data user');
      } else if (error.response?.status === 403) {
        setError('Anda tidak memiliki akses ke halaman ini');
      } else if (error.response?.status === 404) {
        setError('Endpoint admin users belum tersedia di backend');
      } else if (error.code === 'ERR_NETWORK') {
        setError('Tidak dapat terhubung ke server. Pastikan backend sudah running dan dapat diakses.');
      } else {
        setError(error.response?.data?.message || 'Gagal mengambil data user');
      }
    } finally {
      setLoading(false);
    }
  };

  // Load users on component mount
  useEffect(() => {
    fetchUsers();
  }, []);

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

  const filteredUsers = users.filter(user => {
    const term = searchTerm.trim().toLowerCase();
    const matchesSearch = !term || [user.name, user.username, user.email, user.phone, user.driverCode, user.vehicleCode]
      .some(field => (field || '').toLowerCase().includes(term));
    const matchesStatus = statusFilter === 'all' || user.status === statusFilter;
    const matchesRole = roleFilter === 'all' || user.role === roleFilter;
    return matchesSearch && matchesStatus && matchesRole;
  });

  // Pagination logic
  const totalPages = Math.ceil(filteredUsers.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const currentUsers = filteredUsers.slice(startIndex, endIndex);

  // Reset to first page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, statusFilter, roleFilter, itemsPerPage]);

  const handleEdit = (userId: string) => {
    // Navigate to edit user page
    navigate(`/admin/edit-user/${userId}`);
  };

  const openConfirmModal = (action: 'delete' | 'resetPassword' | 'toggleStatus', userId: string) => {
    setConfirmAction(action);
    setSelectedUserId(userId);
    setShowConfirmModal(true);
  };

  const closeConfirmModal = () => {
    setShowConfirmModal(false);
    setConfirmAction(null);
    setSelectedUserId(null);
  };

  const handleConfirmAction = async () => {
    if (!selectedUserId || !confirmAction) return;
    const target = users.find(u => u.id === selectedUserId);

    try {
      setActionLoading(true);
      if (confirmAction === 'delete') {
        await adminAPI.deleteUser(selectedUserId);
        setUsers(prev => prev.filter(user => user.id !== selectedUserId));
        showSuccess('User berhasil dihapus!');
      } else if (confirmAction === 'resetPassword') {
        const response = await adminAPI.resetUserPassword(selectedUserId);
        if (response.newPassword) {
          setResetResult({
            name: target?.name || '',
            username: target?.username || '',
            password: response.newPassword,
          });
        } else {
          showSuccess('Password berhasil direset');
        }
      } else if (confirmAction === 'toggleStatus' && target) {
        const newStatus = target.status === 'active' ? 'inactive' : 'active';
        await adminAPI.updateUser(selectedUserId, { is_active: newStatus === 'active' });
        setUsers(prev => prev.map(u => (u.id === selectedUserId ? { ...u, status: newStatus } : u)));
        showSuccess(`${target.name} sekarang ${newStatus === 'active' ? 'aktif' : 'tidak aktif'}`);
      }
    } catch (error: any) {
      console.error('Failed to perform action:', error);

      if (error.response?.status === 401) {
        showError('Anda harus login sebagai admin untuk melakukan aksi ini');
      } else if (error.response?.status === 403) {
        showError('Anda tidak memiliki akses untuk melakukan aksi ini');
      } else if (error.code === 'ERR_NETWORK') {
        showError('Tidak dapat terhubung ke server. Pastikan backend sudah running');
      } else {
        showError(error.response?.data?.error || error.response?.data?.message || 'Gagal melakukan aksi');
      }
    } finally {
      setActionLoading(false);
      closeConfirmModal();
    }
  };

  const isCurrentUser = (userId: string) => !!currentUser && String(currentUser.id) === userId;

  const copyResetPassword = async () => {
    if (!resetResult) return;
    try {
      await navigator.clipboard.writeText(resetResult.password);
      showSuccess('Password disalin');
    } catch {
      showError('Gagal menyalin, silakan salin manual');
    }
  };

  const handleDelete = (userId: string) => {
    openConfirmModal('delete', userId);
  };

  const handleStatusToggle = (userId: string) => {
    openConfirmModal('toggleStatus', userId);
  };

  const handleResetPassword = (userId: string) => {
    openConfirmModal('resetPassword', userId);
  };

  /** Kode yang dipakai di QR: driver_code (dicocokkan backend), fallback ke nomor kendaraan */
  const getQRCode = (user: User) => user.driverCode || user.vehicleCode || '';

  // Generate QR Code for driver
  const handleGenerateQR = (driverCode: string, driverName: string) => {
    if (!driverCode) {
      showError('Driver code tidak tersedia');
      return;
    }
    setSelectedDriverCode(driverCode);
    setSelectedDriverName(driverName);
    setShowQRModal(true);
  };

  // Generate QR code value - link ke halaman pesan dengan driver_code
  const generateQRValue = () => {
    const baseUrl = window.location.origin;
    return `${baseUrl}${qrInfo.path}?code=${encodeURIComponent(selectedDriverCode)}`;
  };

  // Download QR code as image
  const downloadQRCode = () => {
    const svg = document.querySelector('.qr-code-svg') as HTMLElement;
    if (!svg) return;

    const svgData = new XMLSerializer().serializeToString(svg);
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const img = new Image();
    
    img.onload = () => {
      canvas.width = img.width;
      canvas.height = img.height;
      ctx?.drawImage(img, 0, 0);
      const pngFile = canvas.toDataURL('image/png');
      const downloadLink = document.createElement('a');
      downloadLink.download = `qrcode-${qrInfo.file}-${selectedDriverCode}.png`;
      downloadLink.href = pngFile;
      downloadLink.click();
    };
    
    img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svgData)));
  };

  // Download QR code as a card (PNG with text)
  const downloadQRCard = () => {
    const svg = document.querySelector('.qr-code-svg') as HTMLElement;
    if (!svg) return;

    const svgData = new XMLSerializer().serializeToString(svg);
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const img = new Image();
    
    img.onload = () => {
      // Set canvas size for the card
      const cardWidth = 400;
      const cardHeight = 600;
      canvas.width = cardWidth;
      canvas.height = cardHeight;
      
      // Draw background
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, cardWidth, cardHeight);
        
        // Draw Border
        ctx.strokeStyle = '#264A7C';
        ctx.lineWidth = 10;
        ctx.strokeRect(5, 5, cardWidth - 10, cardHeight - 10);
        
        // Draw Header
        ctx.fillStyle = '#264A7C';
        ctx.fillRect(0, 0, cardWidth, 80);
        
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 24px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('BECAKJOGJA', cardWidth / 2, 50);
        
        // Draw QR Code (centered)
        const qrSize = 300;
        ctx.drawImage(img, (cardWidth - qrSize) / 2, 100, qrSize, qrSize);
        
        // Draw Driver Info
        ctx.fillStyle = '#333333';
        ctx.font = 'bold 20px Arial';
        ctx.fillText(selectedDriverName.toUpperCase(), cardWidth / 2, 450);
        
        ctx.font = 'bold 22px Arial';
        ctx.fillStyle = '#264A7C';
        ctx.fillText(selectedDriverCode, cardWidth / 2, 490);
        
        // Draw Footer info
        ctx.font = '14px Arial';
        ctx.fillStyle = '#666666';
        ctx.fillText(qrInfo.tagline, cardWidth / 2, 550);

        // Label mode supaya kartu langsung & booking tidak tertukar saat dicetak
        ctx.font = 'bold 13px Arial';
        ctx.fillStyle = qrInfo.color;
        ctx.fillText(qrInfo.badge, cardWidth / 2, 520);

        const pngFile = canvas.toDataURL('image/png');
        const downloadLink = document.createElement('a');
        downloadLink.download = `QR-Card-${qrInfo.file}-${selectedDriverCode}.png`;
        downloadLink.href = pngFile;
        downloadLink.click();
      }
    };
    
    img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svgData)));
  };

  const downloadBulkQR = async () => {
    const driverList = users.filter(user => user.role === 'driver' && getQRCode(user));
    if (driverList.length === 0) {
      showError('Tidak ada driver dengan kode driver yang ditemukan');
      return;
    }

    try {
      showSuccess(`Menyiapkan ${driverList.length} kartu QR...`);
      const doc = new jsPDF({
        orientation: 'p',
        unit: 'mm',
        format: [100, 150]
      });

      for (let i = 0; i < driverList.length; i++) {
        const driver = driverList[i];
        if (i > 0) doc.addPage([100, 150], 'p');

        // Draw Card Background/Border
        doc.setDrawColor(38, 74, 124); // #264A7C
        doc.setLineWidth(1);
        doc.rect(2, 2, 96, 146);

        // Draw Header
        doc.setFillColor(38, 74, 124);
        doc.rect(2, 2, 96, 20, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(18);
        doc.text('BECAKJOGJA', 50, 15, { align: 'center' });

        // Update hidden QR Canvas and wait for it to render
        const qrValue = `${window.location.origin}${qrInfo.path}?code=${encodeURIComponent(getQRCode(driver))}`;
        setBulkQRValue(qrValue);
        
        // Sedikit delay agar React merender canvas terbaru
        await new Promise(resolve => setTimeout(resolve, 150));
        
        const canvas = document.getElementById('bulk-qr-canvas') as HTMLCanvasElement;
        if (canvas) {
          const qrDataUrl = canvas.toDataURL('image/png');
          doc.addImage(qrDataUrl, 'PNG', 15, 30, 70, 70);
        }

        // Driver Info
        doc.setTextColor(51, 51, 51);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(12);
        doc.text(driver.name.toUpperCase(), 50, 115, { align: 'center' });
        
        doc.setTextColor(38, 74, 124);
        doc.setFontSize(16);
        doc.text(getQRCode(driver), 50, 125, { align: 'center' });

        doc.setTextColor(102, 102, 102);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        doc.text(qrInfo.tagline, 50, 140, { align: 'center' });

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(...qrInfo.rgb);
        doc.text(qrInfo.badge, 50, 132, { align: 'center' });
      }

      doc.save(`Bulk_QR_${qrInfo.file}_BecakJogja_${new Date().toISOString().split('T')[0]}.pdf`);
      showSuccess('Bulk QR berhasil diunduh (PDF)');
    } catch (err) {
      console.error(err);
      showError('Gagal melakukan bulk download');
    }
  };

  const downloadStaticQR = async () => {
    try {
      // ?src=qr-statis supaya order dari QR ini tercatat sumbernya
      const staticUrl = `https://becakjogja.id${qrInfo.path}?src=qr-statis`;
      setBulkQRValue(staticUrl);
      
      showSuccess('Menyiapkan QR Statis...');
      
      // Delay agar canvas update
      await new Promise(resolve => setTimeout(resolve, 300));
      
      const canvas = document.getElementById('bulk-qr-canvas') as HTMLCanvasElement;
      if (!canvas) return;
      
      const cardCanvas = document.createElement('canvas');
      const ctx = cardCanvas.getContext('2d');
      const cardWidth = 400;
      const cardHeight = 600;
      cardCanvas.width = cardWidth;
      cardCanvas.height = cardHeight;
      
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, cardWidth, cardHeight);
        ctx.strokeStyle = '#264A7C';
        ctx.lineWidth = 10;
        ctx.strokeRect(5, 5, cardWidth - 10, cardHeight - 10);
        
        ctx.fillStyle = '#264A7C';
        ctx.fillRect(0, 0, cardWidth, 80);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 24px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('BECAKJOGJA', cardWidth / 2, 50);
        
        ctx.drawImage(canvas, 50, 100, 300, 300);
        
        ctx.fillStyle = '#333333';
        ctx.font = 'bold 24px Arial';
        ctx.fillText(qrInfo.staticTitle, cardWidth / 2, 480);

        ctx.font = '14px Arial';
        ctx.fillStyle = '#666666';
        ctx.fillText(qrInfo.staticTagline, cardWidth / 2, 540);

        const pngFile = cardCanvas.toDataURL('image/png');
        const downloadLink = document.createElement('a');
        downloadLink.download = `QR-Statis-${qrInfo.file}-BecakJogja.png`;
        downloadLink.href = pngFile;
        downloadLink.click();
        showSuccess('QR Statis berhasil diunduh');
      }
    } catch (err) {
      console.error(err);
      showError('Gagal mengunduh QR Statis');
    }
  };

  const exportToPDF = () => {
    const doc = new jsPDF();
    
    doc.setFontSize(16);
    doc.text('Daftar User GreenBecak', 14, 20);
    
    doc.setFontSize(10);
    doc.text(`Tanggal Cetak: ${new Date().toLocaleString('id-ID')}`, 14, 28);
    
    const tableColumn = ["Nama", "Username", "Role", "Status", "Email", "Telepon", "Kode Driver", "No Kendaraan", "Tgl Gabung"];
    const tableRows: any[] = [];

    filteredUsers.forEach(user => {
      const userData = [
        user.name,
        `@${user.username}`,
        getRoleDisplayName(user.role),
        user.status === 'active' ? 'Aktif' : 'Tidak Aktif',
        user.email,
        user.phone || '-',
        user.role === 'driver' ? user.driverCode || '-' : '-',
        user.role === 'driver' ? user.vehicleCode || '-' : '-',
        formatDate(user.created_at)
      ];
      tableRows.push(userData);
    });

    autoTable(doc, {
      head: [tableColumn],
      body: tableRows,
      startY: 35,
      theme: 'grid',
      styles: { fontSize: 8 },
      headStyles: { fillColor: [21, 128, 61] } // bg-green-700
    });

    doc.save(`Daftar_User_GreenBecak_${new Date().toISOString().split('T')[0]}.pdf`);
  };

  const activeUsers = users.filter(user => user.status === 'active');
  const drivers = users.filter(user => user.role === 'driver');
  const admins = users.filter(user => user.role === 'admin');
  const totalEarnings = drivers.reduce((sum, driver) => sum + (driver.totalEarnings || 0), 0);
  const totalTrips = drivers.reduce((sum, driver) => sum + (driver.totalTrips || 0), 0);

  const getRoleDisplayName = (role: string) => {
    switch (role) {
      case 'admin': return 'Admin';
      case 'driver': return 'Driver';
      case 'customer': return 'Customer';
      default: return role;
    }
  };

  if (loading) {
    return (
      <PageContainer>
        <DashboardPageSkeleton stats={4} rows={8} columns={6} />
      </PageContainer>
    );
  }

  if (error) {
    return (
      <PageContainer>
        <PageHeader title="Pengguna" description="Kelola semua user sistem BecakJogja" />
        <ErrorState title="Data user gagal dimuat" message={`Error: ${error}`} onRetry={fetchUsers} />
      </PageContainer>
    );
  }

  const confirmTarget = users.find(u => u.id === selectedUserId);
  const confirmName = confirmTarget?.name || 'user ini';
  const willDeactivate = confirmTarget?.status === 'active';
  const confirmContent = {
    delete: {
      title: 'Hapus User',
      message: `Hapus ${confirmName}?${confirmTarget?.role === 'driver' ? ' Data driver-nya juga ikut dihapus, tapi riwayat order tetap tersimpan.' : ''} Tindakan ini tidak dapat dibatalkan.`,
      button: 'Hapus',
      variant: 'destructive' as const,
      className: '',
    },
    resetPassword: {
      title: 'Reset Password',
      message: `Reset password ${confirmName}? Password baru akan dibuat acak dan hanya ditampilkan sekali.`,
      button: 'Reset Password',
      variant: 'default' as const,
      className: 'bg-orange-600 hover:bg-orange-700',
    },
    toggleStatus: {
      title: willDeactivate ? 'Nonaktifkan User' : 'Aktifkan User',
      message: willDeactivate
        ? `Nonaktifkan ${confirmName}? User ini tidak akan bisa login sampai diaktifkan kembali.`
        : `Aktifkan kembali ${confirmName}? User ini akan bisa login lagi.`,
      button: willDeactivate ? 'Nonaktifkan' : 'Aktifkan',
      variant: (willDeactivate ? 'destructive' : 'default') as 'destructive' | 'default',
      className: '',
    },
  }[confirmAction || 'delete'];

  const roleBadgeVariant = (role: string) =>
    role === 'admin' ? 'danger' : role === 'driver' ? 'info' : role === 'customer' ? 'success' : 'neutral';

  return (
    <PageContainer>
      {showSuccessMessage && (
        <InlineAlert tone="success" onClose={() => setShowSuccessMessage(false)} className="mb-6">
          {location.state?.message || 'Operasi berhasil!'}
        </InlineAlert>
      )}

      <PageHeader
        title="Pengguna"
        description="Kelola semua user sistem BecakJogja"
        actions={
          <Button onClick={() => navigate('/admin/create-user')}>
            <Plus />
            Tambah User
          </Button>
        }
      />

      {/* Statistik */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard tone="primary" label="Total User" value={users.length} icon={<Users />} />
        <StatCard label="User Aktif" value={activeUsers.length} icon={<CheckSquare />} />
        <StatCard label="Total Driver" value={drivers.length} icon={<Car />} />
        <StatCard label="Total Admin" value={admins.length} icon={<Shield />} />
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-4 border-b p-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-base font-semibold">Daftar User</h2>
            <p className="text-sm text-muted-foreground">Unduh QR becak, ekspor PDF, atau kelola akun.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {renderQRModeToggle()}
            <Button variant="outline" size="sm" onClick={downloadStaticQR}>
              <QrCode />
              QR Statis
            </Button>
            <Button variant="outline" size="sm" onClick={downloadBulkQR}>
              <QrCode />
              Bulk QR
            </Button>
            <Button variant="outline" size="sm" onClick={exportToPDF}>
              <Download />
              Download PDF
            </Button>
          </div>
        </div>

        {/* Filter dan Search */}
        <div className="flex flex-col gap-3 border-b bg-muted/30 p-4 md:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="text"
              placeholder="Cari nama, username, email, telepon, atau kode driver..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'inactive')}
            className="md:w-44"
            aria-label="Filter status"
          >
            <option value="all">Semua Status</option>
            <option value="active">Aktif</option>
            <option value="inactive">Tidak Aktif</option>
          </Select>
          <Select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as 'all' | 'admin' | 'driver' | 'customer')}
            className="md:w-44"
            aria-label="Filter role"
          >
            <option value="all">Semua Role</option>
            <option value="admin">Admin</option>
            <option value="driver">Driver</option>
            <option value="customer">Customer</option>
          </Select>
        </div>

        {/* Tabel User */}
        <div className="border-b px-5 py-2.5">
          <p className="text-sm text-muted-foreground">
            Menampilkan {filteredUsers.length === 0 ? 0 : startIndex + 1} - {Math.min(endIndex, filteredUsers.length)} dari {filteredUsers.length} user
          </p>
        </div>

        {currentUsers.length > 0 ? (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>User</TableHead>
                <TableHead>Login Info</TableHead>
                <TableHead>Role & Status</TableHead>
                <TableHead>Kontak</TableHead>
                <TableHead>Kendaraan</TableHead>
                <TableHead className="text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {currentUsers.map((user) => (
                <TableRow key={user.id}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-secondary text-sm font-bold text-primary">
                        {(user.name || '?').split(' ').slice(0, 2).map((p: string) => p[0]).join('').toUpperCase()}
                      </span>
                      <div>
                        <div className="font-semibold">{user.name}</div>
                        <div className="text-muted-foreground">{user.email}</div>
                        <div className="text-xs text-muted-foreground/80">Bergabung: {formatDate(user.created_at)}</div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="font-medium">
                      @{user.username}
                      {isCurrentUser(user.id) && (
                        <span className="ml-2 rounded bg-brand-yellow-soft px-1.5 py-0.5 align-middle text-[10px] font-bold text-amber-900">Anda</span>
                      )}
                    </div>
                    {user.lastLogin && (
                      <div className="text-xs text-muted-foreground">
                        Login terakhir: {user.lastLogin.toLocaleString('id-ID')}
                      </div>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col items-start gap-1.5">
                      <Badge variant={roleBadgeVariant(user.role)}>{getRoleDisplayName(user.role)}</Badge>
                      <button
                        onClick={() => handleStatusToggle(user.id)}
                        disabled={isCurrentUser(user.id)}
                        title={isCurrentUser(user.id) ? 'Tidak dapat menonaktifkan akun sendiri' : 'Klik untuk mengubah status'}
                        className={cn(
                          'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed',
                          user.status === 'active'
                            ? 'border-green-200 bg-green-50 text-green-800 hover:bg-green-100'
                            : 'border-border bg-muted text-muted-foreground hover:bg-muted/70'
                        )}
                      >
                        <span className="h-1.5 w-1.5 rounded-full bg-current" />
                        {user.status === 'active' ? 'Aktif' : 'Tidak Aktif'}
                      </button>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1.5">
                      <Phone className="h-3.5 w-3.5 text-muted-foreground" />
                      {user.phone || '-'}
                    </div>
                    <div className="max-w-[14rem] truncate text-muted-foreground">{user.address}</div>
                  </TableCell>
                  <TableCell>
                    {user.role === 'driver' ? (
                      <>
                        <div className="font-mono text-xs font-semibold">{user.vehicleCode || '-'}</div>
                        <div className="capitalize text-muted-foreground">{user.vehicleType?.replace('-', ' ')}</div>
                        {user.driverCode && user.driverCode !== user.vehicleCode && (
                          <div className="text-xs text-muted-foreground">Kode QR: {user.driverCode}</div>
                        )}
                      </>
                    ) : (
                      <span className="text-muted-foreground">-</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      {user.role === 'driver' && getQRCode(user) && (
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => handleGenerateQR(getQRCode(user), user.name)}
                          title="Generate QR Code"
                          aria-label="Generate QR Code"
                          className="text-violet-700"
                        >
                          <QrCode />
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => handleEdit(user.id)}
                        title="Edit User"
                        aria-label="Edit User"
                        className="text-primary"
                      >
                        <Edit3 />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => handleResetPassword(user.id)}
                        title="Reset Password"
                        aria-label="Reset Password"
                        className="text-orange-600"
                      >
                        <Key />
                      </Button>
                      {!isCurrentUser(user.id) && (
                        <Button
                          variant="ghost-destructive"
                          size="icon-sm"
                          onClick={() => handleDelete(user.id)}
                          title="Hapus User"
                          aria-label="Hapus User"
                        >
                          <Trash2 />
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
            icon={<Users />}
            title={filteredUsers.length === 0 ? 'Tidak ada user yang ditemukan' : 'Tidak ada data untuk halaman ini'}
            description={filteredUsers.length === 0 ? 'Coba ubah kata kunci atau filter.' : undefined}
          />
        )}

        {/* Pagination */}
        {filteredUsers.length > 0 && (
          <TablePagination
            currentPage={currentPage}
            totalPages={totalPages}
            startIndex={startIndex}
            endIndex={endIndex}
            total={filteredUsers.length}
            unit="user"
            itemsPerPage={itemsPerPage}
            onItemsPerPageChange={setItemsPerPage}
            onPageChange={setCurrentPage}
          />
        )}
      </Card>

      {/* QR Code Modal */}
      <Dialog open={showQRModal} onOpenChange={setShowQRModal}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>QR Code Driver</DialogTitle>
            <DialogDescription>
              {selectedDriverName} · Driver Code: <span className="font-semibold text-foreground">{selectedDriverCode}</span>
            </DialogDescription>
          </DialogHeader>
          <div className="text-center">
            <div className="mb-3">{renderQRModeToggle()}</div>
            <div className="mb-4 flex justify-center rounded-xl border-2 border-dashed bg-white p-4">
              <QRCodeSVG
                className="qr-code-svg"
                value={generateQRValue()}
                size={200}
                level="H"
                includeMargin={true}
              />
            </div>
            <p className="text-xs text-muted-foreground">
              {qrInfo.description}
              <span className="font-semibold text-foreground">{selectedDriverCode}</span>
              <span className="mt-1 block break-all font-mono text-[11px] text-muted-foreground/80">{generateQRValue()}</span>
            </p>
            <div className="mt-5 flex flex-col gap-2">
              <Button variant="outline" onClick={downloadQRCode}>
                <Download />
                Download QR Saja
              </Button>
              <Button onClick={downloadQRCard}>
                <Download />
                Download Kartu QR (Ada Nama & Kode)
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Confirmation Modal */}
      <Dialog
        open={showConfirmModal}
        onOpenChange={(open) => {
          if (!open && !actionLoading) closeConfirmModal();
        }}
      >
        <DialogContent hideClose className="max-w-sm text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100">
            <AlertTriangle className="h-6 w-6 text-amber-600" />
          </div>
          <DialogHeader className="pr-0">
            <DialogTitle className="text-center">{confirmContent.title}</DialogTitle>
            <DialogDescription className="text-center">{confirmContent.message}</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <Button variant="outline" onClick={closeConfirmModal} disabled={actionLoading}>
              Batal
            </Button>
            <Button
              variant={confirmContent.variant}
              className={confirmContent.className}
              onClick={handleConfirmAction}
              loading={actionLoading}
            >
              {actionLoading ? 'Memproses...' : confirmContent.button}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Reset Password Result Modal */}
      <Dialog open={!!resetResult} onOpenChange={(open) => { if (!open) setResetResult(null); }}>
        <DialogContent className="max-w-sm text-center">
          {resetResult && (
            <>
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-secondary">
                <Key className="h-6 w-6 text-primary" />
              </div>
              <DialogHeader className="pr-0">
                <DialogTitle className="text-center">Password Berhasil Direset</DialogTitle>
                <DialogDescription className="text-center">{resetResult.name} (@{resetResult.username})</DialogDescription>
              </DialogHeader>
              <div className="flex items-center justify-between gap-2 rounded-xl border bg-muted/50 px-4 py-3">
                <code className="select-all font-mono text-xl font-semibold tracking-wider">
                  {resetResult.password}
                </code>
                <Button variant="outline" size="sm" onClick={copyResetPassword}>
                  <Copy />
                  Salin
                </Button>
              </div>
              <p className="text-xs text-amber-700">
                Catat atau kirim password ini ke user sekarang. Password tidak akan ditampilkan lagi setelah jendela ini ditutup.
              </p>
              <Button className="w-full" onClick={() => setResetResult(null)}>
                Selesai
              </Button>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Hidden Canvas for Bulk QR Generation */}
      <div style={{ position: 'absolute', left: '-9999px', top: '-9999px' }}>
        <QRCodeCanvas
          id="bulk-qr-canvas"
          value={bulkQRValue}
          size={500}
          level="H"
          includeMargin={true}
        />
      </div>
    </PageContainer>
  );
};

export default UserManagement;
