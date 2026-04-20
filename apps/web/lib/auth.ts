import { cache } from 'react';

import { db } from './db';

export const getCurrentUser = cache(async () => {
  const user = await db.user.findFirst({
    orderBy: [{ role: 'asc' }, { createdAt: 'asc' }],
    include: {
      organization: true,
    },
  });

  if (!user) {
    return null;
  }

  return user;
});
