import type { CreatePrinterInput, UpdatePrinterInput } from '@print-farm/shared';
import type { PrinterStatus } from '@prisma/client';

import { toPrinterDetailsDto, toPrinterDto } from '../mappers/printer-mapper';
import { printerRepository } from '../repositories/printer-repository';

import { NotFoundError } from '@/lib/errors';

import { auditLogService } from './audit-log-service';

export const printerService = {
  async list(args: {
    organizationId: string;
    page: number;
    pageSize: number;
    skip: number;
    take: number;
    status?: PrinterStatus | undefined;
    search?: string | undefined;
  }) {
    const filters = {
      organizationId: args.organizationId,
      skip: args.skip,
      take: args.take,
      ...(args.status !== undefined ? { status: args.status } : {}),
      ...(args.search !== undefined ? { search: args.search } : {}),
    };

    const [items, total] = await Promise.all([
      printerRepository.findMany(filters),
      printerRepository.count({
        organizationId: args.organizationId,
        ...(args.status !== undefined ? { status: args.status } : {}),
        ...(args.search !== undefined ? { search: args.search } : {}),
      }),
    ]);

    return {
      items: items.map(toPrinterDto),
      page: args.page,
      pageSize: args.pageSize,
      total,
    };
  },

  async create(args: {
    organizationId: string;
    actorUserId?: string | null;
    input: CreatePrinterInput;
  }) {
    const printer = await printerRepository.create({
      organizationId: args.organizationId,
      name: args.input.name,
      vendor: args.input.vendor,
      model: args.input.model,
      status: args.input.status,
      buildVolumeXMm: args.input.buildVolumeXMm,
      buildVolumeYMm: args.input.buildVolumeYMm,
      buildVolumeZMm: args.input.buildVolumeZMm,
      nozzleDiameterMm: args.input.nozzleDiameterMm,
      supportedMaterials: args.input.supportedMaterials,
      hasAms: args.input.hasAms,
      maintenanceBlocked: args.input.maintenanceBlocked,
      maintenanceReason: args.input.maintenanceReason,
      ...(args.input.locationId !== undefined ? { locationId: args.input.locationId } : {}),
      ...(args.input.serialNumber !== undefined ? { serialNumber: args.input.serialNumber } : {}),
      ...(args.input.purchasePriceBrl !== undefined
        ? { purchasePriceBrl: args.input.purchasePriceBrl }
        : {}),
      ...(args.input.expectedLifespanHours !== undefined
        ? { expectedLifespanHours: args.input.expectedLifespanHours }
        : {}),
      ...(args.input.depreciationRatePerHour !== undefined
        ? { depreciationRatePerHour: args.input.depreciationRatePerHour }
        : {}),
      ...(args.input.ipAddress !== undefined ? { ipAddress: args.input.ipAddress } : {}),
    });

    // Verify Snapmaker connectivity immediately after registration
    if (args.input.vendor === 'Snapmaker' && args.input.ipAddress) {
      try {
        await fetch(`http://${args.input.ipAddress}/api/v1/status`, {
          signal: AbortSignal.timeout(3000),
        });
      } catch {
        // Unreachable — status stays OFFLINE. The UI warns the user.
      }
    }

    await auditLogService.create({
      organizationId: args.organizationId,
      userId: args.actorUserId,
      action: 'printer.created',
      resourceType: 'printer',
      resourceId: printer.id,
      metadata: {
        status: printer.status,
      },
    });

    return printer;
  },

  async getById(organizationId: string, printerId: string) {
    const printer = await printerRepository.findById(organizationId, printerId);

    if (!printer) {
      throw new NotFoundError('Printer not found');
    }

    return toPrinterDetailsDto(printer);
  },

  async update(args: {
    organizationId: string;
    printerId: string;
    actorUserId?: string | null;
    input: UpdatePrinterInput;
  }) {
    await this.getById(args.organizationId, args.printerId);
    const updateData = {
      ...(args.input.locationId !== undefined ? { locationId: args.input.locationId } : {}),
      ...(args.input.name !== undefined ? { name: args.input.name } : {}),
      ...(args.input.vendor !== undefined ? { vendor: args.input.vendor } : {}),
      ...(args.input.model !== undefined ? { model: args.input.model } : {}),
      ...(args.input.serialNumber !== undefined ? { serialNumber: args.input.serialNumber } : {}),
      ...(args.input.status !== undefined ? { status: args.input.status } : {}),
      ...(args.input.buildVolumeXMm !== undefined
        ? { buildVolumeXMm: args.input.buildVolumeXMm }
        : {}),
      ...(args.input.buildVolumeYMm !== undefined
        ? { buildVolumeYMm: args.input.buildVolumeYMm }
        : {}),
      ...(args.input.buildVolumeZMm !== undefined
        ? { buildVolumeZMm: args.input.buildVolumeZMm }
        : {}),
      ...(args.input.nozzleDiameterMm !== undefined
        ? { nozzleDiameterMm: args.input.nozzleDiameterMm }
        : {}),
      ...(args.input.supportedMaterials !== undefined
        ? { supportedMaterials: args.input.supportedMaterials }
        : {}),
      ...(args.input.hasAms !== undefined ? { hasAms: args.input.hasAms } : {}),
      ...(args.input.maintenanceBlocked !== undefined
        ? { maintenanceBlocked: args.input.maintenanceBlocked }
        : {}),
      ...(args.input.maintenanceReason !== undefined
        ? { maintenanceReason: args.input.maintenanceReason }
        : {}),
      ...(args.input.purchasePriceBrl !== undefined
        ? { purchasePriceBrl: args.input.purchasePriceBrl }
        : {}),
      ...(args.input.expectedLifespanHours !== undefined
        ? { expectedLifespanHours: args.input.expectedLifespanHours }
        : {}),
      ...(args.input.depreciationRatePerHour !== undefined
        ? { depreciationRatePerHour: args.input.depreciationRatePerHour }
        : {}),
      ...(args.input.ipAddress !== undefined ? { ipAddress: args.input.ipAddress } : {}),
    };
    const printer = await printerRepository.update(args.printerId, updateData);

    await auditLogService.create({
      organizationId: args.organizationId,
      userId: args.actorUserId,
      action: 'printer.updated',
      resourceType: 'printer',
      resourceId: printer.id,
      metadata: updateData,
    });

    return printer;
  },

  async listEvents(printerId: string, skip: number, take: number) {
    return printerRepository.findEvents(printerId, skip, take);
  },

  async listSnapshots(printerId: string, skip: number, take: number) {
    return printerRepository.findSnapshots(printerId, skip, take);
  },
};
