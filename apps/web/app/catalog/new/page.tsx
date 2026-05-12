'use client';

import { AppPageHeader } from '@/components/common/app-page-header';
import { ProductForm } from '@/components/catalog/product-form';

export default function NewProductPage(): React.JSX.Element {
  return (
    <div className="space-y-8">
      <AppPageHeader eyebrow="Catalog" title="New product" description="Configure a print bundle for the catalog." />
      <ProductForm />
    </div>
  );
}
