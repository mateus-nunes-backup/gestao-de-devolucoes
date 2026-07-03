import ExcelJS from 'exceljs';
import { prisma } from '../lib/prisma.js';
import { normalizeDisplayStatusLabel, parseRecordStatusLabel } from '../lib/utils.js';
import { RecordStatus } from '@prisma/client';

type ParsedRecord = {
  platform: string;
  store: string;
  orderId: string;
  orderValue: number;
  returnQuantity: number;
  product: string;
  status: string;
  reimbursement: number;
  receivedDate: string | null;
  sources: string[];
};

type ExistingRecordMatch = {
  id: string;
  orderId: string;
  product: string;
  status: RecordStatus;
  rawStatus: string | null;
  reimbursement: number;
  receivedDate: string | null;
  returnQuantity: number;
  platform: string;
  store: string;
};

type ImportPreview = {
  records: ParsedRecord[];
  total: number;
  created: number;
  updated: number;
  ignored: number;
  failed: number;
  logId?: string;
  summary: {
    analysis: number;
    approved: number;
    rejected: number;
  };
};

function clean(value: unknown): string {
  return String(value ?? '').trim();
}

function normalize(value: unknown): string {
  return clean(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function parseMoney(value: unknown): number {
  if (typeof value === 'number') return Number.isFinite(value) ? Math.round(value * 100) / 100 : 0;

  const normalized = clean(value)
    .replace(/\s/g, '')
    .replace(/[^\d,.-]/g, '')
    .replace(/\.(?=\d{3}(?:\D|$))/g, '')
    .replace(',', '.');
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? Math.round(parsed * 100) / 100 : 0;
}

function parseQuantity(value: unknown): number {
  const parsed = Number(String(value ?? '').replace(',', '.'));
  return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed) : 1;
}

function parseDate(value: unknown): string | null {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value.toISOString().slice(0, 10);

  const text = clean(value);
  if (!text) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text;
  if (/^\d{4}-\d{2}-\d{2}\s/.test(text)) return text.slice(0, 10);

  const br = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s.+)?$/);
  if (br) return `${br[3]}-${br[2].padStart(2, '0')}-${br[1].padStart(2, '0')}`;

  const serial = Number(text);
  if (!Number.isFinite(serial)) return null;

  const date = new Date(Date.UTC(1899, 11, 30) + serial * 86400000);
  return Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10);
}

function classify(status: string): 'analysis' | 'approved' | 'rejected' {
  const text = normalize(status);
  if (text.includes('aprov')) return 'approved';
  if (text.includes('rejeit') || text.includes('cancelad')) return 'rejected';
  return 'analysis';
}

function headerIndex(headers: string[], candidates: string[]): number {
  const normalizedHeaders = headers.map(normalize);
  return candidates.reduce((found, candidate) => (found >= 0 ? found : normalizedHeaders.indexOf(normalize(candidate))), -1);
}

function normalizeRecord(record: Partial<ParsedRecord>): ParsedRecord {
  return {
    platform: clean(record.platform),
    store: clean(record.store),
    orderId: clean(record.orderId),
    orderValue: parseMoney(record.orderValue),
    returnQuantity: parseQuantity(record.returnQuantity),
    product: clean(record.product),
    status: clean(record.status) || 'Em análise',
    reimbursement: parseMoney(record.reimbursement),
    receivedDate: parseDate(record.receivedDate),
    sources: Array.isArray(record.sources) ? record.sources.map(clean).filter(Boolean) : [],
  };
}

function buildRecordFingerprint(record: ParsedRecord) {
  return JSON.stringify({
    orderId: clean(record.orderId),
    product: clean(record.product),
    rawStatus: clean(record.status),
    reimbursement: parseMoney(record.reimbursement),
    receivedDate: parseDate(record.receivedDate),
    returnQuantity: parseQuantity(record.returnQuantity),
    platform: clean(record.platform),
    store: clean(record.store),
  });
}

function buildExistingRecordFingerprint(record: ExistingRecordMatch) {
  return JSON.stringify({
    orderId: clean(record.orderId),
    product: clean(record.product),
    rawStatus: clean(record.rawStatus || ''),
    reimbursement: parseMoney(record.reimbursement),
    receivedDate: parseDate(record.receivedDate),
    returnQuantity: parseQuantity(record.returnQuantity),
    platform: clean(record.platform),
    store: clean(record.store),
  });
}

