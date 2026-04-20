import type { Job, Printer } from '@prisma/client';

export interface EligibilityResult {
  eligible: boolean;
  reasons: string[];
}

export function evaluatePrinterEligibility(printer: Printer, job: Job): EligibilityResult {
  const reasons: string[] = [];

  if (!['IDLE', 'PREPARING', 'PAUSED'].includes(printer.status)) {
    reasons.push('Printer status is not dispatch-compatible');
  }

  if (printer.maintenanceBlocked) {
    reasons.push('Printer is blocked for maintenance');
  }

  if (
    (job.minBuildVolumeXMm && printer.buildVolumeXMm < job.minBuildVolumeXMm) ||
    (job.minBuildVolumeYMm && printer.buildVolumeYMm < job.minBuildVolumeYMm) ||
    (job.minBuildVolumeZMm && printer.buildVolumeZMm < job.minBuildVolumeZMm)
  ) {
    reasons.push('Printer build volume is incompatible');
  }

  if (job.requiredNozzleMm && printer.nozzleDiameterMm !== job.requiredNozzleMm) {
    reasons.push('Printer nozzle is incompatible');
  }

  if (job.requiresAms && !printer.hasAms) {
    reasons.push('Job requires AMS support');
  }

  if (job.requiredMaterial && !printer.supportedMaterials.includes(job.requiredMaterial)) {
    reasons.push('Printer does not support the required material');
  }

  return {
    eligible: reasons.length === 0,
    reasons,
  };
}
