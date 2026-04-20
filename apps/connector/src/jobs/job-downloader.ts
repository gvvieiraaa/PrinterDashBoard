import path from 'node:path';
import { mkdir } from 'node:fs/promises';
import type { Logger } from 'pino';

import type { PlatformApiClient } from '../client/platform-api-client';

import type { BambuAdapterFile } from '@print-farm/shared';

export class JobDownloader {
  constructor(
    private readonly client: PlatformApiClient,
    private readonly downloadDir: string,
    private readonly logger: Logger,
  ) {}

  async download(fileAssetId: string): Promise<BambuAdapterFile> {
    await mkdir(this.downloadDir, {
      recursive: true,
    });

    const file = await this.client.getFileAsset(fileAssetId);
    const safeName = file.name.replace(/[<>:"/\\|?*\x00-\x1F]/g, '_');
    const localPath = path.join(this.downloadDir, `${file.id}-${safeName}`);

    if (file.downloadUrl) {
      await this.client.downloadFile(file.downloadUrl, localPath);
      this.logger.info(
        {
          fileAssetId: file.id,
          localPath,
          downloadMode: file.downloadMode ?? 'platform-download',
        },
        'Downloaded print file from platform API',
      );
    } else {
      throw new Error(`File ${file.id} does not expose a download URL`);
    }

    return {
      fileAssetId: file.id,
      name: file.name,
      mimeType: file.mimeType,
      checksum: file.checksum,
      sizeBytes: file.sizeBytes,
      localPath,
      storageKey: file.storageKey,
    };
  }
}
