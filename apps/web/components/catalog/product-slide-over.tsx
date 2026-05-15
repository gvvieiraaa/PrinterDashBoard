'use client';

import { useState } from 'react';
import { X, Edit } from 'lucide-react';
import Link from 'next/link';

import { PricingBreakdown } from './pricing-breakdown';
import { QueueProductModal } from './queue-product-modal';
import type { ProductDto } from '@/lib/api/types';

export function ProductSlideOver({
  product,
  onClose,
}: {
  product: ProductDto;
  onClose: () => void;
}): React.JSX.Element {
  const [showQueueModal, setShowQueueModal] = useState(false);

  return (
    <>
      <div className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm" onClick={onClose} />

      <aside className="fixed right-0 top-0 z-40 flex h-full w-full max-w-lg flex-col border-l border-white/10 bg-[#08111f] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-5">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-slate-500">Product</p>
            <h2 className="mt-1 text-xl font-semibold text-white">{product.name}</h2>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href={`/catalog/${product.id}/edit`}
              className="rounded-xl border border-white/10 p-2 text-slate-400 hover:text-white"
            >
              <Edit className="h-4 w-4" />
            </Link>
            <button type="button" onClick={onClose} className="rounded-xl border border-white/10 p-2 text-slate-400 hover:text-white">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {product.description && (
            <p className="text-sm leading-6 text-slate-400">{product.description}</p>
          )}

          <div className="grid grid-cols-3 gap-3">
            <Spec label="Weight" value={`${product.weightGrams}g`} />
            <Spec label="Print time" value={`${product.estimatedPrintHours.toFixed(1)}h`} />
            <Spec label="Material" value={product.printProfile?.requiredMaterial ?? '—'} />
          </div>

          <div>
            <p className="mb-3 text-xs uppercase tracking-[0.18em] text-slate-500">File</p>
            <p className="text-sm text-white">{product.fileAsset.name}</p>
          </div>

          {product.printProfile && (
            <div>
              <p className="mb-3 text-xs uppercase tracking-[0.18em] text-slate-500">Print profile</p>
              <p className="text-sm text-white">{product.printProfile.name}</p>
              <p className="text-xs text-slate-500">{product.printProfile.layerHeightMm}mm layer height</p>
            </div>
          )}

          <PricingBreakdown pricing={product.pricing} />
        </div>

        <div className="border-t border-white/10 px-6 py-4">
          <button
            type="button"
            onClick={() => setShowQueueModal(true)}
            className="w-full rounded-2xl bg-[#8ef58a] py-3 text-sm font-semibold text-[#09111f] transition hover:bg-[#7ae877]"
          >
            Queue this product
          </button>
        </div>
      </aside>

      {showQueueModal && (
        <QueueProductModal
          product={product}
          onClose={() => setShowQueueModal(false)}
          onQueued={() => setShowQueueModal(false)}
        />
      )}
    </>
  );
}

function Spec({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-3">
      <p className="text-xs uppercase tracking-[0.18em] text-slate-500">{label}</p>
      <p className="mt-1.5 text-sm font-semibold text-white">{value}</p>
    </div>
  );
}
