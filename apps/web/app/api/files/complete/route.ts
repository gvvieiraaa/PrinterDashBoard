import { fileCompleteSchema } from '@print-farm/shared';
import { z } from 'zod';

import { safeRouteHandler } from '@/lib/api/safe-action';
import { fileService } from '@/server/services/file-service';

const completeSchema = z.object({
  organizationId: z.string().cuid(),
  payload: fileCompleteSchema,
});

export async function POST(request: Request): Promise<Response> {
  return safeRouteHandler(async () => {
    const input = completeSchema.parse(await request.json());
    return fileService.completeUpload(input.organizationId, input.payload);
  });
}
