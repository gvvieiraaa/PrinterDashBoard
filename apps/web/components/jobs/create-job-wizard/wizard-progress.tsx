'use client';

const STEPS = ['Project', 'File', 'Profile', 'Settings', 'Pricing', 'Review'];

export function WizardProgress({ current }: { current: number }): React.JSX.Element {
  return (
    <div className="flex items-center gap-2">
      {STEPS.map((label, i) => {
        const step = i + 1;
        const done = step < current;
        const active = step === current;
        return (
          <div key={label} className="flex items-center gap-2">
            <div className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold transition ${
              done ? 'bg-[#8ef58a] text-[#09111f]' : active ? 'border-2 border-[#8ef58a] text-[#8ef58a]' : 'border border-white/20 text-slate-500'
            }`}>
              {done ? '✓' : step}
            </div>
            <span className={`hidden text-xs sm:block ${active ? 'text-white' : 'text-slate-500'}`}>{label}</span>
            {i < STEPS.length - 1 && <div className="h-px w-6 bg-white/10" />}
          </div>
        );
      })}
    </div>
  );
}
