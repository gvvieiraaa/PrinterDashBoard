'use client';

import type { Dispatch, SetStateAction } from 'react';
import { useEffect, useRef, useState } from 'react';

export interface UseApiQueryState<T> {
  data: T | null;
  error: Error | null;
  isLoading: boolean;
  refetch: () => Promise<void>;
  setData: Dispatch<SetStateAction<T | null>>;
}

export function useApiQuery<T>(
  key: string,
  fetcher: () => Promise<T>,
): UseApiQueryState<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const fetcherRef = useRef(fetcher);

  fetcherRef.current = fetcher;

  const run = async () => {
    setIsLoading(true);
    setError(null);

    try {
      const result = await fetcherRef.current();
      setData(result);
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError : new Error('Unknown request error'));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void run();
  }, [key]);

  return {
    data,
    error,
    isLoading,
    refetch: run,
    setData,
  };
}
