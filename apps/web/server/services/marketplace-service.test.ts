import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockDb = {
  product: {
    findMany: vi.fn(),
    findFirst: vi.fn(),
  },
  project: {
    upsert: vi.fn(),
  },
  user: {
    findFirst: vi.fn(),
  },
};

const mockJobService = {
  create: vi.fn(),
};

const mockMarketplaceRepository = {
  findOrder: vi.fn(),
  createOrder: vi.fn(),
  findMany: vi.fn(),
  count: vi.fn(),
};

vi.mock('@/lib/db', () => ({ db: mockDb }));
vi.mock('@/server/services/job-service', () => ({ jobService: mockJobService }));
vi.mock('@/server/repositories/marketplace-repository', () => ({
  marketplaceRepository: mockMarketplaceRepository,
}));
vi.mock('@/lib/errors', () => ({
  DomainError: class DomainError extends Error {
    constructor(public code: string, message: string, public statusCode: number) {
      super(message);
    }
  },
}));

const { marketplaceService } = await import('./marketplace-service');

const ORG = 'org-1';
const PLATFORM = 'mercadolivre';
const ORDER_ID = 'order-abc';
const SKU = 'VASE-01';

beforeEach(() => {
  vi.clearAllMocks();
});

// ─── getSkuMap ────────────────────────────────────────────────────────────────

describe('marketplaceService.getSkuMap', () => {
  it('returns empty map when no products have SKU', async () => {
    mockDb.product.findMany.mockResolvedValue([]);
    const result = await marketplaceService.getSkuMap(ORG);
    expect(result).toEqual({});
  });

  it('filters out products missing fileAssetId', async () => {
    mockDb.product.findMany.mockResolvedValue([
      { sku: SKU, name: 'Vase', fileAssetId: null, printProfile: null },
    ]);
    const result = await marketplaceService.getSkuMap(ORG);
    expect(result).toEqual({});
  });

  it('returns map keyed by SKU for valid products', async () => {
    mockDb.product.findMany.mockResolvedValue([
      { sku: SKU, name: 'Vase', fileAssetId: 'file-1', printProfile: { requiredMaterial: 'PLA' } },
    ]);
    const result = await marketplaceService.getSkuMap(ORG);
    expect(result).toEqual({
      [SKU]: { fileAssetId: 'file-1', productName: 'Vase', requiredMaterial: 'PLA' },
    });
  });

  it('returns null requiredMaterial when product has no print profile', async () => {
    mockDb.product.findMany.mockResolvedValue([
      { sku: SKU, name: 'Vase', fileAssetId: 'file-1', printProfile: null },
    ]);
    const result = await marketplaceService.getSkuMap(ORG);
    expect(result[SKU]!.requiredMaterial).toBeNull();
  });
});

// ─── forwardOrder ─────────────────────────────────────────────────────────────

