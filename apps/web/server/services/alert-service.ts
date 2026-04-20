import { alertRepository } from '../repositories/alert-repository';

import { NotFoundError } from '@/lib/errors';

import { auditLogService } from './audit-log-service';

export const alertService = {
  async list(args: {
    organizationId: string;
    page: number;
    pageSize: number;
    skip: number;
    take: number;
  }) {
    const [items, total] = await Promise.all([
      alertRepository.findMany(args),
      alertRepository.count(args.organizationId),
    ]);

    return {
      items,
      page: args.page,
      pageSize: args.pageSize,
      total,
    };
  },

  async resolve(args: {
    organizationId: string;
    alertId: string;
    actorUserId?: string | null;
  }) {
    const alert = await alertRepository.findById(args.organizationId, args.alertId);

    if (!alert) {
      throw new NotFoundError('Alert not found');
    }

    const resolved = await alertRepository.resolve(alert.id);

    await auditLogService.create({
      organizationId: args.organizationId,
      userId: args.actorUserId,
      action: 'alert.resolved',
      resourceType: 'alert',
      resourceId: alert.id,
    });

    return resolved;
  },
};
