import type { Prisma } from '@prisma/client';
import { db } from '@/lib/db';

const productInclude = {
  fileAsset: true,
  printProfile: true,
  filament: true,
} satisfies Prisma.ProductInclude;

export type ProductWithRelations = Prisma.ProductGetPayload<{
  include: typeof productInclude;
}>;

export const productRepository = {
  findMany(args: { organizationId: string; skip: number; take: number }) {
    return db.product.findMany({
      where: { organizationId: args.organizationId, active: true },
      include: productInclude,
      skip: args.skip,
      take: args.take,
      orderBy: { name: 'asc' },
    });
  },

  count(organizationId: string) {
    return db.product.count({ where: { organizationId, active: true } });
  },

  findById(organizationId: string, productId: string) {
    return db.product.findFirst({
      where: { id: productId, organizationId, active: true },
      include: productInclude,
    });
  },

  create(data: Prisma.ProductUncheckedCreateInput) {
    return db.product.create({ data, include: productInclude });
  },

  update(productId: string, data: Prisma.ProductUncheckedUpdateInput) {
    return db.product.update({ where: { id: productId }, data, include: productInclude });
  },

  softDelete(productId: string) {
    return db.product.update({ where: { id: productId }, data: { active: false } });
  },
};
