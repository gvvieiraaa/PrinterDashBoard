import { ZodError } from 'zod';
import { updateFilamentSchema } from '@print-farm/shared';

import { assertOrgAccess } from '@/lib/api/assert-org-access';
import { apiError, apiNoContent } from '@/lib/api/api-response';
import { safeRouteHandler } from '@/lib/api/safe-action';
import { DomainError, ValidationError } from '@/lib/errors';
import { filamentService } from '@/server/services/filament-service';

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(request: Request, { params }: RouteParams): Promise<Response> {
  return safeRouteHandler(async () => {
    const context = await assertOrgAccess(request);
    const { id } = await params;
    return filamentService.getById(context.organizationId, id);
  });
}

export async function PATCH(request: Request, { params }: RouteParams): Promise<Response> {
  return safeRouteHandler(async () => {
    const context = await assertOrgAccess(request);
    const { id } = await params;
    const input = updateFilamentSchema.parse(await request.json());
    return filamentService.update(context.organizationId, id, input);
  });
}

// DELETE returns 204 — cannot use safeRouteHandler (it wraps in apiSuccess JSON)
export async function DELETE(request: Request, { params }: RouteParams): Promise<Response> {
  try {
    const context = await assertOrgAccess(request);
    const { id } = await params;
    await filamentService.delete(context.organizationId, id);
    return apiNoContent();
  } catch (error) {
    if (error instanceof ZodError) {
      return apiError(new ValidationError('Validation failed', error.flatten()));
    }
    if (error instanceof DomainError) return apiError(error);
    return apiError(
      new DomainError(
        'INTERNAL_ERROR',
        error instanceof Error ? error.message : 'Unexpected error',
        500,
      ),
    );
  }
}
