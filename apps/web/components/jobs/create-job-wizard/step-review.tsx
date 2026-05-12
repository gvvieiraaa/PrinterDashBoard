'use client';

import type { ProjectSummaryDto, FileAssetSummaryDto, PrintProfileDetailDto } from '@/lib/api/types';
import type { JobSettings } from './step-settings';

export function StepReview({
  project,
  file,
  profile,
  settings,
}: {
  project: ProjectSummaryDto;
  file: FileAssetSummaryDto & { sizeBytes: number };
  profile: PrintProfileDetailDto;
  settings: JobSettings;
}): React.JSX.Element {
  return (
    <div className="space-y-4">
      <Row label="Project" value={project.name} />
      <Row label="File" value={file.name} />
      <Row label="Print profile" value={`${profile.name} — ${profile.layerHeightMm}mm`} />
      <Row label="Title" value={settings.title} />
      <Row label="Quantity" value={String(settings.quantity)} />
      <Row label="Priority" value={settings.priority} />
      <Row label="Printer" value={settings.printerId ?? 'Global queue'} />
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3">
      <span className="text-sm text-slate-400">{label}</span>
      <span className="text-sm font-medium text-white">{value}</span>
    </div>
  );
}
