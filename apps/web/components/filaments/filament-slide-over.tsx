'use client';

import { useState } from 'react';
import { X } from 'lucide-react';

import { createFilament, updateFilament } from '@/lib/api/filaments';
import type { FilamentDto } from '@/lib/api/types';

const MATERIALS = ['PLA', 'PETG', 'ABS', 'TPU', 'ASA', 'PA', 'PC', 'Other'] as const;

interface FilamentSlideOverProps {
  filament?: FilamentDto | null;
  onClose: () => void;
  onSaved: () => void;
}

export function FilamentSlideOver({
  filament,
  onClose,
  onSaved,
}: FilamentSlideOverProps): React.JSX.Element {
  const [brand, setBrand] = useState(filament?.brand ?? '');
  const [name, setName] = useState(filament?.name ?? '');
  const [material, setMaterial] = useState(filament?.material ?? 'PLA');
  const [colorHex, setColorHex] = useState(filament?.colorHex ?? '#ffffff');
  const [spoolWeight, setSpoolWeight] = useState(String(filament?.spoolWeightGrams ?? 1000));
  const [remaining, setRemaining] = useState(String(filament?.remainingWeightGrams ?? 1000));
  const [pricePerGram, setPricePerGram] = useState(String(filament?.pricePerGram ?? '0.11'));
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isEdit = !!filament;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setError(null);

    const body = {
      brand,
      name,
      material,
      colorHex,
      spoolWeightGrams: parseInt(spoolWeight, 10),
      remainingWeightGrams: parseInt(remaining, 10),
      pricePerGram: parseFloat(pricePerGram),
    };

    try {
      if (isEdit) {
        await updateFilament(filament.id, body);
      } else {
        await createFilament(body);
      }
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save filament');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!filament) return;
    if (!window.confirm(`Delete "${filament.brand} ${filament.name}"?`)) return;
    setIsSaving(true);
    setError(null);

    try {
      const res = await fetch(`/api/filaments/${filament.id}`, { method: 'DELETE' });
      if (!res.ok) {
        const data = (await res.json()) as { error?: { message?: string } };
        throw new Error(data.error?.message ?? 'Delete failed');
      }
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete filament');
      setIsSaving(false);
    }
  };

  return (
    <>
      <div
        className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-white/10 bg-[#08111f] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-5">
          <h2 className="text-lg font-semibold text-white">
            {isEdit ? 'Edit Filament' : 'New Filament'}
          </h2>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="flex-1 space-y-5 overflow-y-auto px-6 py-5"
        >
          {error && (
            <p className="rounded-2xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-400">
              {error}
            </p>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label-dark">Brand</label>
              <input
                className="input-dark"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                required
                placeholder="Bambu Lab"
              />
            </div>
            <div>
              <label className="label-dark">Name</label>
              <input
                className="input-dark"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                placeholder="Basic PLA"
              />
            </div>
          </div>

          <div>
            <label className="label-dark">Material</label>
            <select
              className="input-dark"
              value={material}
              onChange={(e) => setMaterial(e.target.value)}
            >
              {MATERIALS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="label-dark">Color</label>
            <div className="flex gap-3">
              <input
                type="color"
                className="h-10 w-14 cursor-pointer rounded-xl border border-white/10 bg-transparent p-1"
                value={colorHex}
                onChange={(e) => setColorHex(e.target.value)}
              />
              <input
                className="input-dark flex-1 font-mono uppercase"
                value={colorHex}
                onChange={(e) => setColorHex(e.target.value)}
                placeholder="#ffffff"
                pattern="^#[0-9a-fA-F]{6}$"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label-dark">Spool weight (g)</label>
              <input
                className="input-dark"
                type="number"
                min="1"
                value={spoolWeight}
                onChange={(e) => setSpoolWeight(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="label-dark">Remaining (g)</label>
              <input
                className="input-dark"
                type="number"
                min="0"
                value={remaining}
                onChange={(e) => setRemaining(e.target.value)}
                required
              />
            </div>
          </div>

          <div>
            <label className="label-dark">Price per gram (R$/g)</label>
            <input
              className="input-dark"
              type="number"
              step="0.001"
              min="0"
              value={pricePerGram}
              onChange={(e) => setPricePerGram(e.target.value)}
              required
              placeholder="0.110"
            />
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="submit"
              disabled={isSaving}
              className="flex-1 rounded-2xl bg-[#8ef58a] py-3 text-sm font-semibold text-[#09111f] transition hover:opacity-90 disabled:opacity-50"
            >
              {isSaving ? 'Saving…' : isEdit ? 'Save Changes' : 'Create Filament'}
            </button>
            {isEdit && (
              <button
                type="button"
                onClick={() => void handleDelete()}
                disabled={isSaving}
                className="rounded-2xl border border-red-500/30 px-4 py-3 text-sm text-red-400 transition hover:bg-red-500/10 disabled:opacity-50"
              >
                Delete
              </button>
            )}
          </div>
        </form>
      </aside>
    </>
  );
}
