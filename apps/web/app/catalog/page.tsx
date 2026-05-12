'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Plus } from 'lucide-react';

import { AppPageHeader } from '@/components/common/app-page-header';
import { EmptyState } from '@/components/common/empty-state';
import { ErrorState } from '@/components/common/error-state';
import { LoadingState } from '@/components/common/loading-state';
import { ProductCard } from '@/components/catalog/product-card';
import { ProductSlideOver } from '@/components/catalog/product-slide-over';
import { useProducts } from '@/hooks/use-products';
import type { ProductDto } from '@/lib/api/types';

export default function CatalogPage(): React.JSX.Element {
  const { data, isLoading, error, refetch } = useProducts({ pageSize: 50 });
  const [selected, setSelected] = useState<ProductDto | null>(null);

  if (isLoading) return <LoadingState title="Carregando catálogo" />;

  if (error || !data) {
    return <ErrorState onRetry={() => void refetch()} description={error?.message} />;
  }

  return (
    <div className="space-y-8">
      <AppPageHeader
        eyebrow="Catalog"
        title="Products"
        description="Pre-configured print bundles ready to queue."
        actions={
          <Link
            href="/catalog/new"
            className="flex items-center gap-2 rounded-2xl bg-[#8ef58a] px-4 py-2.5 text-sm font-semibold text-[#09111f] transition hover:bg-[#7ae877]"
          >
            <Plus className="h-4 w-4" />
            New product
          </Link>
        }
      />

      {data.items.length === 0 ? (
        <EmptyState
          title="No products yet"
          description="Create your first product to start queueing jobs from the catalog."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {data.items.map((product) => (
            <ProductCard key={product.id} product={product} onClick={setSelected} />
          ))}
        </div>
      )}

      {selected && (
        <ProductSlideOver product={selected} onClose={() => setSelected(null)} />
      )}
    </div>
  );
}
