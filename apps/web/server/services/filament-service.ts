import type { CreateFilamentInput, UpdateFilamentInput } from '@print-farm/shared';

import { ConflictError, NotFoundError } from '@/lib/errors';
import { toFilamentDto } from '../mappers/filament-mapper';
import { filamentRepository } from '../repositories/filament-repository';

export const filamentService = {
  async list(args: {
    organizationId: string;
    page: number;
    pageSize: number;
    skip: number;
    take: number;
  }) {
    const [items, total] = await Promise.all([
      filamentRepository.findMany({
        organizationId: args.organizationId,
        skip: args.skip,
        take: args.take,
      }),
      filamentRepository.count(args.organizationId),
    ]);
    return { items: items.map(toFilamentDto), page: args.page, pageSize: args.pageSize, total };
  },

  async getById(organizationId: string, filamentId: string) {
    const filament = await filamentRepository.findById(organizationId, filamentId);
    if (!filament) throw new NotFoundError('Filament not found');
    return toFilamentDto(filament);
  },

  async create(organizationId: string, input: CreateFilamentInput) {
    const filament = await filamentRepository.create({ ...input, organizationId });
    return toFilamentDto(filament);
  },

  async update(organizationId: string, filamentId: string, input: UpdateFilamentInput) {
    await this.getById(organizationId, filamentId);
    const updateData = {
      ...(input.brand !== undefined ? { brand: input.brand } : {}),
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.material !== undefined ? { material: input.material } : {}),
      ...(input.colorHex !== undefined ? { colorHex: input.colorHex } : {}),
      ...(input.spoolWeightGrams !== undefined ? { spoolWeightGrams: input.spoolWeightGrams } : {}),
      ...(input.remainingWeightGrams !== undefined
        ? { remainingWeightGrams: input.remainingWeightGrams }
        : {}),
      ...(input.pricePerGram !== undefined ? { pricePerGram: input.pricePerGram } : {}),
    };
    const filament = await filamentRepository.update(filamentId, updateData);
    return toFilamentDto(filament);
  },

  async delete(organizationId: string, filamentId: string) {
    await this.getById(organizationId, filamentId);
    const activeCount = await filamentRepository.countActiveProducts(filamentId);
    if (activeCount > 0) {
      throw new ConflictError(
        `Filament is linked to ${activeCount} active product(s) and cannot be deleted`,
      );
    }
    await filamentRepository.delete(filamentId);
  },
};
