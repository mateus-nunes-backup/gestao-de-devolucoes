import { prisma } from '../lib/prisma.js';
import {
  classifyStatus,
  parseRecordStatusLabel,
  getRecordStatusLabel,
  normalizeDisplayStatusLabel,
  type CreateRecordInput,
  type UpdateRecordInput,
  type PaginationParams,
} from '../lib/utils.js';

function parseSources(sources: string): string[] {
  try {
    return JSON.parse(sources);
  } catch {
    return [];
  }
}

function getDisplayStatus(record: { status: string; rawStatus?: string | null }) {
  return normalizeDisplayStatusLabel(record.rawStatus?.trim() || getRecordStatusLabel(record.status));
}

function serializeRecord(record: { status: string; rawStatus?: string | null; sources: string } & Record<string, unknown>) {
  const displayStatus = getDisplayStatus(record);
  return {
    ...record,
    status: displayStatus,
    statusGroup: classifyStatus(displayStatus),
    sources: parseSources(record.sources),
  };
}

function buildWhere(params: Pick<PaginationParams, 'search' | 'status' | 'store'>) {
  const where: Record<string, unknown> = { deletedAt: null };

  if (params.store) where.store = params.store;
  if (params.search) {
    where.OR = [
      { orderId: { contains: params.search } },
      { product: { contains: params.search } },
      { store: { contains: params.search } },
      { platform: { contains: params.search } },
      { rawStatus: { contains: params.search } },
    ];
  }

  if (params.status) {
    const normalizedStatus = parseRecordStatusLabel(params.status);
    where.AND = [
      {
        OR: [
          { rawStatus: params.status },
          { status: normalizedStatus },
          ],
      },
    ];
  }

  return where;
}

export const recordsService = {
  async list(params: PaginationParams) {
    const { page = 1, pageSize = 12, search, status, store, sortBy = 'receivedDate', sortOrder = 'desc' } = params;
    const skip = (page - 1) * pageSize;
    const where = buildWhere({ search, status, store });
    const statusOptionsWhere = buildWhere({ search, store });

    const orderBy: Record<string, string>[] = [{ [sortBy]: sortOrder }];
    if (sortBy !== 'orderId') orderBy.push({ orderId: sortOrder });

    const [data, total, aggregates, statusRows] = await Promise.all([
      prisma.record.findMany({ where, orderBy, skip, take: pageSize }),
      prisma.record.count({ where }),
      prisma.record.aggregate({
        where,
        _sum: { reimbursement: true },
      }),
      prisma.record.findMany({
        where: statusOptionsWhere,
        select: { status: true, rawStatus: true },
      }),
    ]);

    const statusOptions = Array.from(new Set(statusRows.map(getDisplayStatus).filter(Boolean))).sort((a, b) => a.localeCompare(b));

    return {
      data: data.map(serializeRecord),
      total,
      reimbursementTotal: Number(aggregates._sum.reimbursement || 0),
      statusOptions,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  },

  async getById(id: string) {
    const record = await prisma.record.findFirst({ where: { id, deletedAt: null } });
    return record ? serializeRecord(record) : null;
  },

  async create(input: CreateRecordInput) {
    const normalizedStatus = input.status ? parseRecordStatusLabel(input.status) : 'Em_analise';
    const recordData = {
      ...input,
      status: normalizedStatus,
      rawStatus: normalizeDisplayStatusLabel(input.status?.trim() || getRecordStatusLabel(normalizedStatus)),
      sources: JSON.stringify(['CADASTRO LOCAL']),
    } as any;

    const record = await prisma.record.create({ data: recordData });
    return serializeRecord(record);
  },

  async update(id: string, input: UpdateRecordInput) {
    const existing = await prisma.record.findFirst({ where: { id, deletedAt: null } });
    if (!existing) return null;

    const updateData = { ...input } as any;
    if (input.status) {
      const normalizedStatus = parseRecordStatusLabel(input.status);
      updateData.status = normalizedStatus;
      updateData.rawStatus = normalizeDisplayStatusLabel(input.status.trim() || getRecordStatusLabel(normalizedStatus));
    }

    const record = await prisma.record.update({ where: { id }, data: updateData });
    return serializeRecord(record);
  },

  async softDelete(id: string) {
    const existing = await prisma.record.findFirst({ where: { id, deletedAt: null } });
    if (!existing) return null;

    const record = await prisma.record.update({ where: { id }, data: { deletedAt: new Date() } });
    return serializeRecord(record);
  },

  async softDeleteMany(ids: string[]) {
    if (ids.length === 0) return 0;

    const result = await prisma.record.updateMany({
      where: { id: { in: ids }, deletedAt: null },
      data: { deletedAt: new Date() },
    });

    return result.count;
  },

  async checkDuplicate(orderId: string, excludeId?: string) {
    const where: Record<string, unknown> = { orderId, deletedAt: null };
    if (excludeId) where.id = { not: excludeId };
    return !!(await prisma.record.findFirst({ where }));
  },
};
