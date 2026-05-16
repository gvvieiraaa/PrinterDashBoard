'use client';

import type { AgentStatus } from '@/lib/api/types';

interface AgentCardProps {
  agent: AgentStatus;
  onRun: () => void;
  onLogs: () => void;
}

const STATUS_BADGE: Record<AgentStatus['status'], React.JSX.Element> = {
  ok:      <span className="rounded bg-green-950 px-2 py-0.5 text-xs text-green-400">● OK</span>,
  running: <span className="rounded bg-amber-950 px-2 py-0.5 text-xs text-amber-400">⟳ Running</span>,
  failed:  <span className="rounded bg-red-950 px-2 py-0.5 text-xs text-red-400">✖ Failed</span>,
  idle:    <span className="rounded bg-slate-900 px-2 py-0.5 text-xs text-slate-500">○ Idle</span>,
};

const BORDER: Record<AgentStatus['status'], string> = {
  ok:      'border-white/10',
  running: 'border-amber-800/60',
  failed:  'border-red-900/60',
  idle:    'border-white/10',
};

export function AgentCard({ agent, onRun, onLogs }: AgentCardProps): React.JSX.Element {
  const lastRunText = agent.last_run
    ? `${timeAgo(agent.last_run.started_at)}${agent.last_run.error ? ` · ${agent.last_run.error.split('\n')[0]}` : ''}`
    : 'Never run';

  const runLabel =
    agent.status === 'running'
      ? '⟳ Running'
      : agent.agent === 'onboarding'
      ? '▶ Open Form'
      : '▶ Run Now';

  return (
    <div className={`rounded-3xl border ${BORDER[agent.status]} bg-[#0b1220]/85 p-5`}>
      <div className="mb-2 flex items-start justify-between gap-2">
        <span className="text-sm font-semibold text-white">{agentLabel(agent.agent)}</span>
        {STATUS_BADGE[agent.status]}
      </div>
      <p className="mb-3 text-xs text-slate-500">{agent.description}</p>
      <p className="mb-4 truncate text-xs text-slate-600" title={lastRunText}>{lastRunText}</p>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={onRun}
          disabled={agent.status === 'running'}
          className="flex-1 rounded-xl bg-[#1a2d4a] py-2 text-xs font-medium text-slate-200 transition hover:bg-[#213a5e] disabled:cursor-not-allowed disabled:opacity-40"
        >
          {runLabel}
        </button>
        <button
          type="button"
          onClick={onLogs}
          className={`rounded-xl border px-3 py-2 text-xs transition ${
            agent.status === 'failed'
              ? 'border-red-900/60 text-red-400 hover:bg-red-950/30'
              : 'border-white/10 text-slate-500 hover:bg-white/5'
          }`}
        >
          Logs
        </button>
      </div>
    </div>
  );
}

function agentLabel(key: string): string {
  return key.charAt(0).toUpperCase() + key.slice(1) + ' Agent';
}

function timeAgo(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}
