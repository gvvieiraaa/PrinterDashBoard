export const userRoleValues = ['OWNER', 'ADMIN', 'OPERATOR', 'VIEWER'] as const;

export const UserRole = Object.freeze(
  userRoleValues.reduce(
    (accumulator, value) => ({
      ...accumulator,
      [value]: value,
    }),
    {} as Record<(typeof userRoleValues)[number], (typeof userRoleValues)[number]>,
  ),
);

export type UserRole = (typeof userRoleValues)[number];
