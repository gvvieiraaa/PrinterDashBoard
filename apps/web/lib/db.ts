import { PrismaClient } from '@prisma/client';

declare global {
  // eslint-disable-next-line no-var
  var __webPrisma: PrismaClient | undefined;
}

export const db =
  globalThis.__webPrisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalThis.__webPrisma = db;
}
