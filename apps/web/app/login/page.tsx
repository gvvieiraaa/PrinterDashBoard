import { redirect } from 'next/navigation';

import { getCurrentUser } from '@/lib/auth';

import { LoginForm } from './login-form';

export const dynamic = 'force-dynamic';

interface LoginPageProps {
  searchParams: Promise<{ next?: string }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps): Promise<React.JSX.Element> {
  const user = await getCurrentUser();
  const params = await searchParams;
  const next = params.next ?? '/dashboard';

  if (user) {
    redirect(next);
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#040915] px-4">
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-white/[0.04] p-8 shadow-xl backdrop-blur">
        <div className="mb-6">
          <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Bambu Farm Control</p>
          <h1 className="mt-2 font-display text-2xl font-semibold text-white">Sign in</h1>
          <p className="mt-1 text-sm text-slate-400">Access the operations console.</p>
        </div>
        <LoginForm next={next} />
      </div>
    </div>
  );
}
