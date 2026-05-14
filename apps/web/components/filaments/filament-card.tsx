'use client';

import type { FilamentDto } from '@/lib/api/types';

interface FilamentCardProps {
  filament: FilamentDto;
  onClick: () => void;
}

export function FilamentCard({ filament, onClick }: FilamentCardProps): React.JSX.Element {
  const stockPct =
    filament.spoolWeightGrams > 0
      ? Math.round((filament.remainingWeightGrams / filament.spoolWeightGrams) * 100)
      : 0;

  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-start gap-4 rounded-3xl border border-white/10 bg-[#0b1220]/85 p-5 text-left transition hover:border-white/20 hover:bg-[#0b1220]"
    >
      <div
        className="mt-0.5 h-11 w-11 flex-shrink-0 rounded-2xl border border-white/10"
        style={{ backgroundColor: filament.colorHex }}
      />
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium text-white">
          {filament.brand} {filament.name}
        </p>
        <p className="mt-0.5 text-sm text-slate-400">{filament.material}</p>
        <div className="mt-2 flex items-center justify-between gap-3">
          <span className="text-xs text-slate-500">
            {filament.remainingWeightGrams}g / {filament.spoolWeightGrams}g ({stockPct}%)
          </span>
          <span className="text-xs font-medium text-[#8ef58a]">
            R$ {filament.pricePerGram.toFixed(3)}/g
          </span>
        </div>
        <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-[#8ef58a]/60"
            style={{ width: `${Math.min(100, stockPct)}%` }}
          />
        </div>
      </div>
    </button>
  );
}
