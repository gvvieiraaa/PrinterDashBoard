import { connectorJobResultSchema } from '@print-farm/shared';
import { z } from 'zod';

import { assertOrgAccess } from '@/lib/api/assert-org-access';
import { safeRouteHandler } from '@/lib/api/safe-action';
import { connectorService } from '@/server/services/connector-service';

const resultSchema = z.object({
  organizationId: z.string().cuid().optional(),
  payload: connectorJobResultSchema,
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
    const input = resultSchema.parse(await request.json());

    return connectorService.recordJobResult({
      organizationId: input.organizationId ?? context.organizationId,
      connectorNodeId: id,
      input: input.payload,
    });
  });
}
