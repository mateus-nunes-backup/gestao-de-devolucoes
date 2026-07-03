import { Router } from 'express';
import ExcelJS from 'exceljs';
import { z } from 'zod';
import { RecordStatus, UserRole } from '@prisma/client';
import { classifyStatus } from '../lib/utils.js';
import { prisma } from '../lib/prisma.js';
import { AppError } from '../middleware/error-handler.js';
import { requirePermission } from '../middleware/auth.js';
import { verifyPassword } from '../lib/auth.js';
import { auditService } from '../services/audit.service.js';

export const exportRouter = Router();

const restoreBackupSchema = z.object({
  fileName: z.string().min(1),
  contentBase64: z.string().min(1),
  password: z.string().min(1),
});

const backupFileSchema = z.object({
  meta: z
    .object({
      app: z.string().optional(),
      format: z.string().optional(),
      exportedAt: z.string().optional(),
    })
    .optional(),
  records: z.array(z.record(z.any())).default([]),
  importLogs: z.array(z.record(z.any())).default([]),
  users: z.array(z.record(z.any())).default([]),
  auditLogs: z.array(z.record(z.any())).default([]),
});

function mapExportRecord(record: Awaited<ReturnType<typeof prisma.record.findMany>>[number]) {
  return {
    id: record.id,
    platform: record.platform,
    store: record.store,
    receivedDate: record.receivedDate,
    orderId: record.orderId,
    orderValue: record.orderValue,
    returnQuantity: record.returnQuantity,
    status: record.status,
    rawStatus: record.rawStatus,
    statusGroup: classifyStatus(record.status),
    reimbursement: record.reimbursement,
    product: record.product,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    deletedAt: record.deletedAt,
    sources: JSON.parse(record.sources || '[]'),
  };
}

exportRouter.get('/excel', requirePermission('export.view'), async (req, res, next) => {
  try {
    const where: Record<string, unknown> = { deletedAt: null };
    if (req.query.status) where.status = req.query.status;
    if (req.query.store) where.store = req.query.store;

    const records = await prisma.record.findMany({ where, orderBy: [{ receivedDate: 'desc' }, { orderId: 'desc' }] });

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Retorna';
    workbook.created = new Date();

    const sheet = workbook.addWorksheet('Devoluções');
    sheet.columns = [
      { header: 'Plataforma', key: 'platform', width: 18 },
      { header: 'Loja', key: 'store', width: 14 },
      { header: 'Data de criação', key: 'receivedDate', width: 16 },
      { header: 'ID do pedido', key: 'orderId', width: 22 },
      { header: 'Preço un.', key: 'orderValue', width: 14 },
      { header: 'Qtd.', key: 'returnQuantity', width: 8 },
      { header: 'Status', key: 'status', width: 32 },
      { header: 'Reembolso', key: 'reimbursement', width: 14 },
      { header: 'Produto', key: 'product', width: 30 },
    ];

    sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF4459D9' } };

    records.forEach((record) =>
      sheet.addRow({
        platform: record.platform,
        store: record.store,
        receivedDate: record.receivedDate || '',
        orderId: record.orderId,
        orderValue: record.orderValue,
        returnQuantity: record.returnQuantity,
        status: record.status,
        reimbursement: record.reimbursement,
        product: record.product,
      }),
    );

    const summary = workbook.addWorksheet('Resumo');
    const statusCounts = records.reduce(
      (acc, record) => {
        acc[classifyStatus(record.status)] += 1;
        return acc;
      },
      { analysis: 0, approved: 0, rejected: 0 },
    );

    summary.columns = [
      { header: 'Indicador', key: 'label', width: 35 },
      { header: 'Quantidade / Valor', key: 'value', width: 22 },
    ];
    summary.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    summary.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF4459D9' } };

    summary.addRow({ label: 'Total de devoluções', value: records.length });
    summary.addRow({ label: 'Quantidade total de devoluções', value: records.reduce((sum, record) => sum + record.returnQuantity, 0) });
    summary.addRow({ label: 'Valor total registrado', value: records.reduce((sum, record) => sum + record.orderValue * record.returnQuantity, 0) });
    summary.addRow({ label: 'Em análise', value: statusCounts.analysis });
    summary.addRow({ label: 'Aprovadas', value: statusCounts.approved });
    summary.addRow({ label: 'Rejeitadas', value: statusCounts.rejected });
    summary.addRow({ label: 'Total reembolsado', value: records.reduce((sum, record) => sum + record.reimbursement, 0) });

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename=relatorio-devolucoes-${new Date().toISOString().slice(0, 10)}.xlsx`);
    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    next(err);
  }
});

exportRouter.get('/json', requirePermission('export.view'), async (_req, res, next) => {
  try {
    const [records, importLogs, users, auditLogs] = await Promise.all([
      prisma.record.findMany({
        orderBy: [{ receivedDate: 'desc' }, { orderId: 'desc' }],
      }),
      prisma.importLog.findMany({
        orderBy: [{ createdAt: 'desc' }],
      }),
      prisma.user.findMany({
        orderBy: [{ role: 'asc' }, { username: 'asc' }],
      }),
      prisma.auditLog.findMany({
        orderBy: [{ createdAt: 'desc' }],
      }),
    ]);
    const data = {
      meta: {
        app: 'Retorna',
        format: 'retorna-backup-v2',
        exportedAt: new Date().toISOString(),
      },
      records: records.map(mapExportRecord),
      importLogs,
      users,
      auditLogs,
    };

    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename=backup-devolucoes-${new Date().toISOString().slice(0, 10)}.json`);
    res.json(data);
  } catch (err) {
    next(err);
  }
});

