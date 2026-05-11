import type { QueuePriority } from '@prisma/client';

import { assertOrgAccess } from '@/lib/api/assert-org-access';
import { safeRouteHandler } from '@/lib/api/safe-action';
import { productService } from '@/server/services/product-service';

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function POST(request: Request, { params }: RouteParams): Promise<Response> {
  return safeRouteHandler(async () => {
    const context = await assertOrgAccess(request);
    const { id } = await params;
    const body = (await request.json()) as {
      quantity: number;
      priority: QueuePriority;
      printerId?: string | null;
    };
    return productService.quickQueue({
      organizationId: context.organizationId,
      actorUserId: context.userId!,
      productId: id,
      quantity: body.quantity,
      priority: body.priority,
      printerId: body.printerId ?? null,
    });
  });
}
