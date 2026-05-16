'use client';

import { useState } from 'react';
import { useMarketplaceOrders } from '@/hooks/use-marketplace-orders';
import { OrdersTable } from '@/components/marketplace/orders-table';

const TABS = [
  { label: 'All', value: undefined },
  { label: 'MercadoLivre', value: 'mercadolivre' },
  { label: 'TikTok Shop', value: 'tiktokshop' },
  { label: 'Shopee', value: 'shopee' },
] as const;

export default function MarketplacePage(): React.JSX.Element {
  const [platform, setPlatform] = useState<string | undefined>(undefined);
  const { data, isLoading, error } = useMarketplaceOrders(platform);

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-semibold text-white">Marketplace Orders</h1>
        <p className="mt-1 text-sm text-slate-400">
          Orders forwarded from marketplaces to the print queue.
        </p>
      </div>

      <div className="flex gap-1 rounded-xl border border-white/10 bg-white/[0.02] p-1">
        {TABS.map((tab) => (
          <button
            key={tab.label}
            onClick={() => setPlatform(tab.value)}
            className={`rounded-lg px-4 py-2 text-sm transition ${
              platform === tab.value
                ? 'bg-[#8ef58a] text-[#09111f] font-semibold'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-6">
        {isLoading && <p className="text-sm text-slate-400">Loading…</p>}
        {error && <p className="text-sm text-red-400">{error.message}</p>}
        {data && <OrdersTable orders={data.items} />}
      </div>
    </div>
  );
}
