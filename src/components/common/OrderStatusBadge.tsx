import React from 'react';
import { Badge, type BadgeProps } from '@/components/ui/badge';

const STATUS_MAP: Record<string, { label: string; variant: BadgeProps['variant'] }> = {
  pending: { label: 'Menunggu', variant: 'warning' },
  accepted: { label: 'Diterima', variant: 'info' },
  ongoing: { label: 'Dalam Perjalanan', variant: 'progress' },
  picked_up: { label: 'Dalam Perjalanan', variant: 'progress' },
  completed: { label: 'Selesai', variant: 'success' },
  cancelled: { label: 'Dibatalkan', variant: 'danger' },
};

/** Badge status pesanan dengan warna yang bermakna & konsisten di seluruh aplikasi. */
export const OrderStatusBadge: React.FC<{ status?: string; className?: string }> = ({ status, className }) => {
  const s = STATUS_MAP[status || ''] ?? { label: 'Dibatalkan', variant: 'danger' as const };
  return (
    <Badge variant={s.variant} dot className={className}>
      {s.label}
    </Badge>
  );
};

export default OrderStatusBadge;
