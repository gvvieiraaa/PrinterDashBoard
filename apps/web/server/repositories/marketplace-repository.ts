import { db } from '@/lib/db';

export const marketplaceRepository = {
  async findOrder(organizationId: string, platform: string, externalOrderId: string) {
    return db.marketplaceOrder.findUnique({
      where: {
        organizationId_platform_externalOrderId: {
          organizationId,
          platform,
          externalOrderId,
        },
      },
    });
  },

  async createOrder(data: {
    organizationId: string;
    platform: string;
    externalOrderId: string;
    sku: string;
    quantity: number;
    jobIds: string[];
  }) {
    return db.marketplaceOrder.create({ data });
  },

  async findMany(args: {
    organizationId: string;
    platform?: string;
    skip: number;
    take: number;
  }) {
    const where = {
      organizationId: args.organizationId,
      ...(args.platform ? { platform: args.platform } : {}),
    };
    return db.marketplaceOrder.findMany({
      where,
      orderBy: { forwardedAt: 'desc' },
      skip: args.skip,
      take: args.take,
    });
  },

  async count(args: { organizationId: string; platform?: string }) {
    return db.marketplaceOrder.count({
      where: {
        organizationId: args.organizationId,
        ...(args.platform ? { platform: args.platform } : {}),
      },
    });
  },
};
