'use client';

import { useState, useTransition } from 'react';
import { X } from 'lucide-react';

import { queueProduct } from '@/lib/api/products';
import type { ProductDto } from '@/lib/api/types';
import { usePrinters } from '@/hooks/use-printers';

const PRIORITIES = ['LOW', 'NORMAL', 'HIGH', 'URGENT'] as const;

export function QueueProductModal({
  product,
  onClose,
  onQueued,
}: {
  product: ProductDto;
  onClose: () => void;
  onQueued: () => void;
}): React.JSX.Element {
  const [quantity, setQuantity] = useState(1);
  const [priority, setPriority] = useState<(typeof PRIORITIES)[number]>('NORMAL');
  const [printerId, setPrinterId] = useState<string>('');
  const [isPending, startTransition] = useTransition();
  const printers = usePrinters({ page: 1, pageSize: 100 });

  function handleSubmit() {
    startTransition(async () => {
      await queueProduct(product.id, {
        quantity,
        priority,
        printerId: printerId || null,
      });
      onQueued();
      onClose();
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-3xl border border-white/10 bg-[#0b1220] p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">Queue — {product.name}</h2>
          <button type="button" onClick={onClose} className="rounded-xl p-1.5 text-slate-400 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-6 space-y-5">
          <div>
            <label className="text-xs uppercase tracking-[0.18em] text-slate-500">Quantity</label>
            <input
              type="number"
              min={1}
              value={quantity}
              onChange={(e) => setQuantity(Math.max(1, Number(e.target.value)))}
              className="mt-2 w-full rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-white outline-none focus:border-[#8ef58a]/50"
            />
          </div>

          <div>
            <label className="text-xs uppercase tracking-[0.18em] text-slate-500">Priority</label>
            <div className="mt-2 grid grid-cols-4 gap-2">
              {PRIORITIES.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPriority(p)}
                  className={`rounded-xl border px-3 py-2 text-xs font-medium transition ${
                    priority === p
                      ? 'border-[#8ef58a] bg-[#8ef58a]/10 text-[#8ef58a]'
                      : 'border-white/10 text-slate-400 hover:border-white/20'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-xs uppercase tracking-[0.18em] text-slate-500">Printer (optional)</label>
            <select
              value={printerId}
              onChange={(e) => setPrinterId(e.target.value)}
              className="mt-2 w-full rounded-2xl border border-white/10 bg-[#0b1220] px-4 py-3 text-white outline-none focus:border-[#8ef58a]/50"
            >
              <option value="">Global queue</option>
              {printers.data?.items.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-6 flex gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-2xl border border-white/10 px-4 py-3 text-sm text-slate-400 hover:text-white"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={isPending}
            className="flex-1 rounded-2xl bg-[#8ef58a] px-4 py-3 text-sm font-semibold text-[#09111f] disabled:opacity-50"
          >
            {isPending ? 'Queuing…' : 'Queue job'}
          </button>
        </div>
      </div>
    </div>
  );
}
