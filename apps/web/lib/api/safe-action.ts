import { ZodError, type ZodSchema } from 'zod';

import { DomainError, ValidationError } from '@/lib/errors';

import { apiError, apiSuccess } from './api-response';

interface HandlerArgs<TBody, TContext> {
  body: TBody;
  context: TContext;
}

export async function parseJsonBody<T>(
  request: Request,
  schema?: ZodSchema<T>,
): Promise<T | undefined> {
  if (!schema) {
    return undefined;
  }

  const json = (await request.json()) as unknown;
  return schema.parse(json);
}

export async function safeAction<TBody, TResult, TContext = undefined>(
  executor: (args: HandlerArgs<TBody, TContext>) => Promise<TResult>,
  options?: {
    request?: Request;
    bodySchema?: ZodSchema<TBody>;
    context?: TContext;
  },
): Promise<Response> {
  try {
    const body = options?.request && options.bodySchema
      ? await parseJsonBody(options.request, options.bodySchema)
      : undefined;

    const result = await executor({
      body: body as TBody,
      context: options?.context as TContext,
    });

    return apiSuccess(result);
  } catch (error) {
    if (error instanceof ZodError) {
      return apiError(new ValidationError('Validation failed', error.flatten()));
    }

    if (error instanceof DomainError) {
      return apiError(error);
    }

    return apiError(
      new DomainError(
        'INTERNAL_ERROR',
        error instanceof Error ? error.message : 'Unexpected error',
        500,
      ),
    );
  }
}

export async function safeRouteHandler<TResult>(
  executor: () => Promise<TResult>,
): Promise<Response> {
  try {
    const result = await executor();
    return apiSuccess(result);
  } catch (error) {
    if (error instanceof ZodError) {
      return apiError(new ValidationError('Validation failed', error.flatten()));
    }

    if (error instanceof DomainError) {
      return apiError(error);
    }

    return apiError(
      new DomainError(
        'INTERNAL_ERROR',
        error instanceof Error ? error.message : 'Unexpected error',
        500,
      ),
    );
  }
}
