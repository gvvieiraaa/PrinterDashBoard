'use client';

export const KNOWN_PRINTER_MODELS = [
  { label: 'Bambu X1 Carbon', vendor: 'Bambu Lab', model: 'X1C',     buildX: 256, buildY: 256, buildZ: 256, nozzle: 0.4, hasAms: true },
  { label: 'Bambu P1P',       vendor: 'Bambu Lab', model: 'P1P',     buildX: 256, buildY: 256, buildZ: 256, nozzle: 0.4, hasAms: false },
  { label: 'Bambu P1S',       vendor: 'Bambu Lab', model: 'P1S',     buildX: 256, buildY: 256, buildZ: 256, nozzle: 0.4, hasAms: true },
  { label: 'Bambu A1',        vendor: 'Bambu Lab', model: 'A1',      buildX: 256, buildY: 256, buildZ: 256, nozzle: 0.4, hasAms: false },
  { label: 'Bambu A1 Mini',   vendor: 'Bambu Lab', model: 'A1 Mini', buildX: 180, buildY: 180, buildZ: 180, nozzle: 0.4, hasAms: false },
  { label: 'Snapmaker U1',    vendor: 'Snapmaker', model: 'U1',      buildX: 220, buildY: 220, buildZ: 220, nozzle: 0.4, hasAms: false },
  { label: 'Custom / Other',  vendor: 'Other',     model: 'Custom',  buildX: 256, buildY: 256, buildZ: 256, nozzle: 0.4, hasAms: false },
] as const;

export type KnownPrinterModel = (typeof KNOWN_PRINTER_MODELS)[number];

interface ManualImportTabProps {
  onSelect: (model: KnownPrinterModel) => void;
}

export function ManualImportTab({ onSelect }: ManualImportTabProps): React.JSX.Element {
  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-400">Escolha o modelo para pré-preencher as specs técnicas:</p>

      {KNOWN_PRINTER_MODELS.map((m) => (
        <button
          key={m.label}
          type="button"
          onClick={() => onSelect(m)}
          className="flex w-full items-center justify-between rounded-2xl border border-white/10 bg-[#0b1220] px-4 py-3 text-sm text-white transition hover:border-white/20"
        >
          <span className="font-medium">{m.label}</span>
          <span className="text-slate-400">
            {m.buildX}×{m.buildY}×{m.buildZ}mm
          </span>
        </button>
      ))}
    </div>
  );
}
