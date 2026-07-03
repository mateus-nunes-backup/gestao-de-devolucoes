'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { api, type ImportLog } from '@/lib/api';

interface DeleteImportLogsModalProps {
  logs: ImportLog[];
  onClose: () => void;
  onDeleted: () => Promise<void>;
}

export function DeleteImportLogsModal({ logs, onClose, onDeleted }: DeleteImportLogsModalProps) {
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleDelete(event: React.FormEvent) {
    event.preventDefault();

    if (!password) {
      toast.error('Digite sua senha de administrador');
      return;
    }

    setLoading(true);
    try {
      await api.import.deleteLogs(
        logs.map((log) => log.id),
        password,
      );
      toast.success(logs.length === 1 ? 'Histórico excluído' : 'Históricos excluídos');
      await onDeleted();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Erro ao excluir histórico');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[95] grid place-items-center bg-black/40 p-4" onClick={(event) => event.target === event.currentTarget && onClose()}>
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-[0_24px_70px_rgba(5,12,35,0.22)]">
        <div className="mb-4">
          <p className="text-[10px] font-extrabold uppercase tracking-widest text-[#d44848]">Confirmar exclusão</p>
          <h2 className="mt-1 text-lg font-bold text-[#1f2937]">
            {logs.length === 1 ? 'Excluir 1 histórico?' : `Excluir ${logs.length} históricos?`}
          </h2>
          <p className="mt-2 text-sm text-[#667085]">
            Ação permanente. Isso removerá o histórico selecionado de importação.
          </p>
        </div>

        <form onSubmit={handleDelete} className="grid gap-4">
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

          <div className="max-h-32 overflow-auto rounded-lg border border-[#e5eaf2] bg-[#fbfcff] px-3 py-2 text-xs text-[#667085]">
            {logs.map((log) => (
              <div key={log.id} className="truncate py-0.5">
                {log.fileName}
              </div>
            ))}
          </div>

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
              {loading ? 'Excluindo...' : 'Confirmar exclusão'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
