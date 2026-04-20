import { NextResponse } from 'next/server';

import type { DomainError } from '@/lib/errors';

export function apiSuccess<T>(data: T, init?: ResponseInit): NextResponse {
  return NextResponse.json(
    {
      success: true,
      data,
    },
    init,
  );
}

export function apiError(error: DomainError): NextResponse {
  return NextResponse.json(
    {
      success: false,
      error: {
        code: error.code,
        message: error.message,
        details: error.details ?? null,
      },
    },
    {
      status: error.status,
    },
  );
}

export function apiNoContent(): Response {
  return new Response(null, {
    status: 204,
  });
}
