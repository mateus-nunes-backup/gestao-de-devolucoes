import { prisma } from '../lib/prisma.js';
import { classifyStatus, getStatusLabel, getRecordStatusLabel, type DashboardKPIs, type StatusDistribution, type StoreDistribution } from '../lib/utils.js';

export const dashboardService = {
  async getKPIs(): Promise<DashboardKPIs> {
    const records = await prisma.record.findMany({
      where: { deletedAt: null },
      select: { orderValue: true, status: true, reimbursement: true },
    });

    const total = records.length;
    const totalValue = records.reduce((sum, record) => sum + Number(record.orderValue || 0), 0);
    const counts = { analysis: 0, approved: 0, rejected: 0 };
    let reimbursement = 0;
    let rejectedValue = 0;

    for (const record of records) {
      const group = classifyStatus(getRecordStatusLabel(record.status));
      counts[group] += 1;
      if (group === 'approved') reimbursement += Number(record.reimbursement || 0);
      if (group === 'rejected') rejectedValue += Number(record.orderValue || 0);
    }

    return {
      total,
      totalValue,
      analysis: counts.analysis,
      approved: counts.approved,
      rejected: counts.rejected,
      reimbursement,
      rejectedValue,
      analysisPct: total ? Math.round((counts.analysis / total) * 100) : 0,
      rejectedPct: total ? Math.round((counts.rejected / total) * 100) : 0,
    };
  },

  async getTopStatuses(limit = 6): Promise<StatusDistribution[]> {
    const records = await prisma.record.findMany({
      where: { deletedAt: null },
      select: { status: true },
    });

    const counts = new Map<string, number>();
    for (const record of records) {
      const key = getStatusLabel(classifyStatus(getRecordStatusLabel(record.status)));
      counts.set(key, (counts.get(key) || 0) + 1);
    }

    return [...counts.entries()]
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
      .slice(0, limit);
  },

  async getStoreDistribution(): Promise<StoreDistribution[]> {
    const records = await prisma.record.findMany({
      where: { deletedAt: null },
      select: { store: true },
    });

    const total = records.length;
    const counts = new Map<string, number>();
    for (const record of records) {
      const key = record.store || 'Não informada';
      counts.set(key, (counts.get(key) || 0) + 1);
    }

    return [...counts.entries()]
      .map(([store, count]) => ({ store, count, percentage: total ? Math.round((count / total) * 100) : 0 }))
      .sort((a, b) => b.count - a.count || a.store.localeCompare(b.store));
  },

  async getRecent(limit = 5) {
    const recent = await prisma.record.findMany({
      where: { deletedAt: null },
      orderBy: [{ receivedDate: 'desc' }, { orderId: 'desc' }],
      take: limit,
    });

    return recent.map((record) => ({
      ...record,
      status: getRecordStatusLabel(record.status),
      statusGroup: classifyStatus(getRecordStatusLabel(record.status)),
      sources: JSON.parse(record.sources || '[]'),
    }));
  },
};
