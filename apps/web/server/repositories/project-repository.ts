import { db } from '@/lib/db';

export const projectRepository = {
  findMany(args: { organizationId: string; skip: number; take: number; search?: string }) {
    return db.project.findMany({
      where: {
        organizationId: args.organizationId,
        ...(args.search
          ? { name: { contains: args.search, mode: 'insensitive' } }
          : {}),
      },
      select: { id: true, name: true, slug: true },
      skip: args.skip,
      take: args.take,
      orderBy: { name: 'asc' },
    });
  },

  count(args: { organizationId: string; search?: string }) {
    return db.project.count({
      where: {
        organizationId: args.organizationId,
        ...(args.search
          ? { name: { contains: args.search, mode: 'insensitive' } }
          : {}),
      },
    });
  },

  findFiles(projectId: string) {
    return db.fileAsset.findMany({
      where: { projectId },
      select: { id: true, name: true, mimeType: true, sizeBytes: true },
      orderBy: { name: 'asc' },
    });
  },
};
