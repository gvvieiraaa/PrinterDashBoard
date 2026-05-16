import type { QueuePriority } from '@prisma/client';

import { toProductDto } from '../mappers/product-mapper';
import { productRepository } from '../repositories/product-repository';
import { pricingConfigService } from './pricing-config-service';
import { dispatchService } from './dispatch-service';
import { jobService } from './job-service';
import { fileService } from './file-service';
import { NotFoundError } from '@/lib/errors';

export const productService = {
  async list(args: { organizationId: string; page: number; pageSize: number; skip: number; take: number }) {
    const rates = await pricingConfigService.getRates(args.organizationId);
    const [items, total] = await Promise.all([
      productRepository.findMany({ organizationId: args.organizationId, skip: args.skip, take: args.take }),
      productRepository.count(args.organizationId),
    ]);

    return {
      items: items.map((p) => toProductDto(p, rates)),
      page: args.page,
      pageSize: args.pageSize,
      total,
    };
  },

  async getById(organizationId: string, productId: string) {
    const [product, rates] = await Promise.all([
      productRepository.findById(organizationId, productId),
      pricingConfigService.getRates(organizationId),
    ]);

    if (!product) throw new NotFoundError('Product not found');
    return toProductDto(product, rates);
  },

  async create(organizationId: string, input: {
    name: string;
    description?: string | null;
    fileName: string;
    filamentId: string;
    weightGrams: number;
    estimatedPrintHours: number;
    estimatedLaborHours: number;
    suppliesCost: number;
    packagingCost: number;
    sku?: string | null;
  }) {
    const fileAssetId = await fileService.upsertFromDisk(organizationId, input.fileName);
    const rates = await pricingConfigService.getRates(organizationId);
    const product = await productRepository.create({
      organizationId,
      name: input.name,
      ...(input.description !== undefined ? { description: input.description } : {}),
      fileAssetId,
      filamentId: input.filamentId,
      weightGrams: input.weightGrams,
      estimatedPrintHours: input.estimatedPrintHours,
      estimatedLaborHours: input.estimatedLaborHours,
      suppliesCost: input.suppliesCost,
      packagingCost: input.packagingCost,
      ...(input.sku !== undefined ? { sku: input.sku } : {}),
    });
    return toProductDto(product, rates);
  },

  async update(organizationId: string, productId: string, input: Partial<{
    name: string;
    description: string | null;
    fileName: string;
    filamentId: string;
    weightGrams: number;
    estimatedPrintHours: number;
    estimatedLaborHours: number;
    suppliesCost: number;
    packagingCost: number;
    sku: string | null;
  }>) {
    await this.getById(organizationId, productId);
    const rates = await pricingConfigService.getRates(organizationId);

    const fileAssetId = input.fileName
      ? await fileService.upsertFromDisk(organizationId, input.fileName)
      : undefined;

    const product = await productRepository.update(productId, {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(fileAssetId !== undefined ? { fileAssetId } : {}),
      ...(input.filamentId !== undefined ? { filamentId: input.filamentId } : {}),
      ...(input.weightGrams !== undefined ? { weightGrams: input.weightGrams } : {}),
      ...(input.estimatedPrintHours !== undefined ? { estimatedPrintHours: input.estimatedPrintHours } : {}),
      ...(input.estimatedLaborHours !== undefined ? { estimatedLaborHours: input.estimatedLaborHours } : {}),
      ...(input.suppliesCost !== undefined ? { suppliesCost: input.suppliesCost } : {}),
      ...(input.packagingCost !== undefined ? { packagingCost: input.packagingCost } : {}),
      ...(input.sku !== undefined ? { sku: input.sku } : {}),
    });
    return toProductDto(product, rates);
  },

  async softDelete(organizationId: string, productId: string) {
    await this.getById(organizationId, productId);
    await productRepository.softDelete(productId);
  },

  async quickQueue(args: {
    organizationId: string;
    actorUserId: string;
    productId: string;
    quantity: number;
    priority: QueuePriority;
    printerId?: string | null;
  }) {
    const product = await productRepository.findById(args.organizationId, args.productId);
    if (!product) throw new NotFoundError('Product not found');

    const { job } = await jobService.create({
      organizationId: args.organizationId,
      actorUserId: args.actorUserId,
      input: {
        organizationId: args.organizationId,
        status: 'DRAFT' as const,
        projectId: product.fileAsset.projectId,
        fileAssetId: product.fileAssetId,
        ...(product.printProfileId ? { printProfileId: product.printProfileId } : {}),
        createdById: args.actorUserId,
        title: product.name,
        quantity: args.quantity,
        priority: args.priority,
        printerId: args.printerId ?? null,
        ...(product.printProfile?.requiredMaterial ? { requiredMaterial: product.printProfile.requiredMaterial } : {}),
        requiresAms: product.printProfile?.requiresAms ?? false,
        ...(product.printProfile?.requiredNozzleMm ? { requiredNozzleMm: product.printProfile.requiredNozzleMm } : {}),
      },
    });

    await dispatchService.dispatchJob({
      organizationId: args.organizationId,
      jobId: job.id,
      actorUserId: args.actorUserId,
    });

    return job;
  },
};
