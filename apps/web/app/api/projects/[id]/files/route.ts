import { assertOrgAccess } from '@/lib/api/assert-org-access';
import { safeRouteHandler } from '@/lib/api/safe-action';
import { projectRepository } from '@/server/repositories/project-repository';

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(request: Request, { params }: RouteParams): Promise<Response> {
  return safeRouteHandler(async () => {
    await assertOrgAccess(request);
    const { id } = await params;
    return projectRepository.findFiles(id);
  });
}
