import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { DollarSign, Save, Plus, Trash2, Edit3 } from 'lucide-react';
import { PageContainer, PageHeader } from '@/components/common/PageHeader';
import { EmptyState, ErrorState, InlineAlert } from '@/components/common/States';
import { DashboardPageSkeleton } from '@/components/common/Skeletons';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label, Select } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { tariffsAPI } from '../services/api';
import { useOrder } from '../context/OrderContext';

interface TariffFormData {
  name: string;
  minDistance: number | '';
  maxDistance: number | '';
  price: number | '';
  destinations: string;
  isGojek: boolean;
  isSubsidi: boolean;
  isNonTunai: boolean;
}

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

const TariffSettings: React.FC = () => {
  const { distanceOptions, updateTariff, addTariff, deleteTariff } = useOrder();
  const [tariffs, setTariffs] = useState<TariffOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('active');
  const [isEditing, setIsEditing] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [formData, setFormData] = useState<TariffFormData>({
    name: '',
    minDistance: '',
    maxDistance: '',
    price: '',
    destinations: '',
    isGojek: false,
    isSubsidi: false,
    isNonTunai: false
  });

  // Auto hide success message after 3 seconds
  useEffect(() => {
    if (successMessage) {
      const timer = setTimeout(() => {
        setSuccessMessage(null);
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [successMessage]);

  // Fetch tariffs from backend
  const fetchTariffs = async () => {
    try {
      setLoading(true);
      setError(null);
      
      // Fetch tariffs based on filter
      const params: any = {};
      if (statusFilter === 'active') {
        params.is_active = true;
      } else if (statusFilter === 'inactive') {
        params.is_active = false;
      }
      
      const response = await tariffsAPI.getTariffs(params);
      const normalized = (response.tariffs || []).map((t: any) => ({
        id: t.id?.toString() || `tariff-${Date.now()}`,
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
      setTariffs(normalized);
      
    } catch (error: any) {
      console.error('Failed to fetch tariffs:', error);
      
      if (error.response?.status === 401) {
        setError('Anda harus login sebagai admin untuk mengakses data tarif');
      } else if (error.response?.status === 403) {
        setError('Anda tidak memiliki akses ke halaman ini');
      } else if (error.code === 'ERR_NETWORK') {
        setError('Tidak dapat terhubung ke server. Pastikan backend sudah running di port 8080');
      } else {
        setError(error.response?.data?.message || 'Gagal mengambil data tarif');
      }
      
      // Fallback to distanceOptions from context
      setTariffs(distanceOptions.map(option => ({
        ...option,
        minDistance: 0,
        maxDistance: 0,
        isActive: true,
        isGojek: false,
        isSubsidi: false,
        isNonTunai: true,
      })));
    } finally {
      setLoading(false);
    }
  };
  
  // Load tariffs on component mount
  useEffect(() => {
    fetchTariffs();
  }, [statusFilter]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : (name === 'price' || name === 'minDistance' || name === 'maxDistance' ? (value === '' ? '' : parseInt(value) || 0) : value)
    }));
  };

  const handleEdit = (tariff: TariffOption) => {
    setIsEditing(tariff.id);
    setFormData({
      name: tariff.name,
      minDistance: tariff.minDistance || 0,
      maxDistance: tariff.maxDistance || 0,
      price: tariff.price,
      destinations: tariff.destination,
      isGojek: tariff.isGojek,
      isSubsidi: tariff.isSubsidi || false,
      isNonTunai: tariff.isNonTunai !== undefined ? tariff.isNonTunai : true
    });
  };

  const handleAdd = () => {
    setIsAdding(true);
    setFormData({
      name: '',
      minDistance: '',
      maxDistance: '',
      price: '',
      destinations: '',
      isGojek: false,
      isSubsidi: false,
      isNonTunai: false
    });
  };

  const handleCancel = () => {
    setIsEditing(null);
    setIsAdding(false);
    setFormData({
      name: '',
      minDistance: '',
      maxDistance: '',
      price: '',
      destinations: '',
      isGojek: false,
      isSubsidi: false,
      isNonTunai: false
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    
    try {
      // Payload sesuai backend
      const payload = {
        name: formData.name,
        min_distance: formData.minDistance === '' ? 0 : formData.minDistance,
        max_distance: formData.maxDistance === '' ? 0 : formData.maxDistance,
        price: formData.price === '' ? 0 : formData.price,
        destinations: formData.destinations,
        is_active: true,
        is_gojek: formData.isGojek,
        is_subsidi: formData.isSubsidi,
        is_non_tunai: formData.isNonTunai,
      };
      
      if (isEditing) {
        // Update existing tariff via API
        await tariffsAPI.updateTariff(isEditing, payload);
        
        // Update local state
        setTariffs(prev => prev.map(tariff => 
          tariff.id === isEditing 
            ? { 
                ...tariff, 
                name: formData.name,
                distance: `${formData.minDistance} - ${formData.maxDistance} km`,
                price: formData.price,
                destination: formData.destinations,
                minDistance: formData.minDistance === '' ? 0 : formData.minDistance,
                maxDistance: formData.maxDistance === '' ? 0 : formData.maxDistance,
                isGojek: formData.isGojek,
                isSubsidi: formData.isSubsidi,
                isNonTunai: formData.isNonTunai,
              }
            : tariff
        ));
        
        // Update context
        updateTariff(isEditing, { 
          id: isEditing,
          name: formData.name,
          distance: `${formData.minDistance} - ${formData.maxDistance} km`,
          price: formData.price,
          destination: formData.destinations,
          isGojek: formData.isGojek,
          isSubsidi: formData.isSubsidi,
          isNonTunai: formData.isNonTunai,
        });
        
        setSuccessMessage('Tarif berhasil diperbarui!');
      } else {
        // Add new tariff via API
        const response = await tariffsAPI.createTariff(payload);
        
        const newTariff: TariffOption = {
          id: response.tariff?.id?.toString() || `tariff-${Date.now()}`,
          name: formData.name,
          distance: `${formData.minDistance} - ${formData.maxDistance} km`,
          price: formData.price,
          destination: formData.destinations,
          minDistance: formData.minDistance === '' ? 0 : formData.minDistance,
          maxDistance: formData.maxDistance === '' ? 0 : formData.maxDistance,
          isActive: true,
          isGojek: formData.isGojek,
          isSubsidi: formData.isSubsidi,
          isNonTunai: formData.isNonTunai,
        };
        
        // Update local state
        setTariffs(prev => [...prev, newTariff]);
        
        // Update context
        addTariff(newTariff);
        
        setSuccessMessage('Tarif berhasil ditambahkan!');
      }
      
      // Reset form
      setFormData({
        name: '',
        minDistance: '',
        maxDistance: '',
        price: '',
        destinations: '',
        isGojek: false,
        isSubsidi: false,
        isNonTunai: false
      });
      
      setIsEditing(null);
      setIsAdding(false);
      
    } catch (error: any) {
      console.error('Error updating tariff:', error);
      if (error.response?.status === 401) {
        alert('Anda harus login sebagai admin untuk mengubah tarif');
      } else if (error.response?.status === 403) {
        alert('Anda tidak memiliki akses untuk mengubah tarif');
      } else if (error.code === 'ERR_NETWORK') {
        alert('Tidak dapat terhubung ke server. Pastikan backend sudah running');
      } else {
        alert(error.response?.data?.message || 'Gagal menyimpan tarif');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (tariffId: string) => {
    if (window.confirm('Apakah Anda yakin ingin menghapus tarif ini?')) {
      try {
        // Delete tariff via API
        await tariffsAPI.deleteTariff(tariffId);
        
        // Update local state
        setTariffs(prev => prev.filter(tariff => tariff.id !== tariffId));
        
        // Update context
        deleteTariff(tariffId);
        
        setSuccessMessage('Tarif berhasil dihapus!');
      } catch (error: any) {
        console.error('Error deleting tariff:', error);
        if (error.response?.status === 401) {
          alert('Anda harus login sebagai admin untuk menghapus tarif');
        } else if (error.response?.status === 403) {
          alert('Anda tidak memiliki akses untuk menghapus tarif');
        } else if (error.code === 'ERR_NETWORK') {
          alert('Tidak dapat terhubung ke server. Pastikan backend sudah running');
        } else {
          alert(error.response?.data?.message || 'Gagal menghapus tarif');
        }
      }
    }
  };

  const handleToggleStatus = async (tariffId: string) => {
    try {
      // Get current tariff to know its status
      const currentTariff = tariffs.find(t => t.id === tariffId);
      if (!currentTariff) return;
      
      // Send the opposite status
      await tariffsAPI.toggleTariffStatus(tariffId, !currentTariff.isActive);
      
      // Update local state
      setTariffs(prev => prev.map(tariff => 
        tariff.id === tariffId 
          ? { ...tariff, isActive: !tariff.isActive }
          : tariff
      ));
      
      setSuccessMessage('Status tarif berhasil diubah!');
    } catch (error: any) {
      console.error('Error toggling tariff status:', error);
      if (error.response?.status === 401) {
        alert('Anda harus login sebagai admin untuk mengubah status tarif');
      } else if (error.response?.status === 403) {
        alert('Anda tidak memiliki akses untuk mengubah status tarif');
      } else if (error.code === 'ERR_NETWORK') {
        alert('Tidak dapat terhubung ke server. Pastikan backend sudah running');
      } else {
        alert(error.response?.data?.message || 'Gagal mengubah status tarif');
      }
    }
  };

  if (loading) {
    return (
      <PageContainer>
        <DashboardPageSkeleton stats={0} rows={5} columns={8} />
      </PageContainer>
    );
  }

  if (error) {
    return (
      <PageContainer>
        <PageHeader title="Pengaturan Tarif" description="Kelola tarif untuk berbagai jarak perjalanan BecakJogja" />
        <ErrorState title="Data tarif gagal dimuat" message={`Error: ${error}`} onRetry={fetchTariffs} />
      </PageContainer>
    );
  }

  const yesNo = (value: boolean, tone: 'green' | 'blue' = 'green', noTone: 'muted' | 'red' = 'muted') =>
    value ? (
      <span className={cn('inline-flex items-center gap-1.5 font-semibold', tone === 'blue' ? 'text-sky-700' : 'text-green-700')}>
        <span className={cn('h-2 w-2 rounded-full', tone === 'blue' ? 'bg-sky-600' : 'bg-green-600')} />
        Ya
      </span>
    ) : noTone === 'red' ? (
      <span className="inline-flex items-center gap-1.5 font-semibold text-red-600">
        <span className="h-2 w-2 rounded-full bg-red-600" />
        Tidak
      </span>
    ) : (
      <span className="text-muted-foreground">Tidak</span>
    );

  const checkboxField = (name: 'isGojek' | 'isSubsidi' | 'isNonTunai', label: string) => (
    <label
      htmlFor={name}
      className={cn(
        'flex cursor-pointer items-center gap-3 rounded-lg border bg-card px-3 py-2.5 text-sm font-medium transition-colors',
        formData[name] ? 'border-primary bg-secondary/60' : 'hover:bg-muted/40'
      )}
    >
      <input
        type="checkbox"
        id={name}
        name={name}
        checked={formData[name]}
        onChange={handleInputChange}
        className="h-4 w-4 rounded border-input accent-[#047857]"
      />
      {label}
    </label>
  );

  return (
    <PageContainer>
      {/* Success Message */}
      {successMessage && (
        <InlineAlert tone="success" className="mb-6">{successMessage}</InlineAlert>
      )}

      <PageHeader
        title="Pengaturan Tarif"
        description="Kelola tarif untuk berbagai jarak perjalanan BecakJogja"
        actions={
          <>
            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'inactive')}
              className="w-40"
              aria-label="Filter status"
            >
              <option value="all">Semua Status</option>
              <option value="active">Aktif</option>
              <option value="inactive">Tidak Aktif</option>
            </Select>
            <Button onClick={handleAdd}>
              <Plus />
              Tambah Tarif
            </Button>
          </>
        }
      />

      {/* Form untuk menambah/edit tarif */}
      {(isAdding || isEditing) && (
        <Card className="mb-6 animate-fade-up border-primary/30">
          <CardHeader className="border-b">
            <CardTitle>{isEditing ? 'Edit Tarif' : 'Tambah Tarif Baru'}</CardTitle>
          </CardHeader>
          <form onSubmit={handleSubmit}>
            <CardContent className="space-y-5 pt-5 sm:pt-6">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="name">Nama Tarif *</Label>
                  <Input
                    type="text"
                    id="name"
                    name="name"
                    value={formData.name}
                    onChange={handleInputChange}
                    required
                    placeholder="Contoh: Dekat, Sedang, Jauh"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="price">Harga (Rp) *</Label>
                  <Input
                    type="number"
                    id="price"
                    name="price"
                    value={formData.price}
                    onChange={handleInputChange}
                    required
                    min="0"
                    placeholder="Contoh: 10000"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="minDistance">Jarak Minimum (km) *</Label>
                  <Input
                    type="number"
                    id="minDistance"
                    name="minDistance"
                    value={formData.minDistance}
                    onChange={handleInputChange}
                    required
                    min="0"
                    placeholder="Contoh: 0"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="maxDistance">Jarak Maksimum (km) *</Label>
                  <Input
                    type="number"
                    id="maxDistance"
                    name="maxDistance"
                    value={formData.maxDistance}
                    onChange={handleInputChange}
                    required
                    min="0"
                    placeholder="Contoh: 3"
                  />
                </div>

                <div className="space-y-1.5 md:col-span-2">
                  <Label htmlFor="destinations">Destinasi</Label>
                  <Input
                    type="text"
                    id="destinations"
                    name="destinations"
                    value={formData.destinations}
                    onChange={handleInputChange}
                    placeholder="Contoh: Malioboro, Tugu"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {checkboxField('isGojek', 'Trigger Form Gojek di /pesan')}
                {checkboxField('isSubsidi', 'Subsidi (Dishub)')}
                {checkboxField('isNonTunai', 'Aktifkan Pembayaran Non-Tunai')}
              </div>

              <div className="flex justify-end gap-2 border-t pt-5">
                <Button type="button" variant="outline" onClick={handleCancel}>
                  Batal
                </Button>
                <Button type="submit" loading={isSubmitting}>
                  {!isSubmitting && <Save />}
                  {isSubmitting ? 'Menyimpan...' : (isEditing ? 'Update Tarif' : 'Simpan Tarif')}
                </Button>
              </div>
            </CardContent>
          </form>
        </Card>
      )}

      {/* Tabel tarif */}
      <Card className="overflow-hidden">
        <CardHeader className="flex-row items-center justify-between space-y-0 border-b">
          <div>
            <CardTitle>Daftar Tarif</CardTitle>
            <CardDescription>Tarif paket yang dipakai di halaman Pesan.</CardDescription>
          </div>
          <Badge variant="neutral">{tariffs.length} tarif</Badge>
        </CardHeader>

        {tariffs.length > 0 ? (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Nama Tarif</TableHead>
                <TableHead>Jarak</TableHead>
                <TableHead className="text-right">Harga</TableHead>
                <TableHead>Destinasi</TableHead>
                <TableHead>Gojek?</TableHead>
                <TableHead>Subsidi?</TableHead>
                <TableHead>Non-Tunai?</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tariffs.map((tariff) => (
                <TableRow key={tariff.id} className={cn(tariff.isGojek && 'bg-sky-50/60 hover:bg-sky-50')}>
                  <TableCell>
                    <div className="flex items-center gap-2 font-semibold">
                      {tariff.name}
                      {tariff.isGojek && (
                        <span className="rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-sky-800">Gojek</span>
                      )}
                      {tariff.isSubsidi && (
                        <span className="rounded bg-green-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-green-800">Subsidi</span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="tabular text-muted-foreground">{tariff.distance}</TableCell>
                  <TableCell className="tabular text-right font-bold">Rp {tariff.price.toLocaleString('id-ID')}</TableCell>
                  <TableCell className="max-w-[14rem] truncate text-muted-foreground">{tariff.destination}</TableCell>
                  <TableCell>{yesNo(tariff.isGojek, 'blue')}</TableCell>
                  <TableCell>{yesNo(tariff.isSubsidi)}</TableCell>
                  <TableCell>{yesNo(tariff.isNonTunai, 'green', 'red')}</TableCell>
                  <TableCell>
                    <Badge variant={tariff.isActive ? 'success' : 'danger'} dot>
                      {tariff.isActive ? 'Aktif' : 'Tidak Aktif'}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={tariff.isActive}
                        onClick={() => handleToggleStatus(tariff.id)}
                        title={tariff.isActive ? 'Nonaktifkan Tarif' : 'Aktifkan Tarif'}
                        className={cn(
                          'relative mr-1 inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                          tariff.isActive ? 'bg-primary' : 'bg-input'
                        )}
                      >
                        <span className="sr-only">{tariff.isActive ? 'Nonaktifkan Tarif' : 'Aktifkan Tarif'}</span>
                        <span
                          className={cn(
                            'inline-block h-4 w-4 rounded-full bg-white shadow transition-transform',
                            tariff.isActive ? 'translate-x-[18px]' : 'translate-x-0.5'
                          )}
                        />
                      </button>
                      <Button variant="ghost" size="icon-sm" className="text-primary" onClick={() => handleEdit(tariff)} title="Edit Tarif" aria-label="Edit Tarif">
                        <Edit3 />
                      </Button>
                      <Button variant="ghost-destructive" size="icon-sm" onClick={() => handleDelete(tariff.id)} title="Hapus Tarif" aria-label="Hapus Tarif">
                        <Trash2 />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <EmptyState
            icon={<DollarSign />}
            title="Tidak ada tarif yang ditemukan"
            action={
              <Button variant="outline" onClick={handleAdd}>
                <Plus />
                Tambah Tarif
              </Button>
            }
          />
        )}
      </Card>
    </PageContainer>
  );
};

export default TariffSettings;
