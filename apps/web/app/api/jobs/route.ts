import { createJobSchema, jobStatusSchema, queuePrioritySchema } from '@print-farm/shared';

import { assertOrgAccess } from '@/lib/api/assert-org-access';
import { parsePagination } from '@/lib/api/parse-pagination';
import { safeRouteHandler } from '@/lib/api/safe-action';
import { jobService } from '@/server/services/job-service';

export async function GET(request: Request): Promise<Response> {
  return safeRouteHandler(async () => {
    const context = await assertOrgAccess(request);
    const url = new URL(request.url);
    const pagination = parsePagination(url.searchParams);
    const statusValue = url.searchParams.get('status');
    const priorityValue = url.searchParams.get('priority');
    const printerId = url.searchParams.get('printerId');
    const search = url.searchParams.get('search')?.trim() || undefined;

    return jobService.list({
      organizationId: context.organizationId,
      ...pagination,
      status: statusValue ? jobStatusSchema.parse(statusValue) : undefined,
      priority: priorityValue ? queuePrioritySchema.parse(priorityValue) : undefined,
      ...(printerId !== null ? { printerId } : {}),
      ...(search ? { search } : {}),
    });
  });
}

export async function POST(request: Request): Promise<Response> {
  return safeRouteHandler(async () => {
    const context = await assertOrgAccess(request);
    const input = createJobSchema.parse(await request.json());

    return jobService.create({
      organizationId: context.organizationId,
      actorUserId: context.userId,
      input: {
        ...input,
        organizationId: context.organizationId,
        createdById: context.userId ?? input.createdById ?? 'system',
      },
    });
  });
}
