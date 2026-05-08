import { patchQueueEntrySchema, type QueuePriority } from '@print-farm/shared';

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
    const input = patchQueueEntrySchema.parse(await request.json());

    // Build data object, filtering out undefined values
    const data: { priority?: QueuePriority; printerId?: string | null } = {};
    if ('priority' in input && input.priority !== undefined) {
      data.priority = input.priority as QueuePriority;
    }
    if ('printerId' in input && input.printerId !== undefined) {
      data.printerId = input.printerId;
    }

    return queueService.updateEntry({
      organizationId: context.organizationId,
      queueEntryId: id,
      actorUserId: context.userId,
      data,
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
