import type { Prisma } from '@prisma/client';

import { db } from '@/lib/db';

export const fileRepository = {
  create(data: Prisma.FileAssetUncheckedCreateInput) {
    return db.fileAsset.create({
      data,
    });
  },

  update(fileAssetId: string, data: Prisma.FileAssetUncheckedUpdateInput) {
    return db.fileAsset.update({
      where: {
        id: fileAssetId,
      },
      data,
    });
  },

  findById(organizationId: string, fileAssetId: string) {
    return db.fileAsset.findFirst({
      where: {
        id: fileAssetId,
        organizationId,
      },
      include: {
        project: true,
        uploadedBy: true,
      },
    });
  },
};