function createBaseRecord(orderId: string): ParsedRecord {
  return {
    platform: '',
    store: '',
    orderId,
    orderValue: 0,
    returnQuantity: 1,
    product: '',
    status: 'Em análise',
    reimbursement: 0,
    receivedDate: null,
    sources: [],
  };
}

function mergeRecord(records: Map<string, ParsedRecord>, orderId: string, patch: Partial<ParsedRecord>, source: string) {
  if (!orderId) return;

  const current = records.get(orderId) ?? createBaseRecord(orderId);
  Object.entries(patch).forEach(([key, value]) => {
    if (value !== '' && value !== null && value !== undefined) {
      (current as Record<string, unknown>)[key] = value;
    }
  });

  if (!current.sources.includes(source)) current.sources.push(source);
  records.set(orderId, current);
}

function buildLegacyRows(rows: unknown[][]): ParsedRecord[] {
  const [headerRow = [], ...dataRows] = rows;
  const headers = (headerRow as unknown[]).map((value) => clean(value));

  const indexes = {
    platform: headerIndex(headers, ['Plataforma']),
    store: headerIndex(headers, ['Loja']),
    receivedDate: headerIndex(headers, ['Data de criação do pedido', 'Data de criacao do pedido']),
    orderId: headerIndex(headers, ['ID do pedido', 'ID Pedido']),
    orderValue: headerIndex(headers, ['Preço da unidade', 'Preco da unidade']),
    returnQuantity: headerIndex(headers, ['Quantidade de Devoluções', 'Quantidade de Devolucoes']),
    status: headerIndex(headers, ['Status da Devolução / Reembolso', 'Status da Devolucao / Reembolso']),
    reimbursement: headerIndex(headers, ['Quantia total de reembolsos', 'Quantia total de reembolso']),
    product: headerIndex(headers, ['Nome do Produto', 'Produto']),
  };

  const required = ['orderId', 'orderValue', 'returnQuantity', 'status', 'reimbursement', 'product'] as const;
  if (required.some((field) => indexes[field] < 0)) return [];

  return dataRows
    .map((row) => {
      const cells = row as unknown[];
      return normalizeRecord({
        platform: String(indexes.platform >= 0 ? (cells[indexes.platform] ?? '') : ''),
        store: String(indexes.store >= 0 ? (cells[indexes.store] ?? '') : ''),
        receivedDate: (indexes.receivedDate >= 0 ? cells[indexes.receivedDate] : '') as string | null | undefined,
        orderId: String(cells[indexes.orderId] ?? ''),
        orderValue: cells[indexes.orderValue] as number | undefined,
        returnQuantity: cells[indexes.returnQuantity] as number | undefined,
        status: String(cells[indexes.status] ?? ''),
        reimbursement: cells[indexes.reimbursement] as number | undefined,
        product: String(cells[indexes.product] ?? ''),
        sources: ['IMPORTACAO XLS'],
      });
    })
    .filter((record) => record.orderId || record.product);
}

function parseJsonLike(text: string): ParsedRecord[] {
  const trimmed = text.trim();
  const jsonText = trimmed.startsWith('window.INITIAL_RETURNS')
    ? trimmed.replace(/^window\.INITIAL_RETURNS\s*=\s*/, '').replace(/;?\s*$/, '')
    : trimmed;

  const parsed = JSON.parse(jsonText);
  if (!Array.isArray(parsed)) throw new Error('Arquivo JSON inválido');

  return parsed
    .map((item) => normalizeRecord({
      ...(item as Record<string, unknown>),
      sources: Array.isArray((item as Record<string, unknown>).sources) ? (item as Record<string, unknown>).sources as string[] : ['IMPORTACAO JSON'],
    }))
    .filter((record) => record.orderId || record.product);
}

