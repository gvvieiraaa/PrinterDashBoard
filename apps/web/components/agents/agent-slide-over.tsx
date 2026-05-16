'use client';

import { useEffect, useState } from 'react';

import { fetchAgentRun, fetchAgentRuns, runAgent } from '@/lib/api/agents';
import type { AgentRun, AgentRunSummary, AgentStatus } from '@/lib/api/types';
import { OnboardingForm } from './onboarding-form';

interface SlideOverProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}

function SlideOverPanel({ open, onClose, title, children }: SlideOverProps): React.JSX.Element {
  if (!open) return <></>;
  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative flex h-full w-full max-w-md flex-col bg-[#08111f] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <h2 className="text-sm font-semibold text-white">{title}</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-white">✕</button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
      </div>
    </div>
  );
}

interface AgentSlideOverProps {
  agent: AgentStatus | null;
  open: boolean;
  onClose: () => void;
  onRunStarted: () => void;
}

export function AgentSlideOver({ agent, open, onClose, onRunStarted }: AgentSlideOverProps): React.JSX.Element {
  const [runs, setRuns] = useState<AgentRunSummary[]>([]);
  const [selectedRun, setSelectedRun] = useState<AgentRun | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [view, setView] = useState<'history' | 'form'>('history');

  useEffect(() => {
    if (!agent || !open) return;
    setSelectedRun(null);
    setView(agent.agent === 'onboarding' ? 'form' : 'history');
    void fetchAgentRuns(agent.agent).then(setRuns).catch(() => setRuns([]));
  }, [agent, open]);

  async function handleRun() {
    if (!agent || isRunning) return;
    setIsRunning(true);
    try {
      await runAgent(agent.agent);
      onRunStarted();
      void fetchAgentRuns(agent.agent).then(setRuns).catch(() => {});
      setView('history');
    } finally {
      setIsRunning(false);
    }
  }

  async function handleSelectRun(run: AgentRunSummary) {
    if (selectedRun?.run_id === run.run_id) {
      setSelectedRun(null);
      return;
    }
    try {
      const full = await fetchAgentRun(run.agent, run.run_id);
      setSelectedRun(full);
    } catch {
      setSelectedRun(null);
    }
  }

  if (!agent) return <></>;

  return (
    <SlideOverPanel open={open} onClose={onClose} title={`${agentLabel(agent.agent)}`}>
      <p className="mb-4 text-xs text-slate-500">{agent.description}</p>

      {view === 'form' ? (
        <>
          <OnboardingForm onSuccess={() => { onRunStarted(); setView('history'); void fetchAgentRuns(agent.agent).then(setRuns); }} />
          <button onClick={() => setView('history')} className="mt-3 text-xs text-slate-500 hover:text-slate-300">
            ← View run history
          </button>
        </>
      ) : (
        <>
          {agent.agent !== 'onboarding' && (
            <button
              type="button"
              onClick={handleRun}
              disabled={agent.status === 'running' || isRunning}
              className="mb-5 w-full rounded-xl bg-[#1a2d4a] py-2.5 text-sm font-medium text-slate-200 hover:bg-[#213a5e] disabled:opacity-40"
            >
              {agent.status === 'running' || isRunning ? '⟳ Running…' : agent.agent === 'research' ? '▶ Run (auto-approve)' : '▶ Run Now'}
            </button>
          )}
          {agent.agent === 'onboarding' && (
            <button onClick={() => setView('form')} className="mb-5 w-full rounded-xl bg-[#1a2d4a] py-2.5 text-sm font-medium text-slate-200">
              ▶ Open Form
            </button>
          )}

          <p className="mb-3 text-xs uppercase tracking-widest text-slate-600">Run History</p>

          {runs.length === 0 && <p className="text-xs text-slate-600">No runs yet.</p>}

          <div className="space-y-2">
            {runs.map((run) => (
              <div key={run.run_id}>
                <button
                  type="button"
                  onClick={() => void handleSelectRun(run)}
                  className={`w-full rounded-xl border p-3 text-left transition ${
                    run.status === 'failed' ? 'border-red-900/50' : 'border-white/8'
                  } hover:bg-white/5`}
                >
                  <div className="flex items-center justify-between">
                    <span className={`text-xs font-medium ${run.status === 'ok' ? 'text-green-400' : run.status === 'failed' ? 'text-red-400' : 'text-amber-400'}`}>
                      {run.status === 'ok' ? '● OK' : run.status === 'failed' ? '✖ Failed' : '⟳ Running'}
                    </span>
                    <span className="text-xs text-slate-600">{timeAgo(run.started_at)}{run.duration_s != null ? ` · ${run.duration_s}s` : ''}</span>
                  </div>
                  {run.error && <p className="mt-1 truncate text-xs text-red-400">{run.error}</p>}
                </button>

                {selectedRun?.run_id === run.run_id && (
                  <pre className="mt-1 max-h-64 overflow-y-auto rounded-lg bg-black/50 p-3 font-mono text-[10px] leading-relaxed text-slate-400 whitespace-pre-wrap">
                    {selectedRun.logs || '(no output)'}
                  </pre>
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </SlideOverPanel>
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
