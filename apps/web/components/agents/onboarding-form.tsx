'use client';

import { useState } from 'react';

import { runAgent } from '@/lib/api/agents';

interface OnboardingFormProps {
  onSuccess: (runId: string) => void;
}

interface FormState {
  name: string;
  description: string;
  material: string;
  dimensions: string;
  weight: string;
  print_time: string;
  cost: string;
  price: string;
  tags: string;
  images: string;
}

const EMPTY: FormState = {
  name: '', description: '', material: 'PLA', dimensions: '',
  weight: '', print_time: '', cost: '', price: '', tags: '', images: '',
};

export function OnboardingForm({ onSuccess }: OnboardingFormProps): React.JSX.Element {
  const [form, setForm] = useState<FormState>(EMPTY);
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function set(field: keyof FormState, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit() {
    if (!form.name.trim() || !form.cost.trim()) return;
    setIsPending(true);
    setError(null);
    try {
      const result = await runAgent('onboarding', {
        'Product name (required)': form.name,
        'Short description (1–2 sentences)': form.description,
        'Material': form.material,
        'Dimensions in mm (e.g. 120x80x50) [optional]': form.dimensions,
        'Weight in grams [optional]': form.weight,
        'Estimated print time in hours [optional]': form.print_time,
        'Your production cost in R$ (required)': form.cost,
        'Desired selling price in R$ (we\'ll suggest one if blank)': form.price,
        'Tags / keywords, comma-separated [optional]': form.tags,
        'Image paths or URLs, comma-separated [optional]': form.images,
      });
      onSuccess(result.run_id);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to start agent');
    } finally {
      setIsPending(false);
    }
  }

  return (
    <div className="space-y-4">
      <Field label="Product Name *">
        <input className="input-dark" value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Geometric Vase 200g" />
      </Field>
      <Field label="Description">
        <textarea className="input-dark resize-none" rows={2} value={form.description} onChange={(e) => set('description', e.target.value)} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Material">
          <input className="input-dark" value={form.material} onChange={(e) => set('material', e.target.value)} />
        </Field>
        <Field label="Weight (g)">
          <input className="input-dark" type="number" min={0} value={form.weight} onChange={(e) => set('weight', e.target.value)} />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Print time (h)">
          <input className="input-dark" type="number" min={0} step={0.1} value={form.print_time} onChange={(e) => set('print_time', e.target.value)} />
        </Field>
        <Field label="Dimensions (mm)">
          <input className="input-dark" value={form.dimensions} placeholder="120x80x50" onChange={(e) => set('dimensions', e.target.value)} />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Cost (R$) *">
          <input className="input-dark" type="number" min={0} step={0.01} value={form.cost} onChange={(e) => set('cost', e.target.value)} />
        </Field>
        <Field label="Price (R$)">
          <input className="input-dark" type="number" min={0} step={0.01} placeholder="auto" value={form.price} onChange={(e) => set('price', e.target.value)} />
        </Field>
      </div>
      <Field label="Tags">
        <input className="input-dark" value={form.tags} placeholder="vase, geometric, decor" onChange={(e) => set('tags', e.target.value)} />
      </Field>
      <Field label="Images (paths or URLs)">
        <input className="input-dark" value={form.images} placeholder="/path/img.jpg or https://..." onChange={(e) => set('images', e.target.value)} />
      </Field>
      {error && <p className="text-xs text-red-400">{error}</p>}
      <button
        type="button"
        onClick={handleSubmit}
        disabled={!form.name.trim() || !form.cost.trim() || isPending}
        className="w-full rounded-2xl bg-[#8ef58a] py-3 text-sm font-semibold text-[#09111f] disabled:opacity-40"
      >
        {isPending ? 'Starting…' : '▶ Run Onboarding Agent'}
      </button>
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
