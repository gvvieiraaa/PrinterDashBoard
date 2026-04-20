'use client';

export function LoadingState({
  title = 'Carregando dados operacionais',
  description = 'A interface esta sincronizando com as APIs da farm.',
}: {
  title?: string;
  description?: string;
}): React.JSX.Element {
  return (
    <div className="rounded-3xl border border-white/10 bg-[#0f1726]/80 p-8 shadow-2xl shadow-black/20">
      <div className="flex items-center gap-4">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-[#8ef58a]/20 border-t-[#8ef58a]" />
        <div>
          <p className="text-base font-semibold text-white">{title}</p>
          <p className="mt-1 text-sm text-slate-400">{description}</p>
        </div>
      </div>
    </div>
  );
}
