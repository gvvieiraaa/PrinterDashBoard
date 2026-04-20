'use client';

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import type { JobAnalyticsDto } from '@/lib/api/types';

function aggregateTimeline(jobs: JobAnalyticsDto['timeline']) {
  const map = new Map<string, { date: string; completed: number; failed: number; created: number }>();

  for (const item of jobs) {
    const date = item.createdAt.slice(0, 10);
    const current = map.get(date) ?? { date, completed: 0, failed: 0, created: 0 };
    current.created += 1;

    if (item.status === 'COMPLETED') {
      current.completed += 1;
    }

    if (item.status === 'FAILED') {
      current.failed += 1;
    }

    map.set(date, current);
  }

  return Array.from(map.values());
}

export function JobsChart({
  analytics,
}: {
  analytics: JobAnalyticsDto;
}): React.JSX.Element {
  const timeline = aggregateTimeline(analytics.timeline);
  const failures = Object.entries(analytics.byFailureReason).map(([name, value]) => ({
    name,
    value,
  }));

  return (
    <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
      <div className="h-80 rounded-3xl border border-white/10 bg-[#0b1220]/85 p-4">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={timeline}>
            <CartesianGrid stroke="rgba(148,163,184,0.12)" vertical={false} />
            <XAxis dataKey="date" stroke="#64748b" tickLine={false} axisLine={false} />
            <YAxis stroke="#64748b" tickLine={false} axisLine={false} />
            <Tooltip
              contentStyle={{
                backgroundColor: '#09101d',
                border: '1px solid rgba(255,255,255,0.08)',
                borderRadius: 16,
                color: '#fff',
              }}
            />
            <Legend />
            <Bar dataKey="created" fill="#38bdf8" radius={[8, 8, 0, 0]} />
            <Bar dataKey="completed" fill="#8ef58a" radius={[8, 8, 0, 0]} />
            <Bar dataKey="failed" fill="#fb7185" radius={[8, 8, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="rounded-3xl border border-white/10 bg-[#0b1220]/85 p-5">
        <h3 className="text-lg font-semibold text-white">Failure categories</h3>
        <div className="mt-4 space-y-3">
          {failures.map((failure) => (
            <div key={failure.name}>
              <div className="mb-2 flex items-center justify-between text-sm text-slate-300">
                <span>{failure.name}</span>
                <span>{failure.value}</span>
              </div>
              <div className="h-2 rounded-full bg-white/8">
                <div
                  className="h-2 rounded-full bg-rose-400"
                  style={{
                    width: `${(failure.value / Math.max(...failures.map((item) => item.value), 1)) * 100}%`,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
