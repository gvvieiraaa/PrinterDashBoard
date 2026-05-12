'use client';

import { usePrinters } from '@/hooks/use-printers';

const PRIORITIES = ['LOW', 'NORMAL', 'HIGH', 'URGENT'] as const;

export interface JobSettings {
  title: string;
  quantity: number;
  priority: (typeof PRIORITIES)[number];
  printerId: string | null;
}

export function StepSettings({
  settings,
  defaultTitle,
  onChange,
}: {
  settings: JobSettings;
  defaultTitle: string;
  onChange: (settings: JobSettings) => void;
}): React.JSX.Element {
  const printers = usePrinters({ page: 1, pageSize: 100 });

  function set<K extends keyof JobSettings>(key: K, value: JobSettings[K]) {
    onChange({ ...settings, [key]: value });
  }

  return (
    <div className="space-y-5">
      <div>
        <label className="label-dark">Title</label>
        <input
          value={settings.title || defaultTitle}
          onChange={(e) => set('title', e.target.value)}
          placeholder={defaultTitle}
          className="input-dark mt-1.5"
        />
      </div>

      <div>
        <label className="label-dark">Quantity</label>
        <input
          type="number"
          min={1}
          value={settings.quantity}
          onChange={(e) => set('quantity', Math.max(1, Number(e.target.value)))}
          className="input-dark mt-1.5"
        />
      </div>

      <div>
        <label className="label-dark">Priority</label>
        <div className="mt-1.5 grid grid-cols-4 gap-2">
          {PRIORITIES.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => set('priority', p)}
              className={`rounded-xl border px-3 py-2.5 text-xs font-medium transition ${
                settings.priority === p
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
        <label className="label-dark">Printer (optional)</label>
        <select
          value={settings.printerId ?? ''}
          onChange={(e) => set('printerId', e.target.value || null)}
          className="input-dark mt-1.5"
        >
          <option value="">Global queue</option>
          {printers.data?.items.map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
      </div>
    </div>
  );
}
