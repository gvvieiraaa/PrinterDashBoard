import type { FileCompleteInput } from '@print-farm/shared';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';

import { fileRepository } from '../repositories/file-repository';

import { NotFoundError } from '@/lib/errors';

export const createUploadUrlSchema = z.object({
  organizationId: z.string().cuid(),
  projectId: z.string().cuid(),
  uploadedById: z.string().cuid().nullable().optional(),
  name: z.string().min(2).max(160),
  mimeType: z.string().min(3).max(120),
  sizeBytes: z.number().int().positive(),
});

export type CreateUploadUrlInput = z.infer<typeof createUploadUrlSchema>;

export const fileService = {
  async createUploadUrl(input: CreateUploadUrlInput) {
    const storageKey = `uploads/${input.projectId}/${randomUUID()}-${input.name}`;

    const file = await fileRepository.create({
      organizationId: input.organizationId,
      projectId: input.projectId,
      uploadedById: input.uploadedById ?? null,
      name: input.name,
      storageKey,
      checksum: 'pending',
      mimeType: input.mimeType,
      sizeBytes: input.sizeBytes,
      sourceType: 'external-upload',
    });

    return {
      fileAssetId: file.id,
      storageKey,
      uploadUrl: `https://storage-placeholder.local/upload/${file.id}`,
    };
  },

  async completeUpload(organizationId: string, input: FileCompleteInput) {
    const file = await fileRepository.findById(organizationId, input.fileAssetId);

    if (!file) {
      throw new NotFoundError('File not found');
    }

    return fileRepository.update(file.id, {
      checksum: input.checksum,
      sizeBytes: input.sizeBytes,
    });
  },

  async getById(organizationId: string, fileAssetId: string) {
    const file = await fileRepository.findById(organizationId, fileAssetId);

    if (!file) {
      throw new NotFoundError('File not found');
    }

    return {
      ...file,
      downloadUrl: `/api/files/${file.id}/download`,
      downloadMode: 'development-generated',
    };
  },
};
