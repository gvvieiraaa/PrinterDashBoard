'use client';

import { useState } from 'react';
import { X } from 'lucide-react';

import { createPrinter } from '@/lib/api/printers';
import type { PrinterSummaryDto } from '@/lib/api/types';
import { BambuImportTab } from './bambu-import-tab';
import type { BambuPrinterSpec } from './bambu-import-tab';
import { ManualImportTab, KNOWN_PRINTER_MODELS } from './manual-import-tab';
import type { KnownPrinterModel } from './manual-import-tab';

type Tab = 'manual' | 'bambu';

interface PrinterSpec {
  vendor: string;
  model: string;
  buildVolumeXMm: number;
  buildVolumeYMm: number;
  buildVolumeZMm: number;
  nozzleDiameterMm: number;
  hasAms: boolean;
}

interface PrinterFormSlideOverProps {
  onClose: () => void;
  onSaved: (printer: PrinterSummaryDto) => void;
}

export function PrinterFormSlideOver({
  onClose,
  onSaved,
}: PrinterFormSlideOverProps): React.JSX.Element {
  const [tab, setTab] = useState<Tab>('manual');
  const [spec, setSpec] = useState<PrinterSpec | null>(null);
  const [internalName, setInternalName] = useState('');
  const [serialNumber, setSerialNumber] = useState('');
  const [ipAddress, setIpAddress] = useState('');
  const [purchasePriceBrl, setPurchasePriceBrl] = useState('');
  const [expectedLifespanHours, setExpectedLifespanHours] = useState('');
  const [depreciationRateOverride, setDepreciationRateOverride] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);

  const calculatedRate =
    purchasePriceBrl && expectedLifespanHours
      ? (parseFloat(purchasePriceBrl) / parseFloat(expectedLifespanHours)).toFixed(4)
      : null;

  const handleManualSelect = (model: KnownPrinterModel) => {
    setSpec({
      vendor: model.vendor,
      model: model.model,
      buildVolumeXMm: model.buildX,
      buildVolumeYMm: model.buildY,
      buildVolumeZMm: model.buildZ,
      nozzleDiameterMm: model.nozzle,
      hasAms: model.hasAms,
    });
  };

  const handleBambuSelect = (bambu: BambuPrinterSpec) => {
    const known = KNOWN_PRINTER_MODELS.find((m) => m.model === bambu.model);
    setInternalName(bambu.name);
    setSerialNumber(bambu.serial);
    setSpec({
      vendor: bambu.vendor,
      model: bambu.model,
      buildVolumeXMm: known?.buildX ?? 256,
      buildVolumeYMm: known?.buildY ?? 256,
      buildVolumeZMm: known?.buildZ ?? 256,
      nozzleDiameterMm: known?.nozzle ?? 0.4,
      hasAms: known?.hasAms ?? false,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!spec) return;
    setIsSaving(true);
    setError(null);
    setWarning(null);

    try {
      const printer = await createPrinter({
        name: internalName,
        vendor: spec.vendor,
        model: spec.model,
        buildVolumeXMm: spec.buildVolumeXMm,
        buildVolumeYMm: spec.buildVolumeYMm,
        buildVolumeZMm: spec.buildVolumeZMm,
        nozzleDiameterMm: spec.nozzleDiameterMm,
        hasAms: spec.hasAms,
        supportedMaterials: ['PLA'],
        maintenanceBlocked: false,
        maintenanceReason: null,
        ...(serialNumber.trim() ? { serialNumber: serialNumber.trim() } : {}),
        ...(ipAddress.trim() ? { ipAddress: ipAddress.trim() } : {}),
        ...(purchasePriceBrl ? { purchasePriceBrl: parseFloat(purchasePriceBrl) } : {}),
        ...(expectedLifespanHours
          ? { expectedLifespanHours: parseFloat(expectedLifespanHours) }
          : {}),
        ...(depreciationRateOverride
          ? { depreciationRatePerHour: parseFloat(depreciationRateOverride) }
          : {}),
      });

      if (spec.vendor === 'Snapmaker' && ipAddress.trim() && printer.status === 'OFFLINE') {
        setWarning(
          'Printer registered, but IP address is not reachable. Ensure the Snapmaker is powered on and on the same network.',
        );
      }

      onSaved(printer);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to register printer');
    } finally {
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
      <aside className="fixed inset-y-0 right-0 z-50 flex w-full max-w-lg flex-col border-l border-white/10 bg-[#08111f] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-5">
          <h2 className="text-lg font-semibold text-white">Add Printer</h2>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex border-b border-white/10">
          {(['manual', 'bambu'] as Tab[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => {
                setTab(t);
                setSpec(null);
              }}
              className={`flex-1 py-3 text-sm font-medium transition ${
                tab === t
                  ? 'border-b-2 border-[#8ef58a] text-[#8ef58a]'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {t === 'bambu' ? 'Import Bambu Cloud' : 'Manual / Model Picker'}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {!spec ? (
            tab === 'bambu' ? (
              <BambuImportTab onSelect={handleBambuSelect} />
            ) : (
              <ManualImportTab onSelect={handleManualSelect} />
            )
          ) : (
            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
              {error && (
                <p className="rounded-2xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-400">
                  {error}
                </p>
              )}

              <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/[0.02] px-4 py-3 text-sm">
                <span className="text-white">
                  <span className="font-medium">{spec.vendor}</span> {spec.model} ·{' '}
                  {spec.buildVolumeXMm}×{spec.buildVolumeYMm}×{spec.buildVolumeZMm}mm
                  {spec.hasAms && ' · AMS'}
                </span>
                <button
                  type="button"
                  onClick={() => setSpec(null)}
                  className="text-xs text-slate-500 underline hover:text-white"
                >
                  change
                </button>
              </div>

              <div>
                <label className="label-dark">Internal name *</label>
                <input
                  className="input-dark"
                  value={internalName}
                  onChange={(e) => setInternalName(e.target.value)}
                  required
                  placeholder="e.g. Farm A · Bay 3"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label-dark">Serial number</label>
                  <input
                    className="input-dark"
                    value={serialNumber}
                    onChange={(e) => setSerialNumber(e.target.value)}
                    placeholder="optional"
                  />
                </div>
                <div>
                  <label className="label-dark">
                    IP / hostname{' '}
                    {spec.vendor === 'Snapmaker' && (
                      <span className="text-xs text-amber-400">(required for Snapmaker)</span>
                    )}
                  </label>
                  <input
                    className="input-dark"
                    value={ipAddress}
                    onChange={(e) => setIpAddress(e.target.value)}
                    placeholder="192.168.1.x"
                  />
                </div>
              </div>

              <div className="space-y-3 rounded-2xl border border-white/10 bg-white/[0.02] p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Cost / Depreciation
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="label-dark">Preço de compra (R$)</label>
                    <input
                      className="input-dark"
                      type="number"
                      step="0.01"
                      min="0"
                      value={purchasePriceBrl}
                      onChange={(e) => setPurchasePriceBrl(e.target.value)}
                      placeholder="optional"
                    />
                  </div>
                  <div>
                    <label className="label-dark">Vida útil (h)</label>
                    <input
                      className="input-dark"
                      type="number"
                      step="1"
                      min="1"
                      value={expectedLifespanHours}
                      onChange={(e) => setExpectedLifespanHours(e.target.value)}
                      placeholder="optional"
                    />
                  </div>
                </div>

                {calculatedRate && (
                  <p className="text-xs text-slate-400">
                    Custo calculado:{' '}
                    <span className="font-mono text-white">R$ {calculatedRate}/h</span>
                  </p>
                )}

                <div>
                  <label className="label-dark">
                    Override R$/h{' '}
                    <span className="text-xs text-slate-500">(sobrescreve o calculado)</span>
                  </label>
                  <input
                    className="input-dark"
                    type="number"
                    step="0.0001"
                    min="0"
                    value={depreciationRateOverride}
                    onChange={(e) => setDepreciationRateOverride(e.target.value)}
                    placeholder="optional"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSaving}
                className="w-full rounded-2xl bg-[#8ef58a] py-3 text-sm font-semibold text-[#09111f] transition hover:opacity-90 disabled:opacity-50"
              >
                {isSaving ? 'Registering…' : 'Register Printer'}
              </button>

              {warning && (
                <p className="rounded-2xl border border-amber-500/20 bg-amber-500/10 px-4 py-3 text-sm text-amber-400">
                  {warning}
                </p>
              )}
            </form>
          )}
        </div>
      </aside>
    </>
  );
}
