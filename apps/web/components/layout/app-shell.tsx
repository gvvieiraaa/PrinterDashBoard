import type { PropsWithChildren } from 'react';

import { getCurrentUser } from '@/lib/auth';

import { Sidebar } from './sidebar';
import { Topbar } from './topbar';

export async function AppShell({ children }: PropsWithChildren): Promise<React.JSX.Element> {
  const user = await getCurrentUser();

  if (!user) {
    return <>{children}</>;
  }

  const topbar = await Topbar();

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[18rem_minmax(0,1fr)]">
      <Sidebar />
      <div className="min-w-0">
        {topbar}
        <main className="mx-auto max-w-7xl px-5 py-8 md:px-6 xl:px-8">{children}</main>
      </div>
    </div>
  );
}