describe('marketplaceService.forwardOrder', () => {
  const BASE_ARGS = {
    organizationId: ORG,
    platform: PLATFORM,
    externalOrderId: ORDER_ID,
    sku: SKU,
    quantity: 2,
  };

  function setupSuccess() {
    mockMarketplaceRepository.findOrder.mockResolvedValue(null);
    mockDb.product.findFirst.mockResolvedValue({ name: 'Vase', fileAssetId: 'file-1' });
    mockDb.project.upsert.mockResolvedValue({ id: 'proj-1' });
    mockDb.user.findFirst.mockResolvedValue({ id: 'user-1' });
    mockJobService.create
      .mockResolvedValueOnce({ job: { id: 'job-1' } })
      .mockResolvedValueOnce({ job: { id: 'job-2' } });
    mockMarketplaceRepository.createOrder.mockResolvedValue({});
  }

  it('returns alreadyProcessed when order exists', async () => {
    mockMarketplaceRepository.findOrder.mockResolvedValue({ jobIds: ['job-1', 'job-2'] });
    const result = await marketplaceService.forwardOrder(BASE_ARGS);
    expect(result).toEqual({ alreadyProcessed: true, jobIds: ['job-1', 'job-2'] });
    expect(mockJobService.create).not.toHaveBeenCalled();
  });

  it('creates one job per quantity unit', async () => {
    setupSuccess();
    const result = await marketplaceService.forwardOrder(BASE_ARGS);
    expect(result.alreadyProcessed).toBe(false);
    expect(result.jobIds).toEqual(['job-1', 'job-2']);
    expect(mockJobService.create).toHaveBeenCalledTimes(2);
  });

  it('throws VALIDATION_ERROR when quantity is 0', async () => {
    await expect(
      marketplaceService.forwardOrder({ ...BASE_ARGS, quantity: 0 }),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
  });

  it('throws VALIDATION_ERROR when SKU not found', async () => {
    mockMarketplaceRepository.findOrder.mockResolvedValue(null);
    mockDb.product.findFirst.mockResolvedValue(null);
    await expect(marketplaceService.forwardOrder(BASE_ARGS)).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    });
  });

  it('throws NOT_FOUND when org has no owner user', async () => {
    mockMarketplaceRepository.findOrder.mockResolvedValue(null);
    mockDb.product.findFirst.mockResolvedValue({ name: 'Vase', fileAssetId: 'file-1' });
    mockDb.project.upsert.mockResolvedValue({ id: 'proj-1' });
    mockDb.user.findFirst.mockResolvedValue(null);
    await expect(marketplaceService.forwardOrder(BASE_ARGS)).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
  });

  it('persists order only after all jobs succeed', async () => {
    setupSuccess();
    await marketplaceService.forwardOrder(BASE_ARGS);
    expect(mockMarketplaceRepository.createOrder).toHaveBeenCalledWith(
      expect.objectContaining({ jobIds: ['job-1', 'job-2'], quantity: 2 }),
    );
  });

  it('does not persist order when job creation fails', async () => {
    mockMarketplaceRepository.findOrder.mockResolvedValue(null);
    mockDb.product.findFirst.mockResolvedValue({ name: 'Vase', fileAssetId: 'file-1' });
    mockDb.project.upsert.mockResolvedValue({ id: 'proj-1' });
    mockDb.user.findFirst.mockResolvedValue({ id: 'user-1' });
    mockJobService.create.mockRejectedValue(new Error('DB error'));
    await expect(marketplaceService.forwardOrder(BASE_ARGS)).rejects.toThrow('DB error');
    expect(mockMarketplaceRepository.createOrder).not.toHaveBeenCalled();
  });
});

// ─── listOrders ───────────────────────────────────────────────────────────────

describe('marketplaceService.listOrders', () => {
  it('returns paginated items with ISO forwardedAt', async () => {
    const forwardedAt = new Date('2025-01-15T10:00:00Z');
    mockMarketplaceRepository.findMany.mockResolvedValue([
      { id: 'o-1', platform: PLATFORM, externalOrderId: ORDER_ID, sku: SKU, quantity: 1, jobIds: ['j-1'], forwardedAt },
    ]);
    mockMarketplaceRepository.count.mockResolvedValue(1);

    const result = await marketplaceService.listOrders({ organizationId: ORG, page: 1, pageSize: 20 });

    expect(result.items).toHaveLength(1);
    expect(result.items[0]!.forwardedAt).toBe(forwardedAt.toISOString());
    expect(result.total).toBe(1);
    expect(result.page).toBe(1);
  });

  it('computes skip correctly from page and pageSize', async () => {
    mockMarketplaceRepository.findMany.mockResolvedValue([]);
    mockMarketplaceRepository.count.mockResolvedValue(0);

    await marketplaceService.listOrders({ organizationId: ORG, page: 3, pageSize: 10 });

    expect(mockMarketplaceRepository.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 20, take: 10 }),
    );
  });
});
