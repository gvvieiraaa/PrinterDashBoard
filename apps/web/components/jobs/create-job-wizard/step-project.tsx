'use client';

import { useState } from 'react';
import type { ProjectSummaryDto } from '@/lib/api/types';
import { useProjects } from '@/hooks/use-projects';

export function StepProject({
  selected,
  onSelect,
}: {
  selected: ProjectSummaryDto | null;
  onSelect: (project: ProjectSummaryDto) => void;
}): React.JSX.Element {
  const [search, setSearch] = useState('');
  const { data, isLoading } = useProjects({ pageSize: 50, ...(search ? { search } : {}) });

  return (
    <div className="space-y-4">
      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search projects…"
        className="input-dark"
      />
      {isLoading ? (
        <p className="text-sm text-slate-400">Loading…</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {data?.items.map((project) => (
            <button
              key={project.id}
              type="button"
              onClick={() => onSelect(project)}
              className={`rounded-2xl border p-4 text-left transition ${
                selected?.id === project.id
                  ? 'border-[#8ef58a] bg-[#8ef58a]/5'
                  : 'border-white/10 hover:border-white/20'
              }`}
            >
              <p className="font-medium text-white">{project.name}</p>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
