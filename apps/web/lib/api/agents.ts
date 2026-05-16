import type { AgentStatus, AgentRunSummary, AgentRun } from './types';
import { apiClient } from './client';

export function fetchAgents() {
  return apiClient.get<AgentStatus[]>('/api/agents');
}

export function runAgent(name: string, inputs: Record<string, string> = {}) {
  return apiClient.post<{ run_id: string; agent: string; status: string }>(
    `/api/agents/${name}/run`,
    { inputs },
  );
}

export function fetchAgentRuns(name: string) {
  return apiClient.get<AgentRunSummary[]>(`/api/agents/${name}/runs`);
}

export function fetchAgentRun(name: string, runId: string) {
  return apiClient.get<AgentRun>(`/api/agents/${name}/runs/${runId}`);
}
