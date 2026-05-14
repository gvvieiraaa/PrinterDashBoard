'use client';

import { useState } from 'react';

import { importFromBambuCloud } from '@/lib/api/printers';

export interface BambuPrinterSpec {
  serial: string;
  model: string;
  name: string;
  vendor: string;
}

interface BambuImportTabProps {
  onSelect: (spec: BambuPrinterSpec) => void;
}

export function BambuImportTab({ onSelect }: BambuImportTabProps): React.JSX.Element {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [printers, setPrinters] = useState<BambuPrinterSpec[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fetched, setFetched] = useState(false);

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      const data = await importFromBambuCloud({ email, password });
      setPrinters(data.printers);
      setFetched(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to connect to Bambu cloud');
    } finally {
      setIsLoading(false);
    }
  };

  if (!fetched) {
    return (
      <form onSubmit={(e) => void handleConnect(e)} className="space-y-4">
        <p className="text-sm text-slate-400">
          Entre com sua conta Bambu Lab para importar as impressoras cadastradas.
        </p>

        {error && (
          <p className="rounded-2xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-400">
            {error}
          </p>
        )}

        <div>
          <label className="label-dark">Email Bambu Lab</label>
          <input
            type="email"
            className="input-dark"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
          />
        </div>

        <div>
          <label className="label-dark">Password</label>
          <input
            type="password"
            className="input-dark"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete="current-password"
          />
        </div>

        <p className="text-xs text-slate-500">
          Credenciais usadas apenas para obter o token de acesso — nunca armazenadas.
        </p>

        <button
          type="submit"
          disabled={isLoading}
          className="w-full rounded-2xl bg-[#8ef58a] py-3 text-sm font-semibold text-[#09111f] transition hover:opacity-90 disabled:opacity-50"
        >
          {isLoading ? 'Conectando…' : 'Connect to Bambu Cloud'}
        </button>
      </form>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-400">Selecione a impressora para importar:</p>

      {printers.length === 0 && (
        <p className="rounded-2xl border border-white/10 px-4 py-3 text-sm text-slate-400">
          Nenhuma impressora encontrada na conta.
        </p>
      )}

      {printers.map((printer) => (
        <button
          key={printer.serial}
          type="button"
          onClick={() => onSelect(printer)}
          className="flex w-full items-center justify-between rounded-2xl border border-white/10 bg-[#0b1220] px-4 py-3 text-sm text-white transition hover:border-white/20"
        >
          <span className="font-medium">{printer.name}</span>
          <span className="text-slate-400">
            {printer.model} · ···{printer.serial.slice(-6)}
          </span>
        </button>
      ))}

      <button
        type="button"
        onClick={() => setFetched(false)}
        className="text-xs text-slate-500 underline hover:text-white"
      >
        Use a different account
      </button>
    </div>
  );
}
