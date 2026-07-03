'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { api, type AuthUser } from '@/lib/api';

interface DeleteUserModalProps {
  userToDelete: AuthUser;
  onClose: () => void;
  onDeleted: () => Promise<void>;
}

export function DeleteUserModal({ userToDelete, onClose, onDeleted }: DeleteUserModalProps) {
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
      await api.auth.deleteUser(userToDelete.id, password);
      toast.success('Usuário excluído');
      await onDeleted();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Erro ao excluir usuário');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[95] grid place-items-center bg-black/40 p-4" onClick={(event) => event.target === event.currentTarget && onClose()}>
      <div className="w-full max-w-md rounded-2xl bg-white shadow-[0_24px_70px_rgba(5,12,35,0.22)] p-6">
        <div className="mb-4">
          <p className="text-[10px] font-extrabold uppercase tracking-widest text-[#d44848]">Confirmar exclusão</p>
          <h2 className="mt-1 text-lg font-bold text-[#1f2937]">Excluir usuário @{userToDelete.username}?</h2>
          <p className="mt-2 text-sm text-[#667085]">
            Esta ação é permanente e removerá o acesso de <strong>{userToDelete.name}</strong> ao sistema.
          </p>
        </div>

        <form onSubmit={handleDelete} className="grid gap-4">
          <label className="grid gap-1.5 text-xs font-bold text-[#596274]">
            Sua senha de administrador *
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="rounded-lg border border-[#e5eaf2] p-2.5 text-sm outline-none focus:border-[#99a6f0]"
              placeholder="Digite sua senha para confirmar"
            />
          </label>

          <div className="flex justify-end gap-2 mt-2">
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
              {loading ? 'Excluindo...' : 'Confirmar Exclusão'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
