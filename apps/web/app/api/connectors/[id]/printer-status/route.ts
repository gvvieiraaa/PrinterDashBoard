import { printerSnapshotSchema } from '@print-farm/shared';
import { z } from 'zod';

import { assertOrgAccess } from '@/lib/api/assert-org-access';
import { safeRouteHandler } from '@/lib/api/safe-action';
import { connectorService } from '@/server/services/connector-service';

const printerStatusSchema = z.object({
  organizationId: z.string().cuid().optional(),
  printerId: z.string().cuid(),
  snapshot: printerSnapshotSchema,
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
    const input = printerStatusSchema.parse(await request.json());

    return connectorService.ingestPrinterStatus({
      organizationId: input.organizationId ?? context.organizationId,
      connectorNodeId: id,
      printerId: input.printerId,
      snapshot: input.snapshot,
    });
  });
}