exportRouter.post('/restore', requirePermission('users.manage'), async (req, res, next) => {
  try {
    const body = restoreBackupSchema.parse(req.body);
    const admin = await prisma.user.findUnique({ where: { id: req.authUser!.id } });
    if (!admin || !verifyPassword(body.password, admin.passwordHash)) {
      throw new AppError(401, 'Senha do administrador inválida');
    }

    const rawText = Buffer.from(body.contentBase64, 'base64').toString('utf8');
    const parsed = JSON.parse(rawText) as unknown;

    const backup =
      Array.isArray(parsed)
        ? {
            meta: { app: 'Retorna', format: 'legacy-records-array' },
            records: parsed,
            importLogs: [],
            users: [],
            auditLogs: [],
          }
        : backupFileSchema.parse(parsed);

    const records = backup.records.map((record) => ({
      id: String(record.id),
      platform: String(record.platform ?? ''),
      store: String(record.store ?? ''),
      receivedDate: record.receivedDate ? String(record.receivedDate) : null,
      orderId: String(record.orderId ?? ''),
      orderValue: Number(record.orderValue ?? 0),
      returnQuantity: Number(record.returnQuantity ?? 1),
      status: String(record.status ?? 'Em_analise') as RecordStatus,
      rawStatus: record.rawStatus ? String(record.rawStatus) : null,
      reimbursement: Number(record.reimbursement ?? 0),
      product: String(record.product ?? ''),
      createdAt: record.createdAt ? new Date(String(record.createdAt)) : new Date(),
      updatedAt: record.updatedAt ? new Date(String(record.updatedAt)) : new Date(),
      deletedAt: record.deletedAt ? new Date(String(record.deletedAt)) : null,
      sources: JSON.stringify(Array.isArray(record.sources) ? record.sources : []),
    }));

    const importLogs = backup.importLogs.map((log) => ({
      id: String(log.id),
      fileName: String(log.fileName ?? ''),
      total: Number(log.total ?? 0),
      created: Number(log.created ?? 0),
      updated: Number(log.updated ?? 0),
      ignored: Number(log.ignored ?? 0),
      failed: Number(log.failed ?? 0),
      createdAt: log.createdAt ? new Date(String(log.createdAt)) : new Date(),
    }));

    const users = backup.users.map((user) => ({
      id: String(user.id),
      username: String(user.username ?? '').trim().toLowerCase(),
      name: String(user.name ?? ''),
      passwordHash: String(user.passwordHash ?? ''),
      role: String(user.role ?? 'standard') as UserRole,
      permissions: String(user.permissions ?? '[]'),
      isActive: Boolean(user.isActive),
      createdAt: user.createdAt ? new Date(String(user.createdAt)) : new Date(),
      updatedAt: user.updatedAt ? new Date(String(user.updatedAt)) : new Date(),
    }));

    const auditLogs = backup.auditLogs.map((log) => ({
      id: String(log.id),
      actorId: log.actorId ? String(log.actorId) : null,
      actorName: String(log.actorName ?? ''),
      action: String(log.action ?? ''),
      targetType: String(log.targetType ?? ''),
      targetId: log.targetId ? String(log.targetId) : null,
      details: String(log.details ?? '{}'),
      createdAt: log.createdAt ? new Date(String(log.createdAt)) : new Date(),
    }));

    await prisma.$transaction(async (tx) => {
      await tx.auditLog.deleteMany();
      await tx.importLog.deleteMany();
      await tx.record.deleteMany();
      if (users.length > 0) {
        await tx.user.deleteMany();
      }

      if (records.length > 0) await tx.record.createMany({ data: records });
      if (importLogs.length > 0) await tx.importLog.createMany({ data: importLogs });
      if (users.length > 0) await tx.user.createMany({ data: users as any[] });
      if (auditLogs.length > 0) await tx.auditLog.createMany({ data: auditLogs });

      await tx.auditLog.create({
        data: {
          actorId: req.authUser!.id,
          actorName: req.authUser!.name,
          action: 'backup.restore',
          targetType: 'backup',
          targetId: null,
          details: JSON.stringify({
            fileName: body.fileName,
            format: backup.meta?.format ?? 'unknown',
            records: records.length,
            importLogs: importLogs.length,
            usersRestored: users.length,
            auditLogs: auditLogs.length,
          }),
        },
      });
    });

    res.json({
      success: true,
      message: 'Backup restaurado com sucesso',
      restored: {
        records: records.length,
        importLogs: importLogs.length,
        users: users.length,
        auditLogs: auditLogs.length,
      },
    });
  } catch (err) {
    next(err);
  }
});
