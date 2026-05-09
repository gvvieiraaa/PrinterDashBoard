'use client';

type KpiVariant = 'default' | 'blue' | 'green' | 'amber' | 'red';

const VARIANT_VALUE_COLOR: Record<KpiVariant, string> = {
  default: '#e6edf3',
  blue: '#388bfd',
  green: '#3fb950',
  amber: '#d29922',
  red: '#f85149',
};

const VARIANT_DOT_COLOR: Record<KpiVariant, string> = {
  default: '#484f58',
  blue: '#388bfd',
  green: '#3fb950',
  amber: '#d29922',
  red: '#f85149',
};

export function KpiCard({
  label,
  value,
  variant = 'default',
}: {
  label: string;
  value: number;
  variant?: KpiVariant;
}): React.JSX.Element {
  return (
    <div className="rounded-[8px] border border-[#30363d] bg-[#161b22] p-4">
      <p
        className="text-[28px] font-bold leading-none tabular-nums"
        style={{ color: VARIANT_VALUE_COLOR[variant] }}
      >
        {value}
      </p>
      <div className="mt-2 flex items-center gap-[6px]">
        <span
          className="h-[6px] w-[6px] flex-shrink-0 rounded-full"
          style={{ backgroundColor: VARIANT_DOT_COLOR[variant] }}
        />
        <p className="text-[11px] font-semibold uppercase tracking-[0.5px] text-[#484f58]">
          {label}
        </p>
      </div>
    </div>
  );
}
