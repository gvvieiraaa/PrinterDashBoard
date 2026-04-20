import { assertOrgAccess } from '@/lib/api/assert-org-access';
import { safeRouteHandler } from '@/lib/api/safe-action';
import { dispatchService } from '@/server/services/dispatch-service';

interface RouteParams {
  params: Promise<{
    id: string;
  }>;
}

export async function POST(request: Request, { params }: RouteParams): Promise<Response> {
  return safeRouteHandler(async () => {
    const context = await assertOrgAccess(request);
    const { id } = await params;

    return dispatchService.dispatchJob({
      organizationId: context.organizationId,
      jobId: id,
      actorUserId: context.userId,
    });
  });
}
