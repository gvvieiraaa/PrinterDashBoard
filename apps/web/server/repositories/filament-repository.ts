import type { Prisma } from '@prisma/client';
import { db } from '@/lib/db';

export const filamentRepository = {
  findMany(args: { organizationId: string; skip: number; take: number }) {
    return db.filament.findMany({
      where: { organizationId: args.organizationId },
      skip: args.skip,
      take: args.take,
      orderBy: [{ brand: 'asc' }, { name: 'asc' }],
    });
  },

  count(organizationId: string) {
    return db.filament.count({ where: { organizationId } });
  },

  findById(organizationId: string, filamentId: string) {
    return db.filament.findFirst({ where: { id: filamentId, organizationId } });
  },

  countActiveProducts(filamentId: string) {
    return db.product.count({ where: { filamentId, active: true } });
  },

  create(data: Prisma.FilamentUncheckedCreateInput) {
    return db.filament.create({ data });
  },

  update(filamentId: string, data: Prisma.FilamentUncheckedUpdateInput) {
    return db.filament.update({ where: { id: filamentId }, data });
  },

  delete(filamentId: string) {
    return db.filament.delete({ where: { id: filamentId } });
  },
};
