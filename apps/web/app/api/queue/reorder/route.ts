import { reorderQueueSchema } from '@print-farm/shared';

import { assertOrgAccess } from '@/lib/api/assert-org-access';
import { safeRouteHandler } from '@/lib/api/safe-action';
import { queueService } from '@/server/services/queue-service';

export async function POST(request: Request): Promise<Response> {
  return safeRouteHandler(async () => {
    const context = await assertOrgAccess(request);
    const input = reorderQueueSchema.parse(await request.json());

    return queueService.reorder({
      organizationId: context.organizationId,
      actorUserId: context.userId,
      input,
    });
  });
}
