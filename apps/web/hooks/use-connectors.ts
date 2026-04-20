'use client';

import { fetchConnectors } from '@/lib/api/connectors';
import type { ConnectorDto } from '@/lib/api/types';

import { useApiQuery } from './use-api-query';

export function useConnectors() {
  return useApiQuery<ConnectorDto[]>('connectors:list', fetchConnectors);
}
