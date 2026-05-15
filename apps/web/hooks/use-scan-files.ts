'use client';
import { fetchScannedFiles } from '@/lib/api/products';
import { useApiQuery } from './use-api-query';

export function useScannedFiles() {
  return useApiQuery<Array<{ name: string; sizeBytes: number }>>(
    'scanned-files',
    () => fetchScannedFiles(),
  );
}
