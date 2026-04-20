'use client';

import { Button } from '@print-farm/ui';
import { AlertTriangle } from 'lucide-react';

export function ErrorState({
  title = 'Nao foi possivel carregar esta area',
  description,
  onRetry,
}: {
  title?: string | undefined;
  description?: string | undefined;
  onRetry?: (() => void) | undefined;
}): React.JSX.Element {
  return (
    <div className="rounded-3xl border border-rose-500/20 bg-rose-500/8 p-8">
      <div className="flex items-start gap-4">
        <div className="rounded-2xl bg-rose-500/15 p-3 text-rose-300">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <div className="flex-1">
          <h3 className="text-lg font-semibold text-white">{title}</h3>
          <p className="mt-2 text-sm text-slate-300">
            {description ?? 'Confira a conectividade do backend e tente novamente.'}
          </p>
          {onRetry ? (
            <Button
              type="button"
              variant="outline"
              className="mt-4 border-white/15 bg-white/5 text-white hover:bg-white/10"
              onClick={onRetry}
            >
              Tentar novamente
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
