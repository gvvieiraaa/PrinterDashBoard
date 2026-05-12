'use client';

import type { PricingBreakdownDto } from '@/lib/api/types';

function formatBRL(value: number): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
}

function Row({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center justify-between py-1.5">
      <span className="text-sm text-slate-400">{label}</span>
      <span className="text-sm font-medium text-white">{formatBRL(value)}</span>
    </div>
  );
}

export function PricingBreakdown({ pricing }: { pricing: PricingBreakdownDto }): React.JSX.Element {
  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
        <p className="mb-3 text-xs uppercase tracking-[0.18em] text-slate-500">Cost breakdown</p>
        <div className="divide-y divide-white/5">
          <Row label="Filament" value={pricing.filamentCost} />
          <Row label="Electricity" value={pricing.electricityCost} />
          <Row label="Printer depreciation" value={pricing.printerCost} />
          <Row label="Labor" value={pricing.laborCost} />
          <Row label="Supplies" value={pricing.suppliesCost} />
          <Row label="Packaging" value={pricing.packagingCost} />
        </div>
        <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-3">
          <span className="text-sm font-semibold text-white">Subtotal</span>
          <span className="text-sm font-semibold text-white">{formatBRL(pricing.subtotal)}</span>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <PriceTier label="Final" value={pricing.final} color="text-slate-300" />
        <PriceTier label="Sugerido" value={pricing.suggested} color="text-[#8ef58a]" />
        <PriceTier label="Marketplace" value={pricing.marketplace} color="text-amber-400" />
      </div>
    </div>
  );
}

function PriceTier({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-[#0b1220]/85 p-3 text-center">
      <p className="text-xs uppercase tracking-[0.18em] text-slate-500">{label}</p>
      <p className={`mt-2 text-lg font-semibold ${color}`}>{formatBRL(value)}</p>
    </div>
  );
}
