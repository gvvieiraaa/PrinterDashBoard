'use client';

import type { ProductDto } from '@/lib/api/types';

function formatBRL(value: number): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
}

export function ProductCard({
  product,
  onClick,
}: {
  product: ProductDto;
  onClick: (product: ProductDto) => void;
}): React.JSX.Element {
  return (
    <button
      type="button"
      onClick={() => onClick(product)}
      className="group w-full rounded-3xl border border-white/10 bg-[#0b1220]/85 p-5 text-left transition hover:border-white/20 hover:bg-[#0d1628]"
    >
      <div className="flex items-start justify-between gap-3">
        <p className="font-semibold text-white leading-tight">{product.name}</p>
        <span className="shrink-0 rounded-xl bg-[#8ef58a]/10 px-2.5 py-1 text-xs font-semibold text-[#8ef58a]">
          {formatBRL(product.pricing.suggested)}
        </span>
      </div>

      {product.description && (
        <p className="mt-2 text-sm leading-5 text-slate-400 line-clamp-2">{product.description}</p>
      )}

      <div className="mt-4 flex flex-wrap gap-3 text-xs text-slate-500">
        <span>{product.weightGrams}g</span>
        <span>{product.estimatedPrintHours.toFixed(1)}h print</span>
        {product.printProfile?.requiredMaterial && <span>{product.printProfile.requiredMaterial}</span>}
      </div>
    </button>
  );
}
