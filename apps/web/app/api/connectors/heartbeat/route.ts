import { connectorHeartbeatInputSchema } from '@print-farm/shared';
import { z } from 'zod';

import { assertOrgAccess } from '@/lib/api/assert-org-access';
import { safeRouteHandler } from '@/lib/api/safe-action';
import { connectorService } from '@/server/services/connector-service';

export async function POST(request: Request): Promise<Response> {
  return safeRouteHandler(async () => {
    const context = await assertOrgAccess(request);
    const payload = z
      .object({
        organizationId: z.string().cuid().optional(),
        connectorNodeId: z.string().cuid(),
        status: connectorHeartbeatInputSchema.shape.status,
        queueDepth: connectorHeartbeatInputSchema.shape.queueDepth,
        printerCount: connectorHeartbeatInputSchema.shape.printerCount,
        metadata: connectorHeartbeatInputSchema.shape.metadata,
      })
      .parse(await request.json());

    return connectorService.heartbeat({
      organizationId: payload.organizationId ?? context.organizationId,
      connectorNodeId: payload.connectorNodeId,
      status: payload.status,
      queueDepth: payload.queueDepth,
      printerCount: payload.printerCount,
      ...(payload.metadata ? { metadata: payload.metadata } : {}),
    });
  });
}
