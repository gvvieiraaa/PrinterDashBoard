'use client';

import type { PrintProfileDetailDto } from '@/lib/api/types';
import { usePrintProfiles } from '@/hooks/use-print-profiles';

export function StepPrintProfile({
  selected,
  onSelect,
}: {
  selected: PrintProfileDetailDto | null;
  onSelect: (profile: PrintProfileDetailDto) => void;
}): React.JSX.Element {
  const { data, isLoading } = usePrintProfiles();

  if (isLoading) return <p className="text-sm text-slate-400">Loading profiles…</p>;

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {data?.items.map((profile) => (
        <button
          key={profile.id}
          type="button"
          onClick={() => onSelect(profile)}
          className={`rounded-2xl border p-4 text-left transition ${
            selected?.id === profile.id
              ? 'border-[#8ef58a] bg-[#8ef58a]/5'
              : 'border-white/10 hover:border-white/20'
          }`}
        >
          <p className="font-medium text-white">{profile.name}</p>
          <div className="mt-2 flex gap-3 text-xs text-slate-500">
            <span>{profile.layerHeightMm}mm</span>
            {profile.requiredMaterial && <span>{profile.requiredMaterial}</span>}
            {profile.requiresAms && <span>AMS</span>}
          </div>
        </button>
      ))}
    </div>
  );
}
