'use client';

import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { useAuth } from '@/components/auth-provider';
import { api, formatDate, formatMoney } from '@/lib/api';

const PLATFORM_OPTIONS = ['Shopee', 'Mercado Livre', 'Magalu'] as const;
const STORE_OPTIONS = ['Florence', 'ClickShop'] as const;

interface RecordItem {
  id: string;
  platform: string;
  store: string;
  orderId: string;
  orderValue: number;
  returnQuantity: number;
  product: string;
  status: string;
  reimbursement: number;
  receivedDate: string | null;
}

export default function RecordsPage() {
  const { hasPermission } = useAuth();
  const [records, setRecords] = useState<RecordItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [reimbursementTotal, setReimbursementTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [storeFilter, setStoreFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [statusOptions, setStatusOptions] = useState<string[]>([]);
  const [storeOptions, setStoreOptions] = useState<string[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [confirmState, setConfirmState] = useState<{ ids: string[]; title: string; message: string } | null>(null);

  const loadRecords = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await api.records.list({ page, pageSize: 12, search, status: statusFilter, store: storeFilter });
      setRecords(result.data);
      setTotal(result.total);
      setTotalPages(result.totalPages);
      setReimbursementTotal(result.reimbursementTotal);
      setStatusOptions(result.statusOptions);
      setStoreOptions(Array.from(new Set(result.data.map((record) => record.store).filter(Boolean))).sort((a, b) => a.localeCompare(b)));
      setSelectedIds([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar');
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter, storeFilter]);

  useEffect(() => {
    loadRecords();
  }, [loadRecords]);

  async function confirmDelete(ids: string[]) {
    try {
      if (ids.length === 1) {
        await api.records.delete(ids[0]);
        toast.success('Registro removido');
      } else {
        await api.records.bulkDelete(ids);
        toast.success(`${ids.length} registros removidos`);
      }
      setConfirmState(null);
      loadRecords();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao excluir');
    }
  }

  const allSelected = records.length > 0 && selectedIds.length === records.length;
  const canManageRecords = hasPermission('records.manage');
  const reimbursementHint = statusFilter
    ? `${total} ${total === 1 ? 'registro' : 'registros'} com esse status`
    : `${total} ${total === 1 ? 'registro encontrado' : 'registros encontrados'}`;

  return (
    <>
      <header className="mb-7 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:gap-4">
            <div className="min-w-[260px] rounded-2xl border border-[#e5eaf2] bg-white px-4 py-3 shadow-sm">
              <strong className="block text-2xl font-black leading-none text-[#1f2937]">{formatMoney(reimbursementTotal)}</strong>
              <small className="mt-1 block text-[11px] text-[#64748b] font-medium">{reimbursementHint}</small>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {canManageRecords && selectedIds.length > 0 && (
            <button
              onClick={() =>
                setConfirmState({
                  ids: selectedIds,
                  title: 'Excluir registros selecionados',
                  message: `Esta acao vai remover ${selectedIds.length} registro(s). Nao podera ser desfeita.`,
                })
              }
              className="rounded-lg bg-[#e45757] px-4 py-2.5 text-sm font-bold text-white"
            >
              Excluir selecionados ({selectedIds.length})
            </button>
          )}
          {canManageRecords && (
            <button
              onClick={() => {
                setEditingId(null);
                setModalOpen(true);
              }}
              className="rounded-lg bg-[#4459d9] px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#3448bd]"
            >
              + Novo registro
            </button>
          )}
        </div>
      </header>

      <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-[minmax(230px,1.6fr)_minmax(180px,0.8fr)_minmax(140px,0.7fr)_auto]">
        <div className="flex h-10 items-center gap-1.5 rounded-lg border border-[#e5eaf2] bg-white px-2.5 text-[#667085] md:col-span-2 xl:col-span-1">
          <span>⌕</span>
          <input
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            type="search"
            placeholder="Buscar pedido, produto ou loja"
            className="flex-1 border-0 bg-transparent text-sm outline-0"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(event) => {
            setStatusFilter(event.target.value);
            setPage(1);
          }}
          className="h-10 rounded-lg border border-[#e5eaf2] bg-white px-2.5 text-sm"
        >
          <option value="">Todos os status</option>
          {statusOptions.map((status) => (
            <option key={status} value={status}>
              {status}
            </option>
          ))}
        </select>
        <select
          value={storeFilter}
          onChange={(event) => {
            setStoreFilter(event.target.value);
            setPage(1);
          }}
          className="h-10 rounded-lg border border-[#e5eaf2] bg-white px-2.5 text-sm"
        >
          <option value="">Todas as lojas</option>
          {storeOptions.map((store) => (
            <option key={store} value={store}>
              {store}
            </option>
          ))}
        </select>
        <button
          onClick={() => {
            setSearch('');
            setStatusFilter('');
            setStoreFilter('');
            setPage(1);
          }}
          className="h-10 rounded-lg border border-[#e5eaf2] bg-white px-3.5 text-sm font-bold text-[#49526a] hover:border-[#ccd4e4] hover:bg-[#f9faff]"
        >
          Limpar filtros
        </button>
      </div>

      <div className="mt-5 overflow-hidden rounded-xl border border-[#e5eaf2] bg-white shadow">
        <div className="flex flex-col gap-3 border-b border-[#e5eaf2] px-4 py-3 text-xs text-[#667085] sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <span>
              {total} {total === 1 ? 'registro' : 'registros'}
            </span>
            <span>Dados salvos no banco</span>
          </div>
          <div className="flex items-center justify-between gap-3 sm:justify-end">
            <span>
              Pagina {page} de {totalPages}
            </span>
            <div className="flex gap-2">
              <button
                disabled={page <= 1}
                onClick={() => setPage((value) => Math.max(1, value - 1))}
                className="rounded-lg border border-[#e5eaf2] bg-white px-3 py-1.5 text-[#49526a] hover:border-[#ccd4e4] hover:bg-[#f9faff] disabled:cursor-not-allowed disabled:opacity-50"
              >
                Anterior
              </button>
              <button
                disabled={page >= totalPages}
                onClick={() => setPage((value) => value + 1)}
                className="rounded-lg border border-[#e5eaf2] bg-white px-3 py-1.5 text-[#49526a] hover:border-[#ccd4e4] hover:bg-[#f9faff] disabled:cursor-not-allowed disabled:opacity-50"
              >
                Proxima
              </button>
            </div>
          </div>
        </div>

        {error && <div className="bg-red-50 p-4 text-sm text-red-600">{error}</div>}

        {!error && (
          <>
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="bg-[#f8fafc] text-[10px] uppercase tracking-wider text-[#69738a]">
                    <th className="border-t border-[#e5eaf2] px-3 py-2.5 text-left">
                      <input
                        type="checkbox"
                        checked={allSelected}
                        disabled={!canManageRecords}
                        onChange={() => setSelectedIds(allSelected ? [] : records.map((record) => record.id))}
                      />
                    </th>
                    {['Plataforma', 'Loja', 'Data de criacao', 'Produto', 'ID do pedido', 'Preco un.', 'Qtd.', 'Reembolso', 'Status'].map((header) => (
                      <th key={header} className="border-t border-[#e5eaf2] px-3 py-2.5 text-left">
                        {header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={10} className="py-10 text-center text-sm text-[#667085]">
                        Carregando...
                      </td>
                    </tr>
                  ) : records.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="py-10 text-center text-sm text-[#667085]">
                        Nenhum registro encontrado
                      </td>
                    </tr>
                  ) : (
                    records.map((record) => (
                      <tr
                        key={record.id}
                        className={`border-t border-[#e5eaf2] text-xs text-[#596274] hover:bg-gray-50 ${canManageRecords ? 'cursor-pointer' : ''}`}
                        onClick={() => {
                          if (!canManageRecords) return;
                          setEditingId(record.id);
                          setModalOpen(true);
                        }}
                      >
                        <td className="px-3 py-2.5" onClick={(event) => event.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(record.id)}
                            disabled={!canManageRecords}
                            onChange={() =>
                              setSelectedIds((ids) =>
                                ids.includes(record.id) ? ids.filter((id) => id !== record.id) : [...ids, record.id],
                              )
                            }
                          />
                        </td>
                        <td className="px-3 py-2.5">{record.platform || 'Sem plataforma'}</td>
                        <td className="px-3 py-2.5">{record.store || 'Sem loja'}</td>
                        <td className="px-3 py-2.5">{formatDate(record.receivedDate)}</td>
                        <td className="max-w-[320px] truncate px-3 py-2.5">{record.product || 'Sem produto'}</td>
                        <td className="px-3 py-2.5">
                          <strong className="text-[#1f2937]">{record.orderId}</strong>
                        </td>
                        <td className="px-3 py-2.5">
                          <strong className="text-[#1f2937]">{formatMoney(record.orderValue)}</strong>
                        </td>
                        <td className="px-3 py-2.5">{record.returnQuantity}</td>
                        <td className="px-3 py-2.5">
                          <strong className="text-[#1f2937]">{formatMoney(record.reimbursement)}</strong>
                        </td>
                        <td className="px-3 py-2.5">
                          <StatusBadge status={record.status} />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="grid gap-3 p-3 lg:hidden">
              {loading ? (
                <div className="rounded-xl border border-[#e5eaf2] bg-[#fafbff] px-4 py-8 text-center text-sm text-[#667085]">Carregando...</div>
              ) : records.length === 0 ? (
                <div className="rounded-xl border border-[#e5eaf2] bg-[#fafbff] px-4 py-8 text-center text-sm text-[#667085]">Nenhum registro encontrado</div>
              ) : (
                records.map((record) => {
                  const checked = selectedIds.includes(record.id);
                  return (
                    <article
                      key={record.id}
                      className="cursor-pointer rounded-2xl border border-[#e5eaf2] bg-white p-4 shadow-sm"
                      onClick={() => {
                        if (!canManageRecords) return;
                        setEditingId(record.id);
                        setModalOpen(true);
                      }}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <label className="flex items-start gap-3" onClick={(event) => event.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={!canManageRecords}
                            onChange={() =>
                              setSelectedIds((ids) =>
                                ids.includes(record.id) ? ids.filter((id) => id !== record.id) : [...ids, record.id],
                              )
                            }
                            className="mt-1"
                          />
                          <div>
                            <strong className="block text-sm text-[#1f2937]">{record.orderId}</strong>
                            <span className="mt-1 block text-xs text-[#667085]">{record.product || 'Sem produto'}</span>
                          </div>
                        </label>
                        <StatusBadge status={record.status} />
                      </div>

                      <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                        <InfoItem label="Plataforma" value={record.platform || 'Sem plataforma'} />
                        <InfoItem label="Loja" value={record.store || 'Sem loja'} />
                        <InfoItem label="Data" value={formatDate(record.receivedDate)} />
                        <InfoItem label="Qtd." value={String(record.returnQuantity)} />
                        <InfoItem label="Preco un." value={formatMoney(record.orderValue)} />
                        <InfoItem label="Reembolso" value={formatMoney(record.reimbursement)} />
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          </>
        )}
      </div>

      {canManageRecords && modalOpen && (
        <RecordModal
          recordId={editingId}
          onClose={() => setModalOpen(false)}
          onSaved={() => {
            setModalOpen(false);
            loadRecords();
          }}
        />
      )}
      {confirmState && (
        <ConfirmDialog
          title={confirmState.title}
          message={confirmState.message}
          onCancel={() => setConfirmState(null)}
          onConfirm={() => confirmDelete(confirmState.ids)}
        />
      )}
    </>
  );
}

function InfoItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-[#f8fafc] px-3 py-2">
      <span className="block text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#7a8499]">{label}</span>
      <strong className="mt-1 block text-sm text-[#1f2937]">{value}</strong>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const lower = status.toLowerCase();
  const cls = lower.includes('aprov')
    ? 'bg-[#e9f8f1] text-[#158f63]'
    : lower.includes('rejeit') || lower.includes('cancelad')
      ? 'bg-[#fff0f0] text-[#d44848]'
      : 'bg-[#fff7df] text-[#c88716]';

  return <span className={`inline-flex items-center rounded-full px-2 py-1 text-[10px] font-extrabold ${cls}`}>{status}</span>;
}

function ConfirmDialog({
  title,
  message,
  onCancel,
  onConfirm,
}: {
  title: string;
  message: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  return (
    <div className="fixed inset-0 z-[95] grid place-items-center bg-black/40 p-4" onClick={(event) => event.target === event.currentTarget && onCancel()}>
      <div className="w-full max-w-md rounded-2xl bg-white shadow-[0_24px_70px_rgba(5,12,35,0.22)]">
        <div className="border-b border-[#e5eaf2] px-5 py-4">
          <p className="text-[10px] font-extrabold uppercase tracking-widest text-[#e45757]">Confirmacao</p>
          <h2 className="mt-1 text-lg">{title}</h2>
        </div>
        <div className="px-5 py-4 text-sm text-[#667085]">{message}</div>
        <div className="flex justify-end gap-2 border-t border-[#e5eaf2] px-5 py-4">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-[#e5eaf2] bg-white px-3.5 py-2 text-sm font-bold text-[#49526a] hover:border-[#ccd4e4] hover:bg-[#f9faff]"
          >
            Cancelar
          </button>
          <button type="button" onClick={onConfirm} className="rounded-lg bg-[#e45757] px-3.5 py-2 text-sm font-bold text-white hover:bg-[#d44848]">
            Excluir
          </button>
        </div>
      </div>
    </div>
  );
}

function RecordModal({ recordId, onClose, onSaved }: { recordId: string | null; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({
    platform: '',
    store: '',
    orderId: '',
    orderValue: 0,
    returnQuantity: 1,
    product: '',
    status: '',
    reimbursement: 0,
    receivedDate: '',
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  useEffect(() => {
    if (!recordId) {
      setForm({
        platform: '',
        store: '',
        orderId: '',
        orderValue: 0,
        returnQuantity: 1,
        product: '',
        status: '',
        reimbursement: 0,
        receivedDate: '',
      });
      return;
    }

    api.records.getById(recordId).then((record) =>
      setForm({
        platform: record.platform || '',
        store: record.store || '',
        orderId: record.orderId,
        orderValue: record.orderValue,
        returnQuantity: record.returnQuantity,
        product: record.product,
        status: record.status,
        reimbursement: record.reimbursement,
        receivedDate: record.receivedDate || '',
      }),
    );
  }, [recordId]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      if (recordId) {
        await api.records.update(recordId, form);
      } else {
        await api.records.create(form);
      }
      toast.success(recordId ? 'Registro atualizado' : 'Registro criado');
      onSaved();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao salvar');
    } finally {
      setSaving(false);
    }
  }

  const field = (
    label: string,
    key: string,
    opts?: { required?: boolean; type?: string; placeholder?: string; span?: boolean },
  ) => (
    <label className={`grid gap-1.5 text-[11px] font-bold text-[#596274] ${opts?.span ? 'sm:col-span-2' : ''}`}>
      {label} {opts?.required ? '*' : ''}
      <input
        required={opts?.required}
        type={opts?.type || 'text'}
        min={opts?.type === 'number' ? '0' : undefined}
        step={opts?.type === 'number' ? '0.01' : undefined}
        value={(form as Record<string, unknown>)[key] as string | number}
        onChange={(event) =>
          setForm({
            ...form,
            [key]: opts?.type === 'number' ? Number(event.target.value.replace(',', '.')) || 0 : event.target.value,
          })
        }
        placeholder={opts?.placeholder}
        className="w-full rounded-lg border border-[#e5eaf2] p-2.5 text-sm outline-none focus:border-[#99a6f0] focus:shadow-[0_0_0_3px_rgba(68,89,217,0.1)]"
      />
    </label>
  );

  const selectField = (label: string, key: 'platform' | 'store', options: readonly string[]) => (
    <label className="grid gap-1.5 text-[11px] font-bold text-[#596274]">
      {label} *
      <select
        required
        value={form[key]}
        onChange={(event) => setForm({ ...form, [key]: event.target.value })}
        className="w-full rounded-lg border border-[#e5eaf2] bg-white p-2.5 text-sm outline-none focus:border-[#99a6f0] focus:shadow-[0_0_0_3px_rgba(68,89,217,0.1)]"
      >
        <option value="">Selecione</option>
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <div className="fixed inset-0 z-[90] grid place-items-center bg-black/40 p-4 sm:p-5" onClick={(event) => event.target === event.currentTarget && onClose()}>
      <div className="max-h-[calc(100vh-32px)] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-[0_24px_70px_rgba(5,12,35,0.22)]">
        <div className="flex items-center justify-between border-b border-[#e5eaf2] px-5 py-4">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-widest text-[#4459d9]">Ajuste antes de salvar</p>
            <h2 className="mt-0.5 text-lg">{recordId ? 'Editar registro' : 'Novo registro'}</h2>
          </div>
          <button onClick={onClose} className="grid h-8 w-8 place-items-center rounded-lg border border-[#e5eaf2] bg-white text-xl text-[#68738b] hover:text-[#4459d9]">
            &times;
          </button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="grid gap-3 px-5 py-4 sm:grid-cols-2">
            {field('ID do pedido', 'orderId', { required: true })}
            {selectField('Plataforma', 'platform', PLATFORM_OPTIONS)}
            {selectField('Loja', 'store', STORE_OPTIONS)}
            {field('Data de criacao', 'receivedDate', { type: 'date' })}
            {field('Produto', 'product', { required: true, placeholder: 'Ex.: Espelho Roma 70x50...', span: true })}
            {field('Preco un.', 'orderValue', { required: true, type: 'number', placeholder: '0,00' })}
            {field('Qtd.', 'returnQuantity', { type: 'number' })}
            {field('Reembolso', 'reimbursement', { type: 'number', placeholder: '0,00' })}
            {field('Status', 'status', { required: true, placeholder: 'Ex.: Em devolucao', span: true })}
          </div>
          <div className="flex justify-end gap-2 border-t border-[#e5eaf2] px-5 py-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#e5eaf2] bg-white px-3.5 py-2 text-sm font-bold text-[#49526a] hover:border-[#ccd4e4] hover:bg-[#f9faff]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[#4459d9] px-3.5 py-2 text-sm font-bold text-white transition-colors hover:bg-[#3448bd] disabled:opacity-50"
            >
              {saving ? 'Salvando...' : 'Salvar registro'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
