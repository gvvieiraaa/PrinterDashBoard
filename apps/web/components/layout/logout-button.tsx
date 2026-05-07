'use client';

import { useRouter } from 'next/navigation';
import { LogOut } from 'lucide-react';
import { useTransition } from 'react';

export function LogoutButton(): React.JSX.Element {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function handleLogout(): void {
    startTransition(async () => {
      await fetch('/api/auth/logout', { method: 'POST' });
      router.replace('/login');
      router.refresh();
    });
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      disabled={pending}
      className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/[0.05] text-slate-200 shadow-sm transition hover:bg-white/[0.1] disabled:opacity-60"
      aria-label="Sign out"
      title="Sign out"
    >
      <LogOut className="h-4 w-4" />
    </button>
  );
}
