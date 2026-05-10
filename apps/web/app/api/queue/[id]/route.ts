import { patchQueueEntrySchema } from '@print-farm/shared';

import { assertOrgAccess } from '@/lib/api/assert-org-access';
import { safeRouteHandler } from '@/lib/api/safe-action';
import { queueService } from '@/server/services/queue-service';

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, { params }: RouteParams): Promise<Response> {
  return safeRouteHandler(async () => {
    const context = await assertOrgAccess(request);
    const { id } = await params;
    const { priority, printerId } = patchQueueEntrySchema.parse(await request.json());

    return queueService.updateEntry({
      organizationId: context.organizationId,
      queueEntryId: id,
      actorUserId: context.userId,
      data: {
        ...(priority !== undefined && { priority }),
        ...(printerId !== undefined && { printerId }),
      },
    });
  });
}

export async function DELETE(request: Request, { params }: RouteParams): Promise<Response> {
  return safeRouteHandler(async () => {
    const context = await assertOrgAccess(request);
    const { id } = await params;

    return queueService.cancelEntry({
      organizationId: context.organizationId,
      queueEntryId: id,
      actorUserId: context.userId,
    });
  });
}
