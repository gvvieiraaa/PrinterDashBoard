import { assertOrgAccess } from '@/lib/api/assert-org-access';
import { parsePagination } from '@/lib/api/parse-pagination';
import { safeRouteHandler } from '@/lib/api/safe-action';
import { projectRepository } from '@/server/repositories/project-repository';

export async function GET(request: Request): Promise<Response> {
  return safeRouteHandler(async () => {
    const context = await assertOrgAccess(request);
    const url = new URL(request.url);
    const pagination = parsePagination(url.searchParams);
    const search = url.searchParams.get('search') ?? undefined;

    const [items, total] = await Promise.all([
      projectRepository.findMany({ organizationId: context.organizationId, skip: pagination.skip, take: pagination.take, ...(search !== undefined && { search }) }),
      projectRepository.count({ organizationId: context.organizationId, ...(search !== undefined && { search }) }),
    ]);

    return { items, page: pagination.page, pageSize: pagination.pageSize, total };
  });
}
