import { assertOrgAccess } from '@/lib/api/assert-org-access';
import { safeRouteHandler } from '@/lib/api/safe-action';
import { fileService } from '@/server/services/file-service';

export async function GET(request: Request): Promise<Response> {
  return safeRouteHandler(async () => {
    await assertOrgAccess(request);
    return fileService.scanFiles();
  });
}
