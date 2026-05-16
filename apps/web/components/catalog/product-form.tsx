'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

import { PricingBreakdown } from './pricing-breakdown';
import { usePricingConfig } from '@/hooks/use-pricing-config';
import { useFilaments } from '@/hooks/use-filaments';
import { useScannedFiles } from '@/hooks/use-scan-files';
import { createProduct, updateProduct } from '@/lib/api/products';
import { calculatePricingClient } from '@/lib/pricing-client';
import type { ProductDto } from '@/lib/api/types';

interface FormState {
  name: string;
  sku: string;
  description: string;
  fileName: string;
  filamentId: string;
  weightGrams: string;
  estimatedPrintHours: string;
  estimatedLaborHours: string;
  suppliesCost: string;
  packagingCost: string;
}

const EMPTY: FormState = {
  name: '',
  sku: '',
  description: '',
  fileName: '',
  filamentId: '',
  weightGrams: '',
  estimatedPrintHours: '',
  estimatedLaborHours: '',
  suppliesCost: '0',
  packagingCost: '0',
};

function productToFormState(product: ProductDto): FormState {
  return {
    name: product.name,
    sku: product.sku ?? '',
    description: product.description ?? '',
    fileName: product.fileAsset.name,
    filamentId: product.filamentId,
    weightGrams: String(product.weightGrams),
    estimatedPrintHours: String(product.estimatedPrintHours),
    estimatedLaborHours: String(product.estimatedLaborHours),
    suppliesCost: String(product.suppliesCost),
    packagingCost: String(product.packagingCost),
  };
}

export function ProductForm({ existing }: { existing?: ProductDto }): React.JSX.Element {
  const router = useRouter();
  const [form, setForm] = useState<FormState>(existing ? productToFormState(existing) : EMPTY);
  const [isPending, setIsPending] = useState(false);

  const scannedFiles = useScannedFiles();
  const pricingConfig = usePricingConfig();
  const filaments = useFilaments({ page: 1, pageSize: 100 });

  function set(field: keyof FormState, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  const numericCosts = {
    weightGrams: parseFloat(form.weightGrams) || 0,
    estimatedPrintHours: parseFloat(form.estimatedPrintHours) || 0,
    estimatedLaborHours: parseFloat(form.estimatedLaborHours) || 0,
    suppliesCost: parseFloat(form.suppliesCost) || 0,
    packagingCost: parseFloat(form.packagingCost) || 0,
  };

  const liveRates = pricingConfig.data ?? {
    filamentRatePerGram: 0.11, electricityRatePerHour: 0.113,
    printerDepreciationPerHour: 0.58, laborRatePerHour: 5.0,
    finalMultiplier: 1.10, suggestedMultiplier: 2.30, marketplaceMultiplier: 1.36,
  };

  const selectedFilament = filaments.data?.items.find((f) => f.id === form.filamentId);
  const livePricing = calculatePricingClient(numericCosts, liveRates, selectedFilament?.pricePerGram);

  async function handleSubmit() {
    setIsPending(true);
    try {
      const payload = {
        name: form.name,
        sku: form.sku.trim() || null,
        description: form.description || null,
        fileName: form.fileName,
        filamentId: form.filamentId,
        ...numericCosts,
      };
      if (existing) {
        await updateProduct(existing.id, payload);
      } else {
        await createProduct(payload);
      }
      router.push('/catalog');
    } finally {
      setIsPending(false);
    }
  }

  const isValid = form.name && form.fileName && form.filamentId && numericCosts.weightGrams > 0;

  return (
    <div className="grid gap-8 xl:grid-cols-[1fr_380px]">
      <div className="space-y-6">
        <Section title="Basic info">
          <Field label="Name">
            <input value={form.name} onChange={(e) => set('name', e.target.value)}
              className="input-dark" placeholder="e.g. Demogorgon 480g" />
          </Field>
          <Field label="SKU (optional)">
            <input
              className="input-dark"
              value={form.sku}
              onChange={(e) => setForm((f) => ({ ...f, sku: e.target.value.toUpperCase() }))}
              placeholder="e.g. VASE-GEO-01 — links to marketplace orders"
              maxLength={50}
            />
          </Field>
          <Field label="Description (optional)">
            <textarea value={form.description} onChange={(e) => set('description', e.target.value)}
              rows={2} className="input-dark resize-none" placeholder="Short description…" />
          </Field>
        </Section>

        <Section title="Print configuration">
          <Field label="File (.3mf) *">
            <select value={form.fileName} onChange={(e) => set('fileName', e.target.value)} className="input-dark">
              <option value="">Select file…</option>
              {(scannedFiles.data ?? []).map((f) => (
                <option key={f.name} value={f.name}>
                  {f.name} ({(f.sizeBytes / 1_048_576).toFixed(1)} MB)
                </option>
              ))}
            </select>
            {scannedFiles.data?.length === 0 && (
              <p className="mt-1 text-xs text-amber-400">
                No .3mf files found. Place files in PRINT_FILES_DIR on the server.
              </p>
            )}
          </Field>
          <Field label="Filament *">
            <select value={form.filamentId} onChange={(e) => set('filamentId', e.target.value)} className="input-dark" required>
              <option value="">Select filament…</option>
              {filaments.data?.items.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.brand} {f.name} — {f.material} · R$ {f.pricePerGram.toFixed(3)}/g
                </option>
              ))}
            </select>
          </Field>
        </Section>

        <Section title="Physical specs">
          <div className="grid grid-cols-3 gap-4">
            <Field label="Weight (g)">
              <input type="number" min={0} value={form.weightGrams} onChange={(e) => set('weightGrams', e.target.value)} className="input-dark" />
            </Field>
            <Field label="Print time (h)">
              <input type="number" min={0} step={0.1} value={form.estimatedPrintHours} onChange={(e) => set('estimatedPrintHours', e.target.value)} className="input-dark" />
            </Field>
            <Field label="Labor time (h)">
              <input type="number" min={0} step={0.1} value={form.estimatedLaborHours} onChange={(e) => set('estimatedLaborHours', e.target.value)} className="input-dark" />
            </Field>
          </div>
        </Section>

        <Section title="Fixed costs (R$)">
          <div className="grid grid-cols-2 gap-4">
            <Field label="Supplies (insumos)">
              <input type="number" min={0} step={0.01} value={form.suppliesCost} onChange={(e) => set('suppliesCost', e.target.value)} className="input-dark" />
            </Field>
            <Field label="Packaging (embalagem)">
              <input type="number" min={0} step={0.01} value={form.packagingCost} onChange={(e) => set('packagingCost', e.target.value)} className="input-dark" />
            </Field>
          </div>
        </Section>

        <button
          type="button"
          onClick={handleSubmit}
          disabled={!isValid || isPending}
          className="rounded-2xl bg-[#8ef58a] px-6 py-3 text-sm font-semibold text-[#09111f] disabled:opacity-40"
        >
          {isPending ? 'Saving…' : existing ? 'Save changes' : 'Create product'}
        </button>
      </div>

      <div className="rounded-3xl border border-white/10 bg-[#0b1220]/85 p-6">
        <p className="mb-4 text-xs uppercase tracking-[0.18em] text-slate-500">Live pricing preview</p>
        <PricingBreakdown pricing={livePricing} />
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-3xl border border-white/10 bg-[#0b1220]/85 p-6">
      <h3 className="mb-5 text-sm font-semibold text-white">{title}</h3>
      <div className="space-y-4">{children}</div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-1.5 block text-xs uppercase tracking-[0.18em] text-slate-500">{label}</label>
      {children}
    </div>
  );
}
