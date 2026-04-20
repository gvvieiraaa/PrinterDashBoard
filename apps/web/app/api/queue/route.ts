import { jobStatusSchema, queuePrioritySchema } from '@print-farm/shared';

import { assertOrgAccess } from '@/lib/api/assert-org-access';
import { parsePagination } from '@/lib/api/parse-pagination';
import { safeRouteHandler } from '@/lib/api/safe-action';
import { queueService } from '@/server/services/queue-service';

export async function GET(request: Request): Promise<Response> {
  return safeRouteHandler(async () => {
    const context = await assertOrgAccess(request);
    const url = new URL(request.url);
    const pagination = parsePagination(url.searchParams);
    const printerId = url.searchParams.get('printerId');
    const priorityValue = url.searchParams.get('priority');
    const statusValue = url.searchParams.get('status');
    const material = url.searchParams.get('material')?.trim() || undefined;
    const search = url.searchParams.get('search')?.trim() || undefined;

    return queueService.list({
      organizationId: context.organizationId,
      ...pagination,
      ...(printerId !== null ? { printerId } : {}),
      ...(priorityValue ? { priority: queuePrioritySchema.parse(priorityValue) } : {}),
      ...(statusValue ? { jobStatus: jobStatusSchema.parse(statusValue) } : {}),
      ...(material ? { material } : {}),
      ...(search ? { search } : {}),
    });
  });
}
