import type { QueuePriority } from '@prisma/client';

import { toProductDto } from '../mappers/product-mapper';
import { productRepository } from '../repositories/product-repository';
import { pricingConfigService } from './pricing-config-service';
import { dispatchService } from './dispatch-service';
import { jobService } from './job-service';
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
    fileAssetId: string;
    printProfileId: string;
    filamentId: string;
    weightGrams: number;
    estimatedPrintHours: number;
    estimatedLaborHours: number;
    suppliesCost: number;
    packagingCost: number;
  }) {
    const rates = await pricingConfigService.getRates(organizationId);
    const product = await productRepository.create({ organizationId, ...input });
    return toProductDto(product, rates);
  },

  async update(organizationId: string, productId: string, input: Partial<{
    name: string;
    description: string | null;
    fileAssetId: string;
    printProfileId: string;
    filamentId: string;
    weightGrams: number;
    estimatedPrintHours: number;
    estimatedLaborHours: number;
    suppliesCost: number;
    packagingCost: number;
  }>) {
    await this.getById(organizationId, productId);
    const rates = await pricingConfigService.getRates(organizationId);
    const product = await productRepository.update(productId, input);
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
        printProfileId: product.printProfileId,
        createdById: args.actorUserId,
        title: product.name,
        quantity: args.quantity,
        priority: args.priority,
        printerId: args.printerId ?? null,
        requiredMaterial: product.printProfile.requiredMaterial ?? undefined,
        requiresAms: product.printProfile.requiresAms,
        requiredNozzleMm: product.printProfile.requiredNozzleMm ?? undefined,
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
