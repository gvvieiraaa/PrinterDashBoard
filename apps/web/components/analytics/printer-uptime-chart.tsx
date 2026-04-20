'use client';

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

import type { PrinterAnalyticsDto } from '@/lib/api/types';

export function PrinterUptimeChart({
  data,
}: {
  data: PrinterAnalyticsDto[];
}): React.JSX.Element {
  return (
    <div className="h-96 rounded-3xl border border-white/10 bg-[#0b1220]/85 p-4">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data}>
          <CartesianGrid stroke="rgba(148,163,184,0.12)" vertical={false} />
          <XAxis dataKey="name" stroke="#64748b" tickLine={false} axisLine={false} />
          <YAxis stroke="#64748b" tickLine={false} axisLine={false} />
          <Tooltip
            contentStyle={{
              backgroundColor: '#09101d',
              border: '1px solid rgba(255,255,255,0.08)',
              borderRadius: 16,
              color: '#fff',
            }}
          />
          <Bar dataKey="uptimePercent" fill="#8ef58a" radius={[8, 8, 0, 0]} />
          <Bar dataKey="idlePercent" fill="#38bdf8" radius={[8, 8, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
