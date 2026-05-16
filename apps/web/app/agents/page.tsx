'use client';

import { useState } from 'react';

import { AgentCard } from '@/components/agents/agent-card';
import { AgentSlideOver } from '@/components/agents/agent-slide-over';
import { runAgent } from '@/lib/api/agents';
import type { AgentStatus } from '@/lib/api/types';
import { useAgents } from '@/hooks/use-agents';

const SCHEDULED = ['listing', 'pricing', 'orders', 'messaging', 'analytics'];
const INTERACTIVE = ['research', 'onboarding'];

export default function AgentsPage(): React.JSX.Element {
  const { agents, offline, refresh } = useAgents();
  const [selected, setSelected] = useState<AgentStatus | null>(null);
  const [slideOpen, setSlideOpen] = useState(false);

  function openLogs(agent: AgentStatus) {
    setSelected(agent);
    setSlideOpen(true);
  }

  async function handleRun(agent: AgentStatus) {
    if (agent.agent === 'onboarding') {
      openLogs(agent);
      return;
    }
    try {
      await runAgent(agent.agent);
      void refresh();
    } catch {
      // error shown in card state on next refresh
    }
  }

  function agentByName(name: string): AgentStatus {
    return agents.find((a) => a.agent === name) ?? {
      agent: name,
      status: 'idle',
      description: '',
      type: INTERACTIVE.includes(name) ? 'interactive' : 'scheduled',
      last_run: null,
    };
  }

  return (
    <div className="mx-auto max-w-5xl space-y-8 p-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-white">Marketplace Agents</h1>
          <p className="mt-1 text-sm text-slate-500">5 scheduled · 2 interactive</p>
        </div>
        {offline && (
          <span className="rounded-lg border border-red-900/50 bg-red-950/30 px-3 py-1.5 text-xs text-red-400">
            ⚠ Agents server offline
          </span>
        )}
      </div>

      <section>
        <p className="mb-4 text-xs uppercase tracking-widest text-slate-600">Scheduled</p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {SCHEDULED.map((name) => {
            const agent = agentByName(name);
            return (
              <AgentCard
                key={name}
                agent={agent}
                onRun={() => void handleRun(agent)}
                onLogs={() => openLogs(agent)}
              />
            );
          })}
        </div>
      </section>

      <section>
        <p className="mb-4 text-xs uppercase tracking-widest text-slate-600">Interactive</p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {INTERACTIVE.map((name) => {
            const agent = agentByName(name);
            return (
              <AgentCard
                key={name}
                agent={agent}
                onRun={() => void handleRun(agent)}
                onLogs={() => openLogs(agent)}
              />
            );
          })}
        </div>
      </section>

      <AgentSlideOver
        agent={selected}
        open={slideOpen}
        onClose={() => setSlideOpen(false)}
        onRunStarted={() => void refresh()}
      />
    </div>
  );
}
