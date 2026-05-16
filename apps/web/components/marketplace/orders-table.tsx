'use client';

import Link from 'next/link';
import type { MarketplaceOrderDto } from '@/lib/api/types';

const PLATFORM_LABELS: Record<string, string> = {
  mercadolivre: 'MercadoLivre',
  tiktokshop: 'TikTok Shop',
  shopee: 'Shopee',
};

const PLATFORM_COLORS: Record<string, string> = {
  mercadolivre: 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20',
  tiktokshop: 'bg-pink-500/10 text-pink-400 border-pink-500/20',
  shopee: 'bg-orange-500/10 text-orange-400 border-orange-500/20',
};

interface OrdersTableProps {
  orders: MarketplaceOrderDto[];
}

export function OrdersTable({ orders }: OrdersTableProps): React.JSX.Element {
  if (orders.length === 0) {
    return (
      <p className="py-12 text-center text-sm text-slate-500">No marketplace orders forwarded yet.</p>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-white/10 text-left text-xs uppercase tracking-wide text-slate-500">
            <th className="pb-3 pr-4">Platform</th>
            <th className="pb-3 pr-4">Order ID</th>
            <th className="pb-3 pr-4">SKU</th>
            <th className="pb-3 pr-4">Qty</th>
            <th className="pb-3 pr-4">Jobs</th>
            <th className="pb-3">Forwarded</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/5">
          {orders.map((order) => (
            <tr key={order.id} className="py-3">
              <td className="py-3 pr-4">
                <span
                  className={`inline-block rounded-full border px-2 py-0.5 text-xs font-medium ${PLATFORM_COLORS[order.platform] ?? 'bg-white/10 text-white border-white/20'}`}
                >
                  {PLATFORM_LABELS[order.platform] ?? order.platform}
                </span>
              </td>
              <td className="py-3 pr-4 font-mono text-slate-400">{order.externalOrderId}</td>
              <td className="py-3 pr-4 font-mono text-white">{order.sku}</td>
              <td className="py-3 pr-4 text-slate-300">{order.quantity}</td>
              <td className="py-3 pr-4">
                <Link
                  href={`/jobs?search=${encodeURIComponent(order.externalOrderId)}`}
                  className="text-[#8ef58a] hover:underline"
                >
                  {order.jobIds.length} {order.jobIds.length === 1 ? 'job' : 'jobs'} →
                </Link>
              </td>
              <td className="py-3 text-slate-500">
                {new Date(order.forwardedAt).toLocaleString('pt-BR')}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