function decodeXmlEntities(value: string): string {
  return value
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, '\'')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function parseSpreadsheetMl(text: string): ParsedRecord[] {
  const worksheetMatch = text.match(/<Worksheet[^>]*ss:Name="Devolu[^"]*"[^>]*>[\s\S]*?<Table>([\s\S]*?)<\/Table>[\s\S]*?<\/Worksheet>/i)
    ?? text.match(/<Worksheet[\s\S]*?<Table>([\s\S]*?)<\/Table>[\s\S]*?<\/Worksheet>/i);
  if (!worksheetMatch) return [];

  const rows = [...worksheetMatch[1].matchAll(/<Row\b[^>]*>([\s\S]*?)<\/Row>/gi)].map((rowMatch) => {
    const cells: string[] = [];
    let currentIndex = 0;

    for (const cellMatch of rowMatch[1].matchAll(/<Cell\b([^>]*)>([\s\S]*?)<\/Cell>/gi)) {
      const attrs = cellMatch[1];
      const indexMatch = attrs.match(/ss:Index="(\d+)"/i);
      if (indexMatch) currentIndex = Number(indexMatch[1]) - 1;

      const dataMatch = cellMatch[2].match(/<Data\b[^>]*>([\s\S]*?)<\/Data>/i);
      const value = decodeXmlEntities(dataMatch ? dataMatch[1].replace(/<[^>]+>/g, '') : '');
      cells[currentIndex] = value;
      currentIndex += 1;
    }

    return cells;
  });

  return buildLegacyRows(rows);
}

function getMergeRows(workbook: ExcelJS.Workbook, sheetName: string): unknown[][] {
  const worksheet = workbook.getWorksheet(sheetName);
  if (!worksheet) return [];
  return worksheet.getSheetValues().slice(2).map((row) => Array.isArray(row) ? row : []);
}

function getWorksheetRows(worksheet: ExcelJS.Worksheet): unknown[][] {
  return worksheet.getSheetValues().slice(1).map((row) => Array.isArray(row) ? row.slice(1) : []);
}

async function parseXlsx(buffer: Buffer): Promise<ParsedRecord[]> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer as unknown as Parameters<ExcelJS.Workbook['xlsx']['load']>[0]);

  const merged = new Map<string, ParsedRecord>();

  for (const row of getMergeRows(workbook, 'DISPUTAS')) {
    const orderId = clean(row[3]);
    if (!orderId) continue;
    mergeRecord(merged, orderId, {
      platform: clean(row[1]),
      store: clean(row[2]),
      orderValue: parseMoney(row[4]),
      product: clean(row[5]),
      status: clean(row[8]) || 'Em análise',
      receivedDate: parseDate(row[11]),
    }, 'DISPUTAS');
  }

  for (const row of getMergeRows(workbook, 'APROVADAS')) {
    const orderId = clean(row[3]);
    if (!orderId) continue;
    mergeRecord(merged, orderId, {
      platform: clean(row[1]),
      store: clean(row[2]),
      orderValue: parseMoney(row[4]),
      product: clean(row[5]),
      status: 'Aprovada',
      reimbursement: parseMoney(row[7]),
    }, 'APROVADAS');
  }

  for (const row of getMergeRows(workbook, 'REJEITADAS')) {
    const orderId = clean(row[3]);
    if (!orderId) continue;
    mergeRecord(merged, orderId, {
      platform: clean(row[1]),
      store: clean(row[2]),
      orderValue: parseMoney(row[4]),
      product: clean(row[5]),
      status: 'Rejeitada',
    }, 'REJEITADAS');
  }

  if (merged.size > 0) return [...merged.values()];

  for (const worksheet of workbook.worksheets) {
    const rows = buildLegacyRows(getWorksheetRows(worksheet));
    if (rows.length > 0) return rows;
  }

  throw new Error('Formato de planilha não suportado');
}

async function parseAny(fileName: string, buffer: Buffer): Promise<ParsedRecord[]> {
  const lower = fileName.toLowerCase();

  if (lower.endsWith('.json') || lower.endsWith('.js')) {
    return parseJsonLike(buffer.toString('utf8'));
  }

  if (lower.endsWith('.xls')) {
    const rows = parseSpreadsheetMl(buffer.toString('utf8'));
    if (rows.length > 0) return rows;
  }

  return parseXlsx(buffer);
}

