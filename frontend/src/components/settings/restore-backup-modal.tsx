'use client';

import { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { api } from '@/lib/api';

interface RestoreBackupModalProps {
  file: File;
  onClose: () => void;
  onRestored: () => Promise<void>;
}

async function fileToBase64(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  let binary = '';
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;

  for (let index = 0; index < bytes.length; index += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunkSize));
  }

  return btoa(binary);
}

export function RestoreBackupModal({ file, onClose, onRestored }: RestoreBackupModalProps) {
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const fileSize = useMemo(() => `${(file.size / 1024).toFixed(1)} KB`, [file.size]);

  async function handleRestore(event: React.FormEvent) {
    event.preventDefault();
    if (!password) {
      toast.error('Digite sua senha de administrador');
      return;
    }

    setLoading(true);
    try {
      const contentBase64 = await fileToBase64(file);
      const result = await api.export.restoreBackup(file.name, contentBase64, password);
      toast.success(result.message);
      await onRestored();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Erro ao restaurar backup');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[95] grid place-items-center bg-black/40 p-4" onClick={(event) => event.target === event.currentTarget && onClose()}>
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-[0_24px_70px_rgba(5,12,35,0.22)]">
        <div className="mb-4">
          <p className="text-[10px] font-extrabold uppercase tracking-widest text-[#d44848]">Restaurar backup</p>
          <h2 className="mt-1 text-lg font-bold text-[#1f2937]">Substituir banco atual?</h2>
          <p className="mt-2 text-sm text-[#667085]">
            Acao destrutiva. Registros, historico de importacao e auditoria atuais serao trocados pelo arquivo selecionado. A tabela de usuarios nao sera alterada.
          </p>
        </div>

        <form onSubmit={handleRestore} className="grid gap-4">
          <div className="rounded-lg border border-[#e5eaf2] bg-[#fbfcff] px-3 py-2 text-xs text-[#596274]">
            <strong className="block text-[#1f2937]">{file.name}</strong>
            <span>{fileSize}</span>
          </div>

          <label className="grid gap-1.5 text-xs font-bold text-[#596274]">
            Sua senha de administrador *
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              className="rounded-lg border border-[#e5eaf2] p-2.5 text-sm outline-none focus:border-[#99a6f0]"
              placeholder="Digite sua senha para confirmar"
            />
          </label>

          <div className="mt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="rounded-lg border border-[#e5eaf2] bg-white px-4 py-2 text-sm font-bold text-[#49526a] hover:bg-[#f9faff]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="rounded-lg bg-[#d44848] px-4 py-2 text-sm font-bold text-white hover:bg-[#b23636] disabled:opacity-50"
            >
              {loading ? 'Restaurando...' : 'Confirmar restauracao'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
