'use client';

import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { api, type ImportPreview, type RecordData } from '@/lib/api';

type DraftIssueMap = Record<string, string[]>;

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

function normalizePreviewRecord(record: RecordData): RecordData {
  return {
    ...record,
    platform: record.platform || '',
    store: record.store || '',
    receivedDate: record.receivedDate || '',
    status: record.status || '',
    product: record.product || '',
  };
}

function trimText(value: string) {
  return value.trim();
}

function buildIssues(rows: RecordData[], allowDuplicateIds: boolean): DraftIssueMap {
  const orderCount = new Map<string, number>();

  for (const row of rows) {
    const key = trimText(row.orderId).toUpperCase();
    if (!key) continue;
    orderCount.set(key, (orderCount.get(key) || 0) + 1);
  }

  return rows.reduce<DraftIssueMap>((acc, row) => {
    const issues: string[] = [];

    if (!trimText(row.platform)) issues.push('Plataforma obrigatória');
    if (!trimText(row.store)) issues.push('Loja obrigatória');
    if (!trimText(row.orderId)) issues.push('ID do pedido obrigatório');
    if (!trimText(row.product)) issues.push('Produto obrigatório');
    if (row.returnQuantity <= 0) issues.push('Quantidade deve ser maior que zero');
    if (row.orderValue < 0) issues.push('Preço não pode ser negativo');
    if (row.reimbursement < 0) issues.push('Reembolso não pode ser negativo');

    const duplicateKey = trimText(row.orderId).toUpperCase();
    if (!allowDuplicateIds && duplicateKey && (orderCount.get(duplicateKey) || 0) > 1) {
      issues.push('ID duplicado no arquivo');
    }

    acc[row.id] = issues;
    return acc;
  }, {});
}

