'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';

import { AppPageHeader } from '@/components/common/app-page-header';
import { WizardProgress } from '@/components/jobs/create-job-wizard/wizard-progress';
import { StepProject } from '@/components/jobs/create-job-wizard/step-project';
import { StepFile } from '@/components/jobs/create-job-wizard/step-file';
import { StepPrintProfile } from '@/components/jobs/create-job-wizard/step-print-profile';
import { StepSettings } from '@/components/jobs/create-job-wizard/step-settings';
import { StepPricing } from '@/components/jobs/create-job-wizard/step-pricing';
import { StepReview } from '@/components/jobs/create-job-wizard/step-review';
import type { JobSettings } from '@/components/jobs/create-job-wizard/step-settings';
import type { ProjectSummaryDto, FileAssetSummaryDto, PrintProfileDetailDto } from '@/lib/api/types';
import { apiClient } from '@/lib/api/client';

const TOTAL_STEPS = 6;

export default function NewJobPage(): React.JSX.Element {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [project, setProject] = useState<ProjectSummaryDto | null>(null);
  const [file, setFile] = useState<(FileAssetSummaryDto & { sizeBytes: number }) | null>(null);
  const [profile, setProfile] = useState<PrintProfileDetailDto | null>(null);
  const [settings, setSettings] = useState<JobSettings>({
    title: '',
    quantity: 1,
    priority: 'NORMAL',
    printerId: null,
  });
  const [isPending, startTransition] = useTransition();

  function goNext() {
    setStep((s) => Math.min(s + 1, TOTAL_STEPS));
  }

  function goPrev() {
    setStep((s) => Math.max(s - 1, 1));
  }

  function handleProjectSelect(p: ProjectSummaryDto) {
    setProject(p);
    setFile(null);
  }

  const canAdvance =
    (step === 1 && project !== null) ||
    (step === 2 && file !== null) ||
    (step === 3 && profile !== null) ||
    (step === 4 && settings.title.trim().length > 0 && settings.quantity >= 1) ||
    step === 5 ||
    step === 6;

  function handleSubmit() {
    if (!project || !file || !profile) return;

    startTransition(async () => {
      const job = await apiClient.post<{ id: string }>('/api/jobs', {
        projectId: project.id,
        fileAssetId: file.id,
        printProfileId: profile.id,
        title: settings.title || file.name,
        quantity: settings.quantity,
        priority: settings.priority,
        printerId: settings.printerId,
        requiredMaterial: profile.requiredMaterial ?? undefined,
        requiresAms: profile.requiresAms,
        requiredNozzleMm: profile.requiredNozzleMm ?? undefined,
      });
      router.push(`/jobs/${job.id}`);
    });
  }

  return (
    <div className="space-y-8">
      <AppPageHeader
        eyebrow="Jobs"
        title="New job"
        description={`Step ${step} of ${TOTAL_STEPS}`}
        actions={<WizardProgress current={step} />}
      />

      <div className="rounded-3xl border border-white/10 bg-[#0b1220]/85 p-6">
        {step === 1 && (
          <StepProject selected={project} onSelect={handleProjectSelect} />
        )}
        {step === 2 && project && (
          <StepFile projectId={project.id} selected={file} onSelect={setFile} />
        )}
        {step === 3 && (
          <StepPrintProfile selected={profile} onSelect={setProfile} />
        )}
        {step === 4 && (
          <StepSettings
            settings={settings}
            defaultTitle={file?.name ?? ''}
            onChange={setSettings}
          />
        )}
        {step === 5 && <StepPricing />}
        {step === 6 && project && file && profile && (
          <StepReview project={project} file={file} profile={profile} settings={settings} />
        )}
      </div>

      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={goPrev}
          disabled={step === 1}
          className="rounded-2xl border border-white/10 px-5 py-2.5 text-sm text-slate-400 disabled:opacity-30 hover:text-white"
        >
          Back
        </button>

        {step < TOTAL_STEPS ? (
          <button
            type="button"
            onClick={goNext}
            disabled={!canAdvance}
            className="rounded-2xl bg-[#8ef58a] px-5 py-2.5 text-sm font-semibold text-[#09111f] disabled:opacity-40"
          >
            Next
          </button>
        ) : (
          <button
            type="button"
            onClick={handleSubmit}
            disabled={isPending}
            className="rounded-2xl bg-[#8ef58a] px-5 py-2.5 text-sm font-semibold text-[#09111f] disabled:opacity-40"
          >
            {isPending ? 'Creating…' : 'Create job'}
          </button>
        )}
      </div>
    </div>
  );
}
