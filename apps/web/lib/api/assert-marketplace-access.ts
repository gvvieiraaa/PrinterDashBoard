import { timingSafeEqual } from 'crypto';

import { DomainError } from '@/lib/errors';
import { env } from '@/lib/env';

export function assertMarketplaceAccess(request: Request): void {
  const apiKey = request.headers.get('x-api-key');
  if (!env.MARKETPLACE_API_KEY || !apiKey) {
    throw new DomainError('UNAUTHORIZED', 'Invalid or missing API key', 401);
  }
  const match =
    apiKey.length === env.MARKETPLACE_API_KEY.length &&
    timingSafeEqual(Buffer.from(apiKey), Buffer.from(env.MARKETPLACE_API_KEY));
  if (!match) {
    throw new DomainError('UNAUTHORIZED', 'Invalid or missing API key', 401);
  }
}
