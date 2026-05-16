import { describe, it, expect, vi, beforeEach } from 'vitest';
import { assertMarketplaceAccess } from './assert-marketplace-access';

function makeRequest(apiKey?: string): Request {
  const headers = new Headers();
  if (apiKey !== undefined) headers.set('x-api-key', apiKey);
  return new Request('http://localhost/api/marketplace/orders', { headers });
}

describe('assertMarketplaceAccess', () => {
  const VALID_KEY = 'valid-secret-key-1234';

  beforeEach(() => {
    vi.resetModules();
    vi.doMock('@/lib/env', () => ({ env: { MARKETPLACE_API_KEY: VALID_KEY } }));
  });

  it('throws 401 when x-api-key header is missing', async () => {
    const { assertMarketplaceAccess: fn } = await import('./assert-marketplace-access');
    expect(() => fn(makeRequest())).toThrow();
  });

  it('throws 401 when key is wrong', async () => {
    const { assertMarketplaceAccess: fn } = await import('./assert-marketplace-access');
    expect(() => fn(makeRequest('wrong-key'))).toThrow();
  });

  it('throws 401 when key has same length but different content', async () => {
    const { assertMarketplaceAccess: fn } = await import('./assert-marketplace-access');
    const sameLength = 'X'.repeat(VALID_KEY.length);
    expect(() => fn(makeRequest(sameLength))).toThrow();
  });

  it('does not throw when key matches', async () => {
    const { assertMarketplaceAccess: fn } = await import('./assert-marketplace-access');
    expect(() => fn(makeRequest(VALID_KEY))).not.toThrow();
  });
});
