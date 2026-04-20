import { NotFoundError } from '@/lib/errors';

import { adminRepository } from '../repositories/admin-repository';

const dispatchRules = [
  'Eligible printer status only: IDLE, PREPARING or PAUSED',
  'Maintenance-blocked printers cannot receive dispatch',
  'Build volume, nozzle diameter, AMS and material must match job requirements',
  'Global queue and printer queue coexist; reorder and auto-assign are persisted',
  'Connector lock is required before operational execution',
] as const;

export const adminService = {
  async getOverview(organizationId: string) {
    const organization = await adminRepository.getOverview(organizationId);

    if (!organization) {
      throw new NotFoundError('Organization not found');
    }

    return {
      organization: {
        id: organization.id,
        name: organization.name,
        slug: organization.slug,
      },
      users: organization.users,
      connectors: organization.connectors,
      alerts: organization.alerts,
      auditLogs: organization.auditLogs,
      dispatchRules,
    };
  },
};
