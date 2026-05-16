'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { fetchAgents } from '@/lib/api/agents';
import type { AgentStatus } from '@/lib/api/types';

const POLL_INTERVAL_MS = 5_000;

export function useAgents(initialAgents: AgentStatus[] = []) {
  const [agents, setAgents] = useState<AgentStatus[]>(initialAgents);
  const [offline, setOffline] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const refresh = useCallback(async () => {
    try {
      const data = await fetchAgents();
      setAgents(data);
      setOffline(false);

      const anyRunning = data.some((a) => a.status === 'running');
      if (anyRunning && !intervalRef.current) {
        intervalRef.current = setInterval(() => void refresh(), POLL_INTERVAL_MS);
      } else if (!anyRunning && intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    } catch {
      setOffline(true);
    }
  }, []);

  useEffect(() => {
    void refresh();
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [refresh]);

  return { agents, offline, refresh };
}