export default function ImportPage() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [draftRows, setDraftRows] = useState<RecordData[]>([]);
  const [selectedRows, setSelectedRows] = useState<string[]>([]);
  const [bulkPlatform, setBulkPlatform] = useState('');
  const [bulkStore, setBulkStore] = useState('');
  const [allowDuplicateIds, setAllowDuplicateIds] = useState(false);
  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState(false);

  const allSelected = useMemo(
    () => draftRows.length > 0 && selectedRows.length === draftRows.length,
    [draftRows.length, selectedRows.length],
  );
  const issuesByRow = useMemo(() => buildIssues(draftRows, allowDuplicateIds), [draftRows, allowDuplicateIds]);
  const invalidRows = useMemo(
    () => draftRows.filter((row) => (issuesByRow[row.id] || []).length > 0).map((row) => row.id),
    [draftRows, issuesByRow],
  );
  const invalidCount = invalidRows.length;
  const duplicateRows = useMemo(
    () => draftRows.filter((row) => (issuesByRow[row.id] || []).includes('ID duplicado no arquivo')),
    [draftRows, issuesByRow],
  );
  const duplicateIdCount = useMemo(
    () => new Set(duplicateRows.map((row) => trimText(row.orderId).toUpperCase()).filter(Boolean)).size,
    [duplicateRows],
  );

  useEffect(() => {
    if (!preview) return;

    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [preview]);

  async function handlePreview() {
    if (!file) {
      toast.error('Selecione um arquivo de dados');
      return;
    }

    setLoading(true);
    try {
      const contentBase64 = await fileToBase64(file);
      const result = await api.import.preview(file.name, contentBase64);
      const rows = result.records.map((record, index) =>
        normalizePreviewRecord({ ...record, id: record.id || `preview-${index}` }),
      );
      setPreview(result);
      setDraftRows(rows);
      setSelectedRows([]);
      setAllowDuplicateIds(false);
      toast.success(`Preview: ${result.total} registros`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Falha ao ler arquivo');
    } finally {
      setLoading(false);
    }
  }

  async function importRows(rowsToImport: RecordData[], mode: 'all' | 'selected') {
    if (!file || rowsToImport.length === 0) {
      toast.error(mode === 'selected' ? 'Selecione ao menos uma linha' : 'Nenhum preview para importar');
      return;
    }

    const rowsWithIssues = rowsToImport.filter((row) => (issuesByRow[row.id] || []).length > 0);
    if (rowsWithIssues.length > 0) {
      toast.error(
        `Corrija ${rowsWithIssues.length} ${rowsWithIssues.length === 1 ? 'linha pendente' : 'linhas pendentes'} antes de importar`,
      );
      return;
    }

    setImporting(true);
    try {
      const result = await api.import.commitReviewed(file.name, rowsToImport);
      setPreview(result);
      setDraftRows(
        result.records.map((record, index) => normalizePreviewRecord({ ...record, id: record.id || `preview-${index}` })),
      );
      setSelectedRows([]);
      toast.success(`Criados: ${result.created} | Atualizados: ${result.updated} | Ignorados: ${result.ignored} | Falhas: ${result.failed}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Falha ao importar');
    } finally {
      setImporting(false);
    }
  }

  async function handleImportReviewed() {
    const rowsToImport =
      selectedRows.length > 0 ? draftRows.filter((row) => selectedRows.includes(row.id)) : draftRows;
    await importRows(rowsToImport, selectedRows.length > 0 ? 'selected' : 'all');
  }

  function updateDraftRow(id: string, field: keyof RecordData, value: string) {
    setDraftRows((rows) =>
      rows.map((row) => {
        if (row.id !== id) return row;
        if (field === 'orderValue' || field === 'reimbursement' || field === 'returnQuantity') {
          return { ...row, [field]: Number(value.replace(',', '.')) || 0 };
        }
        return { ...row, [field]: value };
      }),
    );
  }

  function toggleRow(id: string) {
    setSelectedRows((rows) => (rows.includes(id) ? rows.filter((rowId) => rowId !== id) : [...rows, id]));
  }

  function toggleAllRows() {
    setSelectedRows(allSelected ? [] : draftRows.map((row) => row.id));
  }

  function selectPendingRows() {
    if (invalidRows.length === 0) {
      toast.success('Nenhuma linha pendente');
      return;
    }
    setSelectedRows(invalidRows);
  }

  function fillSelected() {
    if (selectedRows.length === 0) {
      toast.error('Selecione linhas');
      return;
    }

    if (!bulkPlatform && !bulkStore) {
      toast.error('Selecione loja ou plataforma para aplicar');
      return;
    }

    setDraftRows((rows) =>
      rows.map((row) =>
        selectedRows.includes(row.id)
          ? {
              ...row,
              platform: bulkPlatform || row.platform,
              store: bulkStore || row.store,
            }
          : row,
      ),
    );
  }

  function deleteSelected() {
    if (selectedRows.length === 0) {
      toast.error('Selecione linhas');
      return;
    }

    setDraftRows((rows) => rows.filter((row) => !selectedRows.includes(row.id)));
    setSelectedRows([]);
  }

  return (
    <>
      <header className="mb-7">
        <div>
          <p className="text-[10px] font-extrabold uppercase tracking-widest text-[#4459d9]">Importação</p>
          <h1 className="mt-0.5 text-2xl -tracking-[0.45px]">Importar registros</h1>
          <p className="mt-1 text-sm text-[#667085]">Adicione múltiplos registros de devoluções carregando planilhas operacionais ou arquivos locais.</p>
        </div>
      </header>

      <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
        {/* Upload Container */}
        <div className="rounded-[24px] border border-[#e5eaf2] bg-white p-6 shadow">
          <h2 className="text-base font-bold text-[#1f2937] mb-4">Upload de arquivo</h2>
          
          <div 
            onClick={() => document.getElementById('file-input')?.click()}
            className={`border-2 border-dashed rounded-[20px] p-10 text-center cursor-pointer transition-all flex flex-col items-center justify-center ${
              file 
                ? 'border-[#0f9f6e] bg-[#eefaf3]/20' 
                : 'border-[#d9dfeb] bg-[#fbfcff] hover:border-[#4459d9] hover:bg-[#edf0ff]/20'
            }`}
          >
            <input
              id="file-input"
              type="file"
              accept=".xls,.xlsx,.json,.js,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/json,text/javascript"
              onChange={(event) => {
                setFile(event.target.files?.[0] ?? null);
                setPreview(null);
                setDraftRows([]);
                setSelectedRows([]);
              }}
              className="hidden"
            />
            
            {file ? (
              <div className="flex flex-col items-center">
                <div className="grid h-14 w-14 place-items-center rounded-2xl bg-[#e9f8f1] text-[#0f9f6e] text-2xl font-bold mb-4 shadow-[0_8px_20px_rgba(15,159,110,0.15)]">
                  ✓
                </div>
                <strong className="block text-sm text-[#1f2937] max-w-[280px] truncate">{file.name}</strong>
                <span className="block mt-1 text-xs text-[#667085]">{(file.size / 1024).toFixed(1)} KB</span>
                <button 
                  type="button" 
                  onClick={(e) => {
                    e.stopPropagation();
                    setFile(null);
                  }}
                  className="mt-4 text-xs font-bold text-[#d44848] hover:underline"
                >
                  Remover arquivo
                </button>
              </div>
            ) : (
              <div className="flex flex-col items-center">
                <div className="grid h-14 w-14 place-items-center rounded-2xl bg-[#edf0ff] text-[#4459d9] text-xl font-bold mb-4 shadow-[0_8px_20px_rgba(68,89,217,0.1)]">
                  ↑
                </div>
                <strong className="block text-sm text-[#314163]">Arraste e solte seu arquivo aqui</strong>
                <span className="block mt-1 text-xs text-[#667085]">ou clique para buscar no computador</span>
                <span className="block mt-4 text-[10px] font-extrabold uppercase tracking-wider text-[#99a6f0]">Excel (.xlsx, .xls) ou JSON</span>
              </div>
            )}
          </div>

          <div className="mt-5 flex justify-end">
            <button
              onClick={handlePreview}
              disabled={loading || importing || !file}
              className="h-11 rounded-xl bg-[#4459d9] px-6 text-sm font-bold text-white hover:bg-[#3448bd] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {loading ? 'Processando arquivo...' : 'Gerar Preview e Iniciar Revisão'}
            </button>
          </div>
        </div>

        {/* Instructions Container */}
        <div className="rounded-[24px] border border-[#e5eaf2] bg-[#fcfdff] p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-bold text-[#1f2937] mb-2">Estrutura esperada</h2>
            <p className="text-xs text-[#667085] mb-5">Para garantir o processamento correto, sua planilha deve conter as seguintes colunas:</p>
            
            <div className="overflow-x-auto rounded-xl border border-[#e5eaf2] bg-white">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="bg-[#f8fafc] text-[10px] font-bold uppercase tracking-wider text-[#69738a] border-b border-[#e5eaf2]">
                    <th className="px-3 py-2.5">ID do Pedido</th>
                    <th className="px-3 py-2.5">Plataforma</th>
                    <th className="px-3 py-2.5">Loja</th>
                    <th className="px-3 py-2.5">Valor</th>
                    <th className="px-3 py-2.5">Qtd</th>
                    <th className="px-3 py-2.5">Produto</th>
                  </tr>
                </thead>
                <tbody>
                  {[1, 2, 3].map((rowIdx) => (
                    <tr key={rowIdx} className="border-b border-[#e5eaf2]/60 last:border-0 animate-pulse">
                      <td className="px-3 py-3">
                        <div className="h-3 w-16 bg-[#e2e8f0] rounded"></div>
                      </td>
                      <td className="px-3 py-3">
                        <div className="h-3 w-14 bg-[#e2e8f0] rounded"></div>
                      </td>
                      <td className="px-3 py-3">
                        <div className="h-3 w-12 bg-[#e2e8f0] rounded"></div>
                      </td>
                      <td className="px-3 py-3">
                        <div className="h-3 w-10 bg-[#e2e8f0] rounded"></div>
                      </td>
                      <td className="px-3 py-3">
                        <div className="h-3 w-6 bg-[#e2e8f0] rounded"></div>
                      </td>
                      <td className="px-3 py-3">
                        <div className="h-3 w-20 bg-[#e2e8f0] rounded"></div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          
          <div className="mt-5 text-[11px] text-[#667085] leading-relaxed border-t border-[#e5eaf2]/60 pt-4">
            * Certifique-se de que os cabeçalhos da sua planilha coincidam com estes nomes. Arquivos em branco ou formatos diferentes podem falhar no processamento do preview.
          </div>
        </div>
      </div>

      {preview && (
        <div className="fixed inset-0 z-[80] overflow-hidden bg-black/30">
          <div className="flex h-full w-full flex-col overflow-hidden bg-white shadow-[0_24px_70px_rgba(5,12,35,0.22)]">
            <div className="flex flex-col gap-4 border-b border-[#e5eaf2] px-5 py-5 sm:px-8 sm:py-6 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-widest text-[#4459d9]">Revisão antes de importar</p>
                <h2 className="mt-1 text-[20px] font-bold">{draftRows.length} linhas identificadas</h2>
                <p className="mt-2 text-sm text-[#667085]">
                  {invalidCount > 0 ? `${invalidCount} linha(s) ainda precisam de ajuste.` : 'Todas as linhas estão prontas para importar.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div
                  className={`max-w-[360px] rounded-lg border px-3 py-2 text-xs ${
                    duplicateRows.length > 0
                      ? 'border-[#f3d6d6] bg-[#fff8f8] text-[#b54747]'
                      : 'border-[#d8e9e0] bg-[#f7fbf8] text-[#2f8a63]'
                  }`}
                >
                  {duplicateRows.length > 0
                    ? `${duplicateRows.length} linha(s) com ${duplicateIdCount} ID(s) duplicado(s). Ajuste IDs repetidos ou marque "Permitir IDs duplicados".`
                    : 'Tudo OK. Nenhum ID duplicado identificado.'}
                </div>
                <button
                  onClick={() => {
                    setPreview(null);
                    setDraftRows([]);
                    setSelectedRows([]);
                  }}
                  className="rounded-lg border border-[#d9dfeb] bg-white px-4 py-2 text-sm font-bold text-[#49526a]"
                >
                  Sair
                </button>
                <button
                  onClick={handleImportReviewed}
                  disabled={importing}
                  className="rounded-lg bg-[#5163e6] px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
                >
                  {importing
                    ? 'Importando...'
                    : selectedRows.length > 0
                      ? `Importar revisados (${selectedRows.length})`
                      : 'Importar revisados'}
                </button>
              </div>
            </div>

            <div className="border-b border-[#e5eaf2] px-5 py-5 sm:px-8">
              <p className="mb-4 text-sm text-[#667085]">{file?.name} pronta para revisão. Campos destacados precisam de ajuste antes de importar.</p>

              <div className="flex flex-wrap items-end gap-3">
                <label className="grid gap-2 text-xs font-bold text-[#596274]">
                  Plataforma para aplicar
                  <select
                    value={bulkPlatform}
                    onChange={(event) => setBulkPlatform(event.target.value)}
                    className="w-[220px] rounded-lg border border-[#e5eaf2] bg-white px-3 py-2.5 text-sm"
                  >
                    <option value="">Selecione</option>
                    <option value="Shopee">Shopee</option>
                    <option value="Mercado Livre">Mercado Livre</option>
                    <option value="Magalu">Magalu</option>
                  </select>
                </label>
                <label className="grid gap-2 text-xs font-bold text-[#596274]">
                  Loja para aplicar
                  <select
                    value={bulkStore}
                    onChange={(event) => setBulkStore(event.target.value)}
                    className="w-[260px] rounded-lg border border-[#e5eaf2] bg-white px-3 py-2.5 text-sm"
                  >
                    <option value="">Selecione</option>
                    <option value="Florence">Florence</option>
                    <option value="ClickShop">ClickShop</option>
                  </select>
                </label>
                <label className="flex h-11 items-center gap-2 rounded-lg border border-[#d9dfeb] bg-white px-3 text-sm font-bold text-[#49526a]">
                  <input type="checkbox" checked={allowDuplicateIds} onChange={(event) => setAllowDuplicateIds(event.target.checked)} />
                  Permitir IDs duplicados
                </label>
                <button onClick={fillSelected} className="h-11 rounded-lg border border-[#d9dfeb] bg-white px-4 text-sm font-bold text-[#49526a]">
                  Preencher selecionadas
                </button>
                <button onClick={selectPendingRows} className="h-11 rounded-lg border border-[#d9dfeb] bg-white px-4 text-sm font-bold text-[#49526a]">
                  Selecionar pendentes
                </button>
                <button onClick={deleteSelected} className="h-11 rounded-lg bg-[#e45757] px-4 text-sm font-bold text-white">
                  Excluir linhas selecionadas
                </button>
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-x-auto overflow-y-auto">
              <table className="w-full border-collapse">
                <thead className="sticky top-0 z-10 bg-[#f8fafc]">
                  <tr className="text-[10px] uppercase tracking-wider text-[#69738a]">
                    <th className="w-10 px-4 py-3 text-left">
                      <input type="checkbox" checked={allSelected} onChange={toggleAllRows} />
                    </th>
                    {['Plataforma', 'Loja', 'Data de criação', 'ID do pedido', 'Preço un.', 'Qtd.', 'Status', 'Reembolso', 'Produto', 'Avisos'].map((header) => (
                      <th key={header} className="px-4 py-3 text-left">
                        {header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {draftRows.map((row) => {
                    const issues = issuesByRow[row.id] || [];
                    const hasIssues = issues.length > 0;
                    const missingPlatform = !trimText(row.platform);
                    const missingStore = !trimText(row.store);
                    const duplicateIssue = issues.includes('ID duplicado no arquivo');
                    const missingOrderId = !trimText(row.orderId) || duplicateIssue;
                    const missingProduct = !trimText(row.product);
                    const invalidQuantity = row.returnQuantity <= 0;
                    const invalidOrderValue = row.orderValue < 0;
                    const invalidReimbursement = row.reimbursement < 0;

                    return (
                      <tr key={row.id} className={`border-t border-[#e5eaf2] text-sm text-[#596274] ${hasIssues ? 'bg-[#fffaf8]' : ''}`}>
                        <td className="align-top px-4 py-3">
                          <input type="checkbox" checked={selectedRows.includes(row.id)} onChange={() => toggleRow(row.id)} />
                        </td>
                        <td className="px-4 py-3">
                          <input
                            value={row.platform}
                            onChange={(event) => updateDraftRow(row.id, 'platform', event.target.value)}
                            className={`w-[132px] rounded-lg border px-3 py-2 ${missingPlatform ? 'border-red-400 bg-red-50/40' : 'border-[#d9dfeb]'}`}
                          />
                        </td>
                        <td className="px-4 py-3">
                          <input
                            value={row.store}
                            onChange={(event) => updateDraftRow(row.id, 'store', event.target.value)}
                            className={`w-[132px] rounded-lg border px-3 py-2 ${missingStore ? 'border-red-400 bg-red-50/40' : 'border-[#d9dfeb]'}`}
                          />
                        </td>
                        <td className="px-4 py-3">
                          <input
                            type="date"
                            value={row.receivedDate || ''}
                            onChange={(event) => updateDraftRow(row.id, 'receivedDate', event.target.value)}
                            className="w-[150px] rounded-lg border border-[#d9dfeb] px-3 py-2"
                          />
                        </td>
                        <td className="px-4 py-3">
                          <input
                            value={row.orderId}
                            onChange={(event) => updateDraftRow(row.id, 'orderId', event.target.value)}
                            className={`w-[184px] rounded-lg border px-3 py-2 font-bold text-[#1f2937] ${missingOrderId ? 'border-red-400 bg-red-50/40' : 'border-[#d9dfeb]'}`}
                          />
                        </td>
                        <td className="px-4 py-3">
                          <input
                            value={String(row.orderValue).replace('.', ',')}
                            onChange={(event) => updateDraftRow(row.id, 'orderValue', event.target.value)}
                            className={`w-[96px] rounded-lg border px-3 py-2 ${invalidOrderValue ? 'border-red-400 bg-red-50/40' : 'border-[#d9dfeb]'}`}
                          />
                        </td>
                        <td className="px-4 py-3">
                          <input
                            value={String(row.returnQuantity)}
                            onChange={(event) => updateDraftRow(row.id, 'returnQuantity', event.target.value)}
                            className={`w-[80px] rounded-lg border px-3 py-2 ${invalidQuantity ? 'border-red-400 bg-red-50/40' : 'border-[#d9dfeb]'}`}
                          />
                        </td>
                        <td className="px-4 py-3">
                          <input
                            value={row.status}
                            onChange={(event) => updateDraftRow(row.id, 'status', event.target.value)}
                            className="w-[236px] rounded-lg border border-[#d9dfeb] px-3 py-2"
                          />
                        </td>
                        <td className="px-4 py-3">
                          <input
                            value={String(row.reimbursement).replace('.', ',')}
                            onChange={(event) => updateDraftRow(row.id, 'reimbursement', event.target.value)}
                            className={`w-[96px] rounded-lg border px-3 py-2 ${invalidReimbursement ? 'border-red-400 bg-red-50/40' : 'border-[#d9dfeb]'}`}
                          />
                        </td>
                        <td className="px-4 py-3">
                          <input
                            value={row.product}
                            onChange={(event) => updateDraftRow(row.id, 'product', event.target.value)}
                            className={`w-[320px] rounded-lg border px-3 py-2 ${missingProduct ? 'border-red-400 bg-red-50/40' : 'border-[#d9dfeb]'}`}
                          />
                        </td>
                        <td className="min-w-[220px] px-4 py-3 text-xs text-[#b54708]">
                          {issues.length > 0 ? (
                            <div className="grid gap-1">
                              {issues.map((issue) => (
                                <span key={issue}>{issue}</span>
                              ))}
                            </div>
                          ) : (
                            <span className="text-[#158f63]">OK</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
