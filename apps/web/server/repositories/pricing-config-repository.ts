import type { Prisma } from '@prisma/client';
import { db } from '@/lib/db';

export const pricingConfigRepository = {
  findByOrg(organizationId: string) {
    return db.orgPricingConfig.findUnique({ where: { organizationId } });
  },

  upsert(organizationId: string, data: Omit<Prisma.OrgPricingConfigUncheckedCreateInput, 'organizationId'>) {
    return db.orgPricingConfig.upsert({
      where: { organizationId },
      create: { organizationId, ...data },
      update: data,
    });
  },
};
