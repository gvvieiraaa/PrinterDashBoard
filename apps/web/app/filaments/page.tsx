'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';

import { AppPageHeader } from '@/components/common/app-page-header';
import { EmptyState } from '@/components/common/empty-state';
import { ErrorState } from '@/components/common/error-state';
import { LoadingState } from '@/components/common/loading-state';
import { FilamentCard } from '@/components/filaments/filament-card';
import { FilamentSlideOver } from '@/components/filaments/filament-slide-over';
import { useFilaments } from '@/hooks/use-filaments';
import type { FilamentDto } from '@/lib/api/types';

export default function FilamentsPage(): React.JSX.Element {
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<FilamentDto | null>(null);
  const { data, error, isLoading, refetch } = useFilaments({ page: 1, pageSize: 100 });

  if (isLoading) return <LoadingState title="Carregando filamentos" />;
  if (error || !data) {
    return <ErrorState onRetry={() => void refetch()} description={error?.message} />;
  }

  const openCreate = () => {
    setEditing(null);
    setShowForm(true);
  };

  const openEdit = (filament: FilamentDto) => {
    setEditing(filament);
    setShowForm(true);
  };

  const handleSaved = () => {
    setShowForm(false);
    void refetch();
  };

  return (
    <div className="space-y-8">
      <AppPageHeader
        eyebrow="Materials"
        title="Filaments"
        description="Inventário de filamentos da farm. Cada filamento tem preço por grama usado no cálculo de custo dos produtos do catálogo."
        actions={
          <button
            type="button"
            onClick={openCreate}
            className="flex items-center gap-2 rounded-2xl bg-[#8ef58a] px-5 py-3 text-sm font-semibold text-[#09111f] transition hover:opacity-90"
          >
            <Plus className="h-4 w-4" />
            New Filament
          </button>
        }
      />

      {data.items.length === 0 ? (
        <EmptyState
          title="Nenhum filamento cadastrado"
          description="Adicione filamentos para calcular o custo real de cada produto do catálogo."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.items.map((filament) => (
            <FilamentCard
              key={filament.id}
              filament={filament}
              onClick={() => openEdit(filament)}
            />
          ))}
        </div>
      )}

      {showForm && (
        <FilamentSlideOver
          filament={editing}
          onClose={() => setShowForm(false)}
          onSaved={handleSaved}
        />
      )}
    </div>
  );
}
