'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';

import { AppPageHeader } from '@/components/common/app-page-header';
import { EmptyState } from '@/components/common/empty-state';
import { ErrorState } from '@/components/common/error-state';
import { LoadingState } from '@/components/common/loading-state';
import { PrintersTable } from '@/components/printers/printers-table';
import { PrinterFormSlideOver } from '@/components/printers/printer-form-slide-over';
import { usePrinters } from '@/hooks/use-printers';

export default function PrintersPage(): React.JSX.Element {
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [showAddPrinter, setShowAddPrinter] = useState(false);
  const { data, error, isLoading, refetch } = usePrinters({
    page,
    pageSize: 12,
    ...(status ? { status } : {}),
    ...(search.trim() ? { search: search.trim() } : {}),
  });

  if (isLoading) {
    return <LoadingState title="Carregando printers" />;
  }

  if (error || !data) {
    return <ErrorState onRetry={() => void refetch()} description={error?.message} />;
  }

  return (
    <div className="space-y-8">
      <AppPageHeader
        eyebrow="Fleet"
        title="Printers"
        description="Inventario operacional da farm com filtros por status, busca por nome ou modelo e acesso rapido aos detalhes de cada maquina."
        actions={
          <button
            type="button"
            onClick={() => setShowAddPrinter(true)}
            className="flex items-center gap-2 rounded-2xl bg-[#8ef58a] px-5 py-3 text-sm font-semibold text-[#09111f] transition hover:opacity-90"
          >
            <Plus className="h-4 w-4" />
            Add Printer
          </button>
        }
      />

      <div className="grid gap-3 rounded-3xl border border-white/10 bg-[#0b1220]/85 p-5 md:grid-cols-[0.28fr_1fr]">
        <select
          className="rounded-2xl border border-white/10 bg-[#09101d] px-4 py-3 text-sm text-white outline-none"
          value={status}
          onChange={(event) => {
            setPage(1);
            setStatus(event.target.value);
          }}
        >
          <option value="">All statuses</option>
          {['OFFLINE', 'IDLE', 'PREPARING', 'PRINTING', 'PAUSED', 'ERROR', 'MAINTENANCE'].map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>
        <input
          className="rounded-2xl border border-white/10 bg-[#09101d] px-4 py-3 text-sm text-white outline-none placeholder:text-slate-500"
          placeholder="Search by printer name or model"
          value={search}
          onChange={(event) => {
            setPage(1);
            setSearch(event.target.value);
          }}
        />
      </div>

      {data.items.length === 0 ? (
        <EmptyState
          title="Nenhuma printer encontrada"
          description="A consulta atual nao retornou impressoras. Ajuste os filtros para explorar a fleet."
        />
      ) : (
        <PrintersTable printers={data.items} />
      )}

      <Pagination
        page={data.page}
        pageSize={data.pageSize}
        total={data.total}
        onPageChange={setPage}
      />

      {showAddPrinter && (
        <PrinterFormSlideOver
          onClose={() => setShowAddPrinter(false)}
          onSaved={() => {
            setShowAddPrinter(false);
            void refetch();
          }}
        />
      )}
    </div>
  );
}

function Pagination({
  page,
  pageSize,
  total,
  onPageChange,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
}): React.JSX.Element {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="flex items-center justify-between rounded-3xl border border-white/10 bg-[#0b1220]/85 px-5 py-4">
      <p className="text-sm text-slate-400">
        Page {page} of {totalPages} · {total} printers
      </p>
      <div className="flex gap-2">
        <button
          type="button"
          className="rounded-full border border-white/10 px-4 py-2 text-sm text-slate-200 transition hover:bg-white/[0.06] disabled:opacity-40"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          Previous
        </button>
        <button
          type="button"
          className="rounded-full border border-white/10 px-4 py-2 text-sm text-slate-200 transition hover:bg-white/[0.06] disabled:opacity-40"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          Next
        </button>
      </div>
    </div>
  );
}
