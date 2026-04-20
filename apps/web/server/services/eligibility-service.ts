import { evaluatePrinterEligibility } from '../policies/printer-eligibility-policy';
import { printerRepository } from '../repositories/printer-repository';

import { NotFoundError } from '@/lib/errors';

export const eligibilityService = {
  async evaluateJobAgainstPrinter(args: {
    organizationId: string;
    printerId: string;
    job: {
      id: string;
      status: string;
      maintenanceBlocked?: boolean;
      printerId: string | null;
      requiredMaterial: string | null;
      requiresAms: boolean;
      requiredNozzleMm: number | null;
      minBuildVolumeXMm: number | null;
      minBuildVolumeYMm: number | null;
      minBuildVolumeZMm: number | null;
    };
  }) {
    const printer = await printerRepository.findById(args.organizationId, args.printerId);

    if (!printer) {
      throw new NotFoundError('Printer not found');
    }

    return evaluatePrinterEligibility(printer, args.job as never);
  },
};
