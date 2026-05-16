'use client';

import {
  Activity,
  BarChart3,
  Bot,
  Home,
  Layers,
  LayoutGrid,
  Settings,
  ShoppingCart,
  Store,
  TimerReset,
  Wrench,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { cn } from '@/lib/utils';

const navigation = [
  { href: '/dashboard', label: 'Dashboard', icon: Home },
  { href: '/catalog', label: 'Catalog', icon: LayoutGrid },
  { href: '/printers', label: 'Printers', icon: Wrench },
  { href: '/filaments', label: 'Filaments', icon: Layers },
  { href: '/jobs', label: 'Jobs', icon: Activity },
  { href: '/queue', label: 'Queue', icon: TimerReset },
  { href: '/marketplace', label: 'Marketplace', icon: Store },
  { href: '/agents', label: 'Agents', icon: Bot },
  { href: '/analytics', label: 'Analytics', icon: BarChart3 },
  { href: '/admin', label: 'Admin', icon: Settings },
] as const;

export function Sidebar(): React.JSX.Element {
  const pathname = usePathname();

  return (
    <aside className="sticky top-0 hidden h-screen w-72 flex-col border-r border-white/8 bg-[#08111f]/92 px-5 py-6 text-white backdrop-blur lg:flex">
      <div className="mb-8 flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#8ef58a] text-[#09111f] shadow-lg shadow-[#8ef58a]/10">
          <ShoppingCart className="h-5 w-5" />
        </div>
        <div>
          <p className="font-display text-lg font-semibold tracking-tight">PrinterDashBoard</p>
          <p className="text-sm text-white/50">Bambu farm operations</p>
        </div>
      </div>

      <nav className="space-y-2">
        {navigation.map((item) => {
          const active = pathname === item.href;
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex items-center gap-3 rounded-xl px-4 py-3 text-sm transition',
                active
                  ? 'bg-[#8ef58a] text-[#09111f] shadow-sm'
                  : 'text-white/75 hover:bg-white/10 hover:text-white',
              )}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-sm text-white/80">
        <p className="font-medium text-white">Connector-ready foundation</p>
        <p className="mt-2 leading-6 text-white/70">
          A integracao real fica isolada no runtime externo para manter a plataforma limpa e evolutiva.
        </p>
      </div>
    </aside>
  );
}
