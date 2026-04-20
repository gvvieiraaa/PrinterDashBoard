'use client';

import { Card, CardContent } from '@print-farm/ui';
import type { LucideIcon } from 'lucide-react';

export function KpiCard({
  label,
  value,
  description,
  icon: Icon,
}: {
  label: string;
  value: string | number;
  description: string;
  icon: LucideIcon;
}): React.JSX.Element {
  return (
    <Card className="border-white/10 bg-[#0b1220]/85 shadow-2xl shadow-black/20">
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-slate-400">{label}</p>
            <p className="mt-4 text-4xl font-semibold tracking-tight text-white">{value}</p>
            <p className="mt-2 text-sm text-slate-400">{description}</p>
          </div>
          <div className="rounded-2xl bg-[#8ef58a]/10 p-3 text-[#8ef58a]">
            <Icon className="h-5 w-5" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
