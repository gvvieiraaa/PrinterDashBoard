'use client';

import { use } from 'react';

import { AppPageHeader } from '@/components/common/app-page-header';
import { ErrorState } from '@/components/common/error-state';
import { LoadingState } from '@/components/common/loading-state';
import { ProductForm } from '@/components/catalog/product-form';
import { useProduct } from '@/hooks/use-product';

export default function EditProductPage({ params }: { params: Promise<{ id: string }> }): React.JSX.Element {
  const { id } = use(params);
  const { data, isLoading, error, refetch } = useProduct(id);

  if (isLoading) return <LoadingState title="Carregando produto" />;
  if (error || !data) return <ErrorState onRetry={() => void refetch()} description={error?.message} />;

  return (
    <div className="space-y-8">
      <AppPageHeader eyebrow="Catalog" title={`Edit — ${data.name}`} description="Update this product's configuration." />
      <ProductForm existing={data} />
    </div>
  );
}
