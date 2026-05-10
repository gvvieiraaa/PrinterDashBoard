import { Badge } from '@print-farm/ui';
import { Bell, Cpu, ShieldCheck } from 'lucide-react';

import { getCurrentUser } from '@/lib/auth';

import { LogoutButton } from './logout-button';

export async function Topbar(): Promise<React.JSX.Element> {
  const currentUser = await getCurrentUser();

  return (
    <header className="sticky top-0 z-10 flex items-center justify-between border-b border-white/8 bg-[#040915]/88 px-5 py-4 backdrop-blur md:px-6">
      <div>
        <p className="text-sm uppercase tracking-[0.18em] text-slate-500">Operations Console</p>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-white">
          {currentUser?.organization.name ?? 'Farm Workspace'}
        </h1>
      </div>

      <div className="flex items-center gap-3">
        <Badge className="gap-2 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1 text-slate-200">
          <Cpu className="h-3.5 w-3.5" />
          Cloud-first
        </Badge>
        <Badge className="gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 text-slate-200">
          <ShieldCheck className="h-3.5 w-3.5" />
          {currentUser ? `${currentUser.name} · ${currentUser.role}` : 'No user'}
        </Badge>
        <button
          type="button"
          className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/[0.05] text-slate-200 shadow-sm transition hover:bg-white/[0.1]"
          aria-label="Notifications"
        >
          <Bell className="h-4 w-4" />
        </button>
        {currentUser ? <LogoutButton /> : null}
      </div>
    </header>
  );
}
