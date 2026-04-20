'use client';

import { AppPageHeader } from '@/components/common/app-page-header';
import { EmptyState } from '@/components/common/empty-state';
import { ErrorState } from '@/components/common/error-state';
import { LoadingState } from '@/components/common/loading-state';
import { useAdminOverview } from '@/hooks/use-admin-overview';
import { formatDateTime } from '@/lib/utils';

export default function AdminPage(): React.JSX.Element {
  const { data, error, isLoading, refetch } = useAdminOverview();

  if (isLoading) {
    return <LoadingState title="Carregando console administrativo" />;
  }

  if (error || !data) {
    return <ErrorState onRetry={() => void refetch()} description={error?.message} />;
  }

  return (
    <div className="space-y-8">
      <AppPageHeader
        eyebrow="Admin"
        title="Administrative control"
        description="Monitoramento de connectors, ultimos heartbeats, regras de despacho ativas, alertas abertos, usuarios da organizacao e trilha de auditoria."
      />

      <section className="grid gap-6 xl:grid-cols-[1fr_1fr]">
        <div className="rounded-3xl border border-white/10 bg-[#0b1220]/85 p-6">
          <h2 className="text-xl font-semibold text-white">Connector nodes</h2>
          <div className="mt-5 space-y-3">
            {data.connectors.map((connector) => (
              <div key={connector.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="font-semibold text-white">{connector.name}</p>
                    <p className="mt-1 text-sm text-slate-400">
                      {connector.version} · {connector.host ?? 'no host'}
                    </p>
                  </div>
                  <span className="rounded-full border border-white/10 px-3 py-1 text-sm text-slate-200">
                    {connector.status}
                  </span>
                </div>
                <div className="mt-4 space-y-2">
                  {connector.heartbeats.map((heartbeat) => (
                    <div
                      key={heartbeat.id}
                      className="flex items-center justify-between text-sm text-slate-300"
                    >
                      <span>
                        {heartbeat.status} · {heartbeat.queueDepth} queued · {heartbeat.printerCount} printers
                      </span>
                      <span className="text-slate-500">{formatDateTime(heartbeat.observedAt)}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-3xl border border-white/10 bg-[#0b1220]/85 p-6">
          <h2 className="text-xl font-semibold text-white">Dispatch rules</h2>
          <div className="mt-5 space-y-3">
            {data.dispatchRules.map((rule) => (
              <div key={rule} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-sm text-slate-300">
                {rule}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
        <div className="rounded-3xl border border-white/10 bg-[#0b1220]/85 p-6">
          <h2 className="text-xl font-semibold text-white">Users</h2>
          <div className="mt-5 space-y-3">
            {data.users.map((user) => (
              <div key={user.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="font-semibold text-white">{user.name ?? 'Unnamed user'}</p>
                    <p className="mt-1 text-sm text-slate-400">{user.email}</p>
                  </div>
                  <span className="rounded-full border border-white/10 px-3 py-1 text-sm text-slate-200">
                    {user.role}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-6">
          <div className="rounded-3xl border border-white/10 bg-[#0b1220]/85 p-6">
            <h2 className="text-xl font-semibold text-white">Open alerts</h2>
            <div className="mt-5 space-y-3">
              {data.alerts.length === 0 ? (
                <EmptyState
                  title="Nenhum alerta aberto"
                  description="Os alertas operacionais resolvidos deixam esta area limpa para a triagem ativa."
                />
              ) : (
                data.alerts.map((alert) => (
                  <div key={alert.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                    <div className="flex items-center justify-between gap-4">
                      <p className="font-semibold text-white">{alert.title}</p>
                      <span className="rounded-full border border-white/10 px-3 py-1 text-sm text-slate-200">
                        {alert.severity}
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-slate-400">{alert.message}</p>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="rounded-3xl border border-white/10 bg-[#0b1220]/85 p-6">
            <h2 className="text-xl font-semibold text-white">Audit trail</h2>
            <div className="mt-5 space-y-3">
              {data.auditLogs.map((log) => (
                <div key={log.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                  <div className="flex items-center justify-between gap-4">
                    <p className="font-semibold text-white">{log.action}</p>
                    <span className="text-sm text-slate-500">{formatDateTime(log.createdAt)}</span>
                  </div>
                  <p className="mt-2 text-sm text-slate-400">
                    {log.user?.name ?? 'System'} · {log.resourceType} · {log.resourceId}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
