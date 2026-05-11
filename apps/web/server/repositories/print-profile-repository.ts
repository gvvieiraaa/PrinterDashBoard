import { db } from '@/lib/db';

export const printProfileRepository = {
  findMany(args: { organizationId: string; skip: number; take: number }) {
    return db.printProfile.findMany({
      where: { organizationId: args.organizationId },
      select: {
        id: true,
        name: true,
        layerHeightMm: true,
        requiredMaterial: true,
        requiresAms: true,
        requiredNozzleMm: true,
      },
      skip: args.skip,
      take: args.take,
      orderBy: { name: 'asc' },
    });
  },

  count(organizationId: string) {
    return db.printProfile.count({ where: { organizationId } });
  },
};
