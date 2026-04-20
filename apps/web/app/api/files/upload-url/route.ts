import { safeRouteHandler } from '@/lib/api/safe-action';
import { createUploadUrlSchema, fileService } from '@/server/services/file-service';

export async function POST(request: Request): Promise<Response> {
  return safeRouteHandler(async () => {
    const input = createUploadUrlSchema.parse(await request.json());
    return fileService.createUploadUrl(input);
  });
}
