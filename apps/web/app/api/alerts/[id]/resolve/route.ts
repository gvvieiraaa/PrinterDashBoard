import { assertOrgAccess } from '@/lib/api/assert-org-access';
import { safeRouteHandler } from '@/lib/api/safe-action';
import { alertService } from '@/server/services/alert-service';

interface RouteParams {
  params: Promise<{
    id: string;
  }>;
}

export async function POST(request: Request, { params }: RouteParams): Promise<Response> {
  return safeRouteHandler(async () => {
    const context = await assertOrgAccess(request);
    const { id } = await params;

    return alertService.resolve({
      organizationId: context.organizationId,
      alertId: id,
      actorUserId: context.userId,
    });
  });
}
