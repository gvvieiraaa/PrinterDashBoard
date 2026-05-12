'use client';

import type { FileAssetSummaryDto } from '@/lib/api/types';
import { useProjectFiles } from '@/hooks/use-project-files';

export function StepFile({
  projectId,
  selected,
  onSelect,
}: {
  projectId: string;
  selected: (FileAssetSummaryDto & { sizeBytes: number }) | null;
  onSelect: (file: FileAssetSummaryDto & { sizeBytes: number }) => void;
}): React.JSX.Element {
  const { data, isLoading } = useProjectFiles(projectId);

  if (isLoading) return <p className="text-sm text-slate-400">Loading files…</p>;
  if (!data?.length) return <p className="text-sm text-slate-400">No files found for this project.</p>;

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {data.map((file) => (
        <button
          key={file.id}
          type="button"
          onClick={() => onSelect(file)}
          className={`rounded-2xl border p-4 text-left transition ${
            selected?.id === file.id
              ? 'border-[#8ef58a] bg-[#8ef58a]/5'
              : 'border-white/10 hover:border-white/20'
          }`}
        >
          <p className="font-medium text-white">{file.name}</p>
          <p className="mt-1 text-xs text-slate-500">{file.mimeType}</p>
        </button>
      ))}
    </div>
  );
}
