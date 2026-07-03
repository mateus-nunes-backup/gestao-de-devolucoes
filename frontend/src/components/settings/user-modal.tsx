'use client';

import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { api, type AuthUser, type Permission } from '@/lib/api';

export const permissionLabels: Record<Permission, string> = {
  'dashboard.view': 'Visualizar painel',
  'records.view': 'Visualizar devoluções',
  'records.manage': 'Gerenciar devoluções',
  'import.view': 'Visualizar importação',
  'import.manage': 'Gerenciar importação',
  'export.view': 'Exportar e baixar backup',
  'settings.view': 'Visualizar dados e backup',
  'users.manage': 'Gerenciar usuários e permissões',
};

interface UserModalProps {
  mode: 'create' | 'edit';
  currentUser?: AuthUser;
  availablePermissions: Permission[];
  currentAdminId: string;
  onClose: () => void;
  onSaved: () => Promise<void>;
}

export function UserModal({
  mode,
  currentUser,
  availablePermissions,
  currentAdminId,
  onClose,
  onSaved,
}: UserModalProps) {
  const [name, setName] = useState(currentUser?.name || '');
  const [username, setUsername] = useState(currentUser?.username || '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [role, setRole] = useState<'admin' | 'standard'>(currentUser?.role || 'standard');
  const [permissions, setPermissions] = useState<Permission[]>(currentUser?.permissions || []);
  const [isActive, setIsActive] = useState(currentUser?.isActive ?? true);
  const [saving, setSaving] = useState(false);

  const disabledSelf = currentUser?.id === currentAdminId;
  const effectivePermissions = useMemo(() => (role === 'admin' ? availablePermissions : permissions), [availablePermissions, permissions, role]);

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  function togglePermission(permission: Permission) {
    setPermissions((current) => (current.includes(permission) ? current.filter((item) => item !== permission) : [...current, permission]));
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();

    if (password && password !== confirmPassword) {
      toast.error('As senhas não coincidem');
      return;
    }

    setSaving(true);
    try {
      if (mode === 'create') {
        await api.auth.createUser({
          username,
          name,
          password,
          role,
          permissions: effectivePermissions,
          isActive,
        });
        toast.success('Usuário criado');
      } else if (currentUser) {
        await api.auth.updateUser(currentUser.id, {
          name,
          password: password || undefined,
          role,
          permissions: effectivePermissions,
          isActive,
        });
        toast.success('Usuário atualizado');
      }
      await onSaved();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Erro ao salvar usuário');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[95] grid place-items-center bg-black/40 p-4" onClick={(event) => event.target === event.currentTarget && onClose()}>
      <div className="max-h-[calc(100vh-32px)] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white shadow-[0_24px_70px_rgba(5,12,35,0.22)]">
        <div className="border-b border-[#e5eaf2] px-5 py-4">
          <p className="text-[10px] font-extrabold uppercase tracking-widest text-[#4459d9]">Permissões</p>
          <h2 className="mt-1 text-lg">{mode === 'create' ? 'Novo usuário' : 'Editar usuário'}</h2>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="grid gap-3 px-5 py-4 sm:grid-cols-2">
            <label className="grid gap-1.5 text-[11px] font-bold text-[#596274]">
              Nome *
              <input value={name} onChange={(event) => setName(event.target.value)} required className="rounded-lg border border-[#e5eaf2] p-2.5 text-sm outline-none focus:border-[#99a6f0]" />
            </label>
            <label className="grid gap-1.5 text-[11px] font-bold text-[#596274]">
              Usuário *
              <input value={username} onChange={(event) => setUsername(event.target.value)} required disabled={mode === 'edit'} className="rounded-lg border border-[#e5eaf2] p-2.5 text-sm outline-none focus:border-[#99a6f0] disabled:bg-[#f5f7fb]" />
            </label>
            <label className="grid gap-1.5 text-[11px] font-bold text-[#596274]">
              Perfil *
              <select value={role} onChange={(event) => setRole(event.target.value as 'admin' | 'standard')} className="rounded-lg border border-[#e5eaf2] bg-white p-2.5 text-sm outline-none focus:border-[#99a6f0]">
                <option value="standard">Padrão</option>
                <option value="admin">Administrador</option>
              </select>
            </label>
            <label className="grid gap-1.5 text-[11px] font-bold text-[#596274]">
              {mode === 'create' ? 'Senha *' : 'Nova senha'}
              <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} required={mode === 'create'} className="rounded-lg border border-[#e5eaf2] p-2.5 text-sm outline-none focus:border-[#99a6f0]" />
              <span className="text-[10px] font-medium text-[#667085]">
                Min 8 chars, com maiuscula, minuscula, numero e simbolo.
              </span>
            </label>
            <label className="grid gap-1.5 text-[11px] font-bold text-[#596274]">
              {mode === 'create' ? 'Confirmar senha *' : 'Confirmar nova senha'}
              <input type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} required={mode === 'create' || password.length > 0} className="rounded-lg border border-[#e5eaf2] p-2.5 text-sm outline-none focus:border-[#99a6f0]" />
            </label>
            <label className="flex items-center gap-2 rounded-xl border border-[#e5eaf2] bg-[#f8fafc] px-3 py-3 text-sm font-bold text-[#49526a] sm:col-span-2">
              <input type="checkbox" checked={isActive} disabled={disabledSelf} onChange={(event) => setIsActive(event.target.checked)} />
              Usuário ativo
            </label>
            <div className="sm:col-span-2">
              <p className="mb-2 text-[11px] font-bold text-[#596274]">Permissões concedidas</p>
              {role === 'admin' ? (
                <div className="rounded-xl border border-[#cfe8da] bg-[#eefaf3] px-4 py-3 text-sm text-[#158f63]">Administrador recebe acesso total automaticamente.</div>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2">
                  {availablePermissions.map((permission) => (
                    <label key={permission} className="flex items-center gap-2 rounded-xl border border-[#e5eaf2] bg-white px-3 py-3 text-sm text-[#49526a]">
                      <input type="checkbox" checked={permissions.includes(permission)} onChange={() => togglePermission(permission)} />
                      <span>{permissionLabels[permission]}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-[#e5eaf2] px-5 py-4">
            <button type="button" onClick={onClose} className="rounded-lg border border-[#e5eaf2] bg-white px-3.5 py-2 text-sm font-bold text-[#49526a] hover:bg-[#f9faff]">
              Cancelar
            </button>
            <button type="submit" disabled={saving} className="rounded-lg bg-[#4459d9] px-3.5 py-2 text-sm font-bold text-white hover:bg-[#3448bd] disabled:opacity-50">
              {saving ? 'Salvando...' : mode === 'create' ? 'Criar usuário' : 'Salvar alterações'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
