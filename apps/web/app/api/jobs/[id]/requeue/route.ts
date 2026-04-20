import { requeueJobSchema } from '@print-farm/shared';

import { assertOrgAccess } from '@/lib/api/assert-org-access';
import { safeRouteHandler } from '@/lib/api/safe-action';
import { jobService } from '@/server/services/job-service';

interface RouteParams {
  params: Promise<{
    id: string;
  }>;
}

export async function POST(request: Request, { params }: RouteParams): Promise<Response> {
  return safeRouteHandler(async () => {
    const context = await assertOrgAccess(request);
    const { id } = await params;
    const input = requeueJobSchema.parse(await request.json());

    return jobService.requeue({
      organizationId: context.organizationId,
      jobId: id,
      actorUserId: context.userId,
      input,
    });
  });
}
