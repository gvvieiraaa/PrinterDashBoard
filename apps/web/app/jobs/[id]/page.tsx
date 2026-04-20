'use client';

import { use } from 'react';

import { AppPageHeader } from '@/components/common/app-page-header';
import { ErrorState } from '@/components/common/error-state';
import { LoadingState } from '@/components/common/loading-state';
import { JobDetailsPanel } from '@/components/jobs/job-details-panel';
import { useJob } from '@/hooks/use-job';

interface PageProps {
  params: Promise<{
    id: string;
  }>;
}

export default function JobDetailsPage({ params }: PageProps): React.JSX.Element {
  const jobId = use(params).id;
  const { job, printers, error, isLoading, refetch, assign, requeue, cancel, dispatch } = useJob(jobId);

  if (isLoading) {
    return <LoadingState title="Carregando job" />;
  }

  if (error || !job) {
    return <ErrorState onRetry={() => void refetch()} description={error?.message} />;
  }

  return (
    <div className="space-y-8">
      <AppPageHeader
        eyebrow="Job detail"
        title={job.title}
        description="Detalhes completos do job, historico operacional, tentativas registradas e acoes reais de atribuicao, requeue, cancelamento e dispatch."
      />

      <JobDetailsPanel
        job={job}
        printers={printers}
        onAssign={(printerId) => assign({ printerId })}
        onRequeue={(input) => requeue(input)}
        onCancel={(reason) => cancel({ reason })}
        onDispatch={dispatch}
      />
    </div>
  );
}
