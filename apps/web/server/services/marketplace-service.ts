import { db } from '@/lib/db';

import { DomainError } from '@/lib/errors';
import { jobService } from './job-service';
import { marketplaceRepository } from '../repositories/marketplace-repository';

const MARKETPLACE_PROJECT_SLUG = 'marketplace-orders';

async function findOrCreateMarketplaceProject(organizationId: string): Promise<string> {
  const project = await db.project.upsert({
    where: { organizationId_slug: { organizationId, slug: MARKETPLACE_PROJECT_SLUG } },
    update: {},
    create: { organizationId, name: 'Marketplace Orders', slug: MARKETPLACE_PROJECT_SLUG },
    select: { id: true },
  });
  return project.id;
}

async function findOrgOwner(organizationId: string): Promise<string> {
  const owner = await db.user.findFirst({
    where: { organizationId, role: 'OWNER' },
    select: { id: true },
  });
  if (!owner) {
    throw new DomainError('NOT_FOUND', 'No owner user found for organization', 404);
  }
  return owner.id;
}

export const marketplaceService = {
  async getSkuMap(organizationId: string): Promise<
    Record<string, { fileAssetId: string; productName: string; requiredMaterial: string | null }>
  > {
    const products = await db.product.findMany({
      where: { organizationId, active: true, sku: { not: null } },
      select: {
        sku: true,
        name: true,
        fileAssetId: true,
        printProfile: { select: { requiredMaterial: true } },
      },
    });

    return Object.fromEntries(
      products
        .filter((p): p is typeof p & { sku: string; fileAssetId: string } =>
          p.sku !== null && p.fileAssetId !== null,
        )
        .map((p) => [
          p.sku,
          {
            fileAssetId: p.fileAssetId,
            productName: p.name,
            requiredMaterial: p.printProfile?.requiredMaterial ?? null,
          },
        ]),
    );
  },

  async forwardOrder(args: {
    organizationId: string;
    platform: string;
    externalOrderId: string;
    sku: string;
    quantity: number;
  }): Promise<{ alreadyProcessed: boolean; jobIds: string[] }> {
    const existing = await marketplaceRepository.findOrder(
      args.organizationId,
      args.platform,
      args.externalOrderId,
    );
    if (existing) {
      return { alreadyProcessed: true, jobIds: existing.jobIds };
    }

    const product = await db.product.findFirst({
      where: { organizationId: args.organizationId, sku: args.sku, active: true },
      select: { name: true, fileAssetId: true },
    });
    if (!product?.fileAssetId) {
      throw new DomainError('VALIDATION_ERROR', `SKU '${args.sku}' not found or has no file asset`, 422);
    }

    const [projectId, ownerId] = await Promise.all([
      findOrCreateMarketplaceProject(args.organizationId),
      findOrgOwner(args.organizationId),
    ]);

    const title = `${product.name} — ${args.platform} #${args.externalOrderId}`;
    const jobIds: string[] = [];
    let creationError: unknown;

    for (let i = 0; i < args.quantity; i++) {
      try {
        const result = await jobService.create({
          organizationId: args.organizationId,
          actorUserId: ownerId,
          input: {
            organizationId: args.organizationId,
            projectId,
            fileAssetId: product.fileAssetId,
            createdById: ownerId,
            title,
            quantity: 1,
            priority: 'NORMAL',
            status: 'DRAFT',
            printerId: null,
            requiresAms: false,
          },
        });
        jobIds.push(result.job.id);
      } catch (err) {
        creationError = err;
        break;
      }
    }

    // Persist whatever was created so a retry sees the idempotency record
    // and doesn't create a duplicate batch of jobs.
    if (jobIds.length > 0) {
      await marketplaceRepository.createOrder({
        organizationId: args.organizationId,
        platform: args.platform,
        externalOrderId: args.externalOrderId,
        sku: args.sku,
        quantity: args.quantity,
        jobIds,
      });
    }

    if (creationError) throw creationError;

    return { alreadyProcessed: false, jobIds };
  },

  async listOrders(args: {
    organizationId: string;
    platform?: string;
    page: number;
    pageSize: number;
    skip: number;
    take: number;
  }) {
    const [items, total] = await Promise.all([
      marketplaceRepository.findMany({
        organizationId: args.organizationId,
        ...(args.platform ? { platform: args.platform } : {}),
        skip: args.skip,
        take: args.take,
      }),
      marketplaceRepository.count({
        organizationId: args.organizationId,
        ...(args.platform ? { platform: args.platform } : {}),
      }),
    ]);

    return {
      items: items.map((o) => ({
        id: o.id,
        platform: o.platform,
        externalOrderId: o.externalOrderId,
        sku: o.sku,
        quantity: o.quantity,
        jobIds: o.jobIds,
        forwardedAt: o.forwardedAt.toISOString(),
      })),
      page: args.page,
      pageSize: args.pageSize,
      total,
    };
  },
};
