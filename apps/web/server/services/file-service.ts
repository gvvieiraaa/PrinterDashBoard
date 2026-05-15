import type { FileCompleteInput } from '@print-farm/shared';
import { createHash, randomUUID } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';

import { fileRepository } from '../repositories/file-repository';
import { db } from '@/lib/db';
import { BadRequestError, NotFoundError } from '@/lib/errors';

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
      downloadMode: 'disk',
    };
  },

  async scanFiles(): Promise<Array<{ name: string; sizeBytes: number }>> {
    const dir = process.env.PRINT_FILES_DIR;
    if (!dir) {
      console.warn('PRINT_FILES_DIR is not set — file scan returning empty list');
      return [];
    }

    let entries: string[];
    try {
      entries = await readdir(dir);
    } catch {
      console.warn(`PRINT_FILES_DIR "${dir}" is not accessible — file scan returning empty list`);
      return [];
    }

    const results: Array<{ name: string; sizeBytes: number }> = [];
    for (const entry of entries) {
      if (!entry.toLowerCase().endsWith('.3mf')) continue;
      try {
        const bytes = await readFile(path.join(dir, entry));
        results.push({ name: entry, sizeBytes: bytes.length });
      } catch {
        // skip unreadable entries
      }
    }

    return results.sort((a, b) => a.name.localeCompare(b.name));
  },

  async upsertFromDisk(organizationId: string, fileName: string): Promise<string> {
    const dir = process.env.PRINT_FILES_DIR;
    if (!dir) throw new BadRequestError('PRINT_FILES_DIR is not configured on the server');

    let fileBytes: Buffer;
    try {
      fileBytes = await readFile(path.join(dir, fileName));
    } catch {
      throw new BadRequestError(`File not found in PRINT_FILES_DIR: ${fileName}`);
    }

    const checksum = createHash('sha256').update(fileBytes).digest('hex');
    const sizeBytes = fileBytes.length;

    const project = await db.project.upsert({
      where: { organizationId_slug: { organizationId, slug: 'default' } },
      create: { organizationId, name: 'Default', slug: 'default' },
      update: {},
    });

    const fileAsset = await db.fileAsset.upsert({
      where: { projectId_storageKey: { projectId: project.id, storageKey: fileName } },
      create: {
        organizationId,
        projectId: project.id,
        name: fileName,
        storageKey: fileName,
        checksum,
        mimeType: 'application/vnd.ms-package.3dmanufacturing-3dmodel+xml',
        sizeBytes,
        sourceType: 'local-disk',
      },
      update: { checksum, sizeBytes },
    });

    return fileAsset.id;
  },
};
