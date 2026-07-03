'use client';

import { type ChangeEvent, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { useAuth } from '@/components/auth-provider';
import { api, formatDate, type AuditLog, type AuthUser, type ImportLog, type Permission } from '@/lib/api';
import { TabButton } from '@/components/settings/tab-button';
import { SectionHeading } from '@/components/settings/section-heading';
import { ActionCard } from '@/components/settings/action-card';
import { StatCard } from '@/components/settings/stat-card';
import { UserModal } from '@/components/settings/user-modal';
import { DeleteUserModal } from '@/components/settings/delete-user-modal';
import { DeleteImportLogsModal } from '@/components/settings/delete-import-logs-modal';
import { RestoreBackupModal } from '@/components/settings/restore-backup-modal';

const permissionLabels: Record<Permission, string> = {
  'dashboard.view': 'Visualizar painel',
  'records.view': 'Visualizar devolucoes',
  'records.manage': 'Gerenciar devolucoes',
  'import.view': 'Visualizar importacao',
  'import.manage': 'Gerenciar importacao',
  'export.view': 'Exportar e baixar backup',
  'settings.view': 'Visualizar dados e backup',
  'users.manage': 'Gerenciar usuarios e permissoes',
};

export default function SettingsPage() {
  const { hasPermission, user } = useAuth();
  const [logs, setLogs] = useState<ImportLog[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(true);
  const [loadingAudit, setLoadingAudit] = useState(false);
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [permissionList, setPermissionList] = useState<Permission[]>([]);
  const [modalState, setModalState] = useState<{ mode: 'create' | 'edit'; user?: AuthUser } | null>(null);
  const [deletingUser, setDeletingUser] = useState<AuthUser | null>(null);
  const [selectedLogIds, setSelectedLogIds] = useState<string[]>([]);
  const [deletingLogs, setDeletingLogs] = useState<ImportLog[] | null>(null);
  const [restoreFile, setRestoreFile] = useState<File | null>(null);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [confirmPassword, setConfirmPassword] = useState('');

  const canManageUsers = hasPermission('users.manage');
  const activeUsers = users.filter((listedUser) => listedUser.isActive).length;
  const adminUsers = users.filter((listedUser) => listedUser.role === 'admin').length;
  const allLogsSelected = logs.length > 0 && selectedLogIds.length === logs.length;
  const selectedLogs = logs.filter((log) => selectedLogIds.includes(log.id));

  const [activeTab, setActiveTab] = useState<'usuarios' | 'seguranca' | 'importacoes' | 'exportacao' | 'auditoria'>(
    canManageUsers ? 'usuarios' : 'exportacao',
  );

  useEffect(() => {
    refreshImportLogs().catch(() => {
      setLoadingLogs(false);
    });
  }, []);

  useEffect(() => {
    if (!canManageUsers) return;

    setLoadingUsers(true);
    setLoadingAudit(true);
    Promise.all([api.auth.users(), api.auth.permissions(), api.auth.auditLogs()])
      .then(([usersResponse, permissionsResponse, auditResponse]) => {
        setUsers(usersResponse);
        setPermissionList(permissionsResponse.available);
        setAuditLogs(auditResponse);
      })
      .finally(() => {
        setLoadingUsers(false);
        setLoadingAudit(false);
      });
  }, [canManageUsers]);

  async function handleDownload(type: 'excel' | 'json') {
    try {
      const result = type === 'excel' ? await api.export.downloadExcel() : await api.export.downloadJson();
      const url = URL.createObjectURL(result.blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = result.fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Falha no download');
    }
  }

  async function refreshUsers() {
    if (!canManageUsers) return;
    const [list, audit] = await Promise.all([api.auth.users(), api.auth.auditLogs()]);
    setUsers(list);
    setAuditLogs(audit);
  }

  async function refreshImportLogs() {
    setLoadingLogs(true);
    try {
      const nextLogs = await api.import.logs();
      setLogs(nextLogs);
      setSelectedLogIds((current) => current.filter((id) => nextLogs.some((log) => log.id === id)));
    } finally {
      setLoadingLogs(false);
    }
  }

  async function handleChangePassword(event: React.FormEvent) {
    event.preventDefault();

    if (newPassword !== confirmPassword) {
      toast.error('As senhas nao coincidem');
      return;
    }

    setSavingPassword(true);
    try {
      await api.auth.changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      toast.success('Senha atualizada');
      if (canManageUsers) {
        setAuditLogs(await api.auth.auditLogs());
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Falha ao trocar senha');
    } finally {
      setSavingPassword(false);
    }
  }

  function toggleLog(id: string) {
    setSelectedLogIds((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  }

  function toggleAllLogs() {
    setSelectedLogIds(allLogsSelected ? [] : logs.map((log) => log.id));
  }

  function openDeleteLogsModal() {
    if (selectedLogs.length === 0) {
      toast.error('Selecione ao menos um historico');
      return;
    }

    setDeletingLogs(selectedLogs);
  }

  function handleRestoreFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    if (!file) return;
    setRestoreFile(file);
    event.target.value = '';
  }

  return (
    <>
      <header className="mb-7 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-[10px] font-extrabold uppercase tracking-widest text-[#4459d9]">Portabilidade</p>
          <h1 className="mt-0.5 text-2xl -tracking-[0.45px]">Dados, backup e acesso</h1>
          <p className="mt-1 text-sm text-[#667085]">Tela reorganizada por blocos: exportacao, seguranca, importacoes e governanca de acesso.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canManageUsers && <TabButton label="Usuarios" active={activeTab === 'usuarios'} onClick={() => setActiveTab('usuarios')} />}
          <TabButton label="Seguranca" active={activeTab === 'seguranca'} onClick={() => setActiveTab('seguranca')} />
          <TabButton label="Importacoes" active={activeTab === 'importacoes'} onClick={() => setActiveTab('importacoes')} />
          <TabButton label="Exportacao" active={activeTab === 'exportacao'} onClick={() => setActiveTab('exportacao')} />
          {canManageUsers && <TabButton label="Auditoria" active={activeTab === 'auditoria'} onClick={() => setActiveTab('auditoria')} />}
        </div>
      </header>

      {activeTab === 'exportacao' && (
        <section id="exportacao" className="grid gap-4 xl:grid-cols-[minmax(0,1.3fr)_minmax(320px,0.7fr)]">
          <div className="rounded-[24px] border border-[#e5eaf2] bg-white p-5 shadow">
            <SectionHeading eyebrow="Exportacao" title="Saidas rapidas do sistema" description="Downloads principais concentrados em um bloco so, sem disputar espaco com seguranca e auditoria." />
            <div className="mt-5 grid gap-3 md:grid-cols-2">
              <ActionCard
                icon="XLS"
                title="Relatorio para Excel"
                description="Planilha operacional com dados e resumo consolidado."
                actionLabel="Exportar Excel"
                onAction={() => handleDownload('excel')}
                primary
              />
              <ActionCard
                icon="JSON"
                title="Backup local"
                description="Arquivo completo para restauracao futura ou conferencia tecnica."
                actionLabel="Baixar backup"
                onAction={() => handleDownload('json')}
              />
            </div>
            {canManageUsers && (
              <div className="mt-4 flex flex-wrap gap-3">
                <input id="restore-backup-input" type="file" accept=".json,application/json" onChange={handleRestoreFile} className="hidden" />
                <button
                  type="button"
                  onClick={() => document.getElementById('restore-backup-input')?.click()}
                  className="rounded-lg border border-[#d44848] bg-white px-4 py-2 text-sm font-bold text-[#d44848] hover:bg-[#fff5f5]"
                >
                  Restaurar backup
                </button>
              </div>
            )}
          </div>

          <div className="grid gap-3">
            <StatCard label="Importacoes registradas" value={String(logs.length)} hint="Historico recente disponivel" />
            <StatCard label="Usuario atual" value={user?.name || '-'} hint={`@${user?.username || '-'}`} />
            {canManageUsers && <StatCard label="Usuarios ativos" value={String(activeUsers)} hint={`${adminUsers} administrador(es)`} />}
          </div>
        </section>
      )}

      {activeTab === 'seguranca' && (
        <section id="seguranca" className="rounded-[24px] border border-[#e5eaf2] bg-white p-5 shadow">
          <SectionHeading eyebrow="Seguranca" title="Trocar senha" description="Bloco isolado para conta logada, sem misturar com exportacao nem cadastros administrativos." />
          <form onSubmit={handleChangePassword} className="mt-5 grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_220px]">
            <input type="password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} placeholder="Senha atual" className="rounded-xl border border-[#e5eaf2] px-3 py-3 text-sm outline-none focus:border-[#99a6f0]" />
            <input type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} placeholder="Nova senha" className="rounded-xl border border-[#e5eaf2] px-3 py-3 text-sm outline-none focus:border-[#99a6f0]" />
            <input type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Confirmar nova senha" className="rounded-xl border border-[#e5eaf2] px-3 py-3 text-sm outline-none focus:border-[#99a6f0]" />
            <button type="submit" disabled={savingPassword} className="rounded-xl bg-[#4459d9] px-4 py-3 text-sm font-bold text-white hover:bg-[#3448bd] disabled:opacity-50">
              {savingPassword ? 'Salvando...' : 'Atualizar senha'}
            </button>
          </form>
        </section>
      )}

      {activeTab === 'importacoes' && (
        <section id="importacoes" className="overflow-hidden rounded-[24px] border border-[#e5eaf2] bg-white shadow">
          <div className="flex items-center justify-between gap-3 border-b border-[#e5eaf2] px-5 py-4">
            <SectionHeading eyebrow="Historico" title="Importacoes recentes" description="Tabela dedicada so para carga de dados." compact />
            {canManageUsers && (
              <button
                onClick={openDeleteLogsModal}
                disabled={selectedLogIds.length === 0}
                className="rounded-lg bg-[#d44848] px-4 py-2 text-sm font-bold text-white hover:bg-[#b23636] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {selectedLogIds.length > 0 ? `Excluir selecionados (${selectedLogIds.length})` : 'Excluir selecionados'}
              </button>
            )}
          </div>
          {loadingLogs ? (
            <div className="px-5 py-8 text-sm text-[#667085]">Carregando historico...</div>
          ) : logs.length === 0 ? (
            <div className="px-5 py-8 text-sm text-[#667085]">Nenhuma importacao registrada ainda.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="bg-[#f8fafc] text-[10px] uppercase tracking-wider text-[#69738a]">
                    {canManageUsers && (
                      <th className="border-t border-[#e5eaf2] px-4 py-3 text-left">
                        <input type="checkbox" checked={allLogsSelected} onChange={toggleAllLogs} />
                      </th>
                    )}
                    {['Arquivo', 'Data', 'Total', 'Criados', 'Atualizados', 'Ignorados', 'Falhas'].map((header) => (
                      <th key={header} className="border-t border-[#e5eaf2] px-4 py-3 text-left">{header}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {logs.map((log) => (
                    <tr key={log.id} className="border-t border-[#e5eaf2] text-sm text-[#596274]">
                      {canManageUsers && (
                        <td className="px-4 py-3">
                          <input type="checkbox" checked={selectedLogIds.includes(log.id)} onChange={() => toggleLog(log.id)} />
                        </td>
                      )}
                      <td className="px-4 py-3 font-semibold text-[#1f2937]">{log.fileName}</td>
                      <td className="px-4 py-3">{formatDate(log.createdAt.slice(0, 10))}</td>
                      <td className="px-4 py-3">{log.total}</td>
                      <td className="px-4 py-3 text-[#158f63]">{log.created}</td>
                      <td className="px-4 py-3 text-[#4459d9]">{log.updated}</td>
                      <td className="px-4 py-3 text-[#b54708]">{log.ignored}</td>
                      <td className="px-4 py-3 text-[#d44848]">{log.failed}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {activeTab === 'usuarios' && canManageUsers && (
        <section id="usuarios" className="overflow-hidden rounded-[24px] border border-[#e5eaf2] bg-white shadow">
          <div className="flex items-center justify-between border-b border-[#e5eaf2] px-5 py-4">
            <SectionHeading eyebrow="Acesso" title="Usuarios e permissoes" description="Gestao administrativa separada da auditoria." compact />
            <button onClick={() => setModalState({ mode: 'create' })} className="rounded-lg bg-[#4459d9] px-4 py-2 text-sm font-bold text-white hover:bg-[#3448bd]">
              + Novo usuario
            </button>
          </div>

          {loadingUsers ? (
            <div className="px-5 py-8 text-sm text-[#667085]">Carregando usuarios...</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="bg-[#f8fafc] text-[10px] uppercase tracking-wider text-[#69738a]">
                    {['Nome', 'Usuario', 'Perfil', 'Status', 'Permissoes', 'Acoes'].map((header) => (
                      <th key={header} className="border-t border-[#e5eaf2] px-4 py-3 text-left">{header}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {users.map((listedUser) => (
                    <tr key={listedUser.id} className="border-t border-[#e5eaf2] text-sm text-[#596274]">
                      <td className="px-4 py-3 font-semibold text-[#1f2937]">{listedUser.name}</td>
                      <td className="px-4 py-3">@{listedUser.username}</td>
                      <td className="px-4 py-3">{listedUser.role === 'admin' ? 'Administrador' : 'Padrao'}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex rounded-full px-2 py-1 text-[10px] font-extrabold ${listedUser.isActive ? 'bg-[#e9f8f1] text-[#158f63]' : 'bg-[#fff0f0] text-[#d44848]'}`}>
                          {listedUser.isActive ? 'Ativo' : 'Inativo'}
                        </span>
                      </td>
                      <td className="max-w-[420px] px-4 py-3 text-xs text-[#667085]">
                        {listedUser.role === 'admin' ? 'Acesso total ao sistema' : listedUser.permissions.map((permission) => permissionLabels[permission]).join(', ')}
                      </td>
                      <td className="flex gap-2 px-4 py-3">
                        <button onClick={() => setModalState({ mode: 'edit', user: listedUser })} className="rounded-lg border border-[#d9dfeb] bg-white px-3 py-1.5 text-xs font-bold text-[#49526a] hover:bg-[#f9faff]">
                          Editar
                        </button>
                        {listedUser.id !== user?.id && (
                          <button onClick={() => setDeletingUser(listedUser)} className="rounded-lg border border-red-200 bg-red-50/50 px-3 py-1.5 text-xs font-bold text-[#d44848] hover:bg-red-50">
                            Excluir
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {activeTab === 'auditoria' && canManageUsers && (
        <section id="auditoria" className="overflow-hidden rounded-[24px] border border-[#e5eaf2] bg-white shadow">
          <div className="border-b border-[#e5eaf2] px-5 py-4">
            <SectionHeading eyebrow="Auditoria" title="Acoes recentes do sistema" description="Rastro administrativo separado para leitura rapida." compact />
          </div>
          {loadingAudit ? (
            <div className="px-5 py-8 text-sm text-[#667085]">Carregando auditoria...</div>
          ) : (
            <div className="max-h-[720px] overflow-auto">
              <table className="w-full border-collapse">
                <thead className="sticky top-0 z-10 bg-[#f8fafc]">
                  <tr className="text-[10px] uppercase tracking-wider text-[#69738a]">
                    {['Quando', 'Usuario', 'Acao', 'Alvo', 'Detalhes'].map((header) => (
                      <th key={header} className="border-t border-[#e5eaf2] px-4 py-3 text-left">{header}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {auditLogs.map((log) => (
                    <tr key={log.id} className="border-t border-[#e5eaf2] text-sm text-[#596274]">
                      <td className="px-4 py-3">{new Date(log.createdAt).toLocaleString('pt-BR')}</td>
                      <td className="px-4 py-3 font-semibold text-[#1f2937]">{log.actorName}</td>
                      <td className="px-4 py-3">{log.action}</td>
                      <td className="px-4 py-3">
                        {log.targetType}
                        {log.targetId ? ` · ${log.targetId}` : ''}
                      </td>
                      <td className="max-w-[460px] px-4 py-3 text-xs text-[#667085]">{formatAuditDetails(log.details)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {modalState && (
        <UserModal
          mode={modalState.mode}
          currentUser={modalState.user}
          availablePermissions={permissionList}
          currentAdminId={user?.id || ''}
          onClose={() => setModalState(null)}
          onSaved={async () => {
            setModalState(null);
            await refreshUsers();
          }}
        />
      )}
      {deletingUser && (
        <DeleteUserModal
          userToDelete={deletingUser}
          onClose={() => setDeletingUser(null)}
          onDeleted={async () => {
            setDeletingUser(null);
            await refreshUsers();
          }}
        />
      )}
      {deletingLogs && (
        <DeleteImportLogsModal
          logs={deletingLogs}
          onClose={() => setDeletingLogs(null)}
          onDeleted={async () => {
            setDeletingLogs(null);
            setSelectedLogIds([]);
            await refreshImportLogs();
          }}
        />
      )}
      {restoreFile && (
        <RestoreBackupModal
          file={restoreFile}
          onClose={() => setRestoreFile(null)}
          onRestored={async () => {
            setRestoreFile(null);
            await Promise.all([
              refreshImportLogs(),
              canManageUsers ? refreshUsers() : Promise.resolve(),
            ]);
          }}
        />
      )}
    </>
  );
}

function formatAuditDetails(value: string) {
  try {
    const parsed = JSON.parse(value) as Record<string, unknown>;
    return Object.entries(parsed)
      .map(([key, item]) => `${key}: ${Array.isArray(item) ? item.join(', ') : String(item)}`)
      .join(' | ');
  } catch {
    return value;
  }
}
