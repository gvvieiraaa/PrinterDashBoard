import { assertOrgAccess } from '@/lib/api/assert-org-access';
import { safeRouteHandler } from '@/lib/api/safe-action';
import { queueService } from '@/server/services/queue-service';

export async function POST(request: Request): Promise<Response> {
  return safeRouteHandler(async () => {
    const context = await assertOrgAccess(request);

    return queueService.autoAssign({
      organizationId: context.organizationId,
      actorUserId: context.userId,
    });
  });
}
