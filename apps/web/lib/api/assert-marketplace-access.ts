import { DomainError } from '@/lib/errors';
import { env } from '@/lib/env';

export function assertMarketplaceAccess(request: Request): void {
  const apiKey = request.headers.get('x-api-key');
  if (!env.MARKETPLACE_API_KEY || !apiKey || apiKey !== env.MARKETPLACE_API_KEY) {
    throw new DomainError('UNAUTHORIZED', 'Invalid or missing API key', 401);
  }
}