async function buildPreview(records: ParsedRecord[]): Promise<ImportPreview> {
  const parsedRecords = records.sort((a, b) => (b.receivedDate || '').localeCompare(a.receivedDate || '') || a.orderId.localeCompare(b.orderId));
  const existing = await prisma.record.findMany({
    where: { deletedAt: null, orderId: { in: parsedRecords.map((record) => record.orderId) } },
    select: {
      id: true,
      orderId: true,
      product: true,
      status: true,
      rawStatus: true,
      reimbursement: true,
      receivedDate: true,
      returnQuantity: true,
      platform: true,
      store: true,
    },
  });
  const existingCounts = new Map<string, number>();
  for (const record of existing) {
    const fingerprint = buildExistingRecordFingerprint(record);
    existingCounts.set(fingerprint, (existingCounts.get(fingerprint) || 0) + 1);
  }

  let created = 0;
  let updated = 0;
  for (const record of parsedRecords) {
    const fingerprint = buildRecordFingerprint(record);
    const available = existingCounts.get(fingerprint) || 0;
    if (available > 0) {
      updated += 1;
      existingCounts.set(fingerprint, available - 1);
    } else {
      created += 1;
    }
  }

  const summary = parsedRecords.reduce(
    (acc, record) => {
      acc[classify(record.status)] += 1;
      return acc;
    },
    { analysis: 0, approved: 0, rejected: 0 },
  );

  return {
    records: parsedRecords,
    total: parsedRecords.length,
    created,
    updated,
    ignored: 0,
    failed: 0,
    summary,
  };
}

export const importService = {
  async previewFromBase64(fileName: string, contentBase64: string): Promise<ImportPreview> {
    const buffer = Buffer.from(contentBase64, 'base64');
    return buildPreview(await parseAny(fileName, buffer));
  },

  async commitFromBase64(fileName: string, contentBase64: string): Promise<ImportPreview> {
    const preview = await this.previewFromBase64(fileName, contentBase64);
    return this.commitReviewed(fileName, preview.records);
  },

  async commitReviewed(fileName: string, records: ParsedRecord[]): Promise<ImportPreview> {
    const normalized = records.map((record) => normalizeRecord(record));
    const existingRecords = await prisma.record.findMany({
      where: { deletedAt: null, orderId: { in: normalized.map((record) => record.orderId) } },
      select: {
        id: true,
        orderId: true,
        product: true,
        status: true,
        rawStatus: true,
        reimbursement: true,
        receivedDate: true,
        returnQuantity: true,
        platform: true,
        store: true,
      },
    });
    const existingByFingerprint = new Map<string, ExistingRecordMatch[]>();
    for (const existing of existingRecords) {
      const fingerprint = buildExistingRecordFingerprint(existing);
      const bucket = existingByFingerprint.get(fingerprint) || [];
      bucket.push(existing);
      existingByFingerprint.set(fingerprint, bucket);
    }

    let created = 0;
    let updated = 0;
    let ignored = 0;
    let failed = 0;

    for (const record of normalized) {
      if (!record.orderId || !record.product) {
        ignored += 1;
        continue;
      }

      try {
        const fingerprint = buildRecordFingerprint(record);
        const existing = existingByFingerprint.get(fingerprint)?.shift();
        const payload = {
          platform: record.platform,
          store: record.store,
          orderId: record.orderId,
          orderValue: record.orderValue,
          returnQuantity: record.returnQuantity,
          product: record.product,
          status: parseRecordStatusLabel(record.status),
          rawStatus: normalizeDisplayStatusLabel(clean(record.status) || ''),
          reimbursement: record.reimbursement,
          receivedDate: record.receivedDate,
          sources: JSON.stringify(record.sources),
        } as any;

        if (existing) {
          await prisma.record.update({
            where: { id: existing.id },
            data: { ...payload, deletedAt: null },
          });
          updated += 1;
          continue;
        }

        await prisma.record.create({
          data: {
            ...payload,
          },
        });
        created += 1;
      } catch {
        failed += 1;
      }
    }

    const log = await prisma.importLog.create({
      data: {
        fileName,
        total: normalized.length,
        created,
        updated,
        ignored,
        failed,
      },
    });

    const preview = await buildPreview(normalized);
    return { ...preview, created, updated, ignored, failed, logId: log.id };
  },

  async listLogs(limit = 12) {
    return prisma.importLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  },

  async deleteLogs(ids: string[]) {
    return prisma.importLog.deleteMany({
      where: {
        id: {
          in: ids,
        },
      },
    });
  },
};
