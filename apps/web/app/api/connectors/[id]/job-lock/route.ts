import { z } from 'zod';

import { assertOrgAccess } from '@/lib/api/assert-org-access';
import { safeRouteHandler } from '@/lib/api/safe-action';
import { connectorService } from '@/server/services/connector-service';

const lockSchema = z.object({
  organizationId: z.string().cuid().optional(),
  queueEntryId: z.string().cuid(),
  lockDurationMs: z.number().int().positive().optional(),
});

interface RouteParams {
  params: Promise<{
    id: string;
  }>;
}

export async function POST(request: Request, { params }: RouteParams): Promise<Response> {
  return safeRouteHandler(async () => {
    const context = await assertOrgAccess(request);
    const { id } = await params;
    const input = lockSchema.parse(await request.json());

    return connectorService.lockJob({
      organizationId: input.organizationId ?? context.organizationId,
      connectorNodeId: id,
      queueEntryId: input.queueEntryId,
      ...(input.lockDurationMs !== undefined ? { lockDurationMs: input.lockDurationMs } : {}),
    });
  });
}
