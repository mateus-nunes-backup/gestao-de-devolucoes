import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { verifyPassword } from '../lib/auth.js';
import { AppError } from '../middleware/error-handler.js';
import { auditService } from '../services/audit.service.js';
import { requirePermission } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { importService } from '../services/import.service.js';

const importSchema = z.object({
  fileName: z.string().min(1),
  contentBase64: z.string().min(1),
});

const importRecordSchema = z.object({
  platform: z.string().default(''),
  store: z.string().default(''),
  orderId: z.string().min(1),
  orderValue: z.number().min(0).default(0),
  returnQuantity: z.number().int().min(1).default(1),
  product: z.string().default(''),
  status: z.string().default(''),
  reimbursement: z.number().min(0).default(0),
  receivedDate: z.string().nullable().default(null),
  sources: z.array(z.string()).default([]),
});

const importCommitSchema = z.object({
  fileName: z.string().min(1),
  contentBase64: z.string().optional().default(''),
  records: z.array(importRecordSchema).min(1),
});

const deleteImportLogsSchema = z.object({
  ids: z.array(z.string().min(1)).min(1),
  password: z.string().min(1),
});

type ReviewedImportRecord = z.infer<typeof importRecordSchema>;

export const importRouter = Router();

importRouter.post('/preview', requirePermission('import.manage'), validate(importSchema), async (req, res, next) => {
  try {
    res.json(await importService.previewFromBase64(req.body.fileName, req.body.contentBase64));
  } catch (err) {
    next(err);
  }
});

importRouter.post('/commit', requirePermission('import.manage'), validate(importSchema), async (req, res, next) => {
  try {
    const result = await importService.commitFromBase64(req.body.fileName, req.body.contentBase64);
    await auditService.log({
      actor: { id: req.authUser!.id, name: req.authUser!.name },
      action: 'import.commit',
      targetType: 'import',
      targetId: result.logId || null,
      details: { fileName: req.body.fileName, created: result.created, updated: result.updated, ignored: result.ignored, failed: result.failed },
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

importRouter.post('/commit-reviewed', requirePermission('import.manage'), validate(importCommitSchema), async (req, res, next) => {
  try {
    const result = await importService.commitReviewed(req.body.fileName, req.body.records as ReviewedImportRecord[]);
    await auditService.log({
      actor: { id: req.authUser!.id, name: req.authUser!.name },
      action: 'import.commit_reviewed',
      targetType: 'import',
      targetId: result.logId || null,
      details: { fileName: req.body.fileName, created: result.created, updated: result.updated, ignored: result.ignored, failed: result.failed },
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

importRouter.get('/logs', requirePermission('settings.view'), async (req, res, next) => {
  try {
    const limit = Number(req.query.limit) || 12;
    res.json(await importService.listLogs(limit));
  } catch (err) {
    next(err);
  }
});

importRouter.delete('/logs', requirePermission('users.manage'), validate(deleteImportLogsSchema), async (req, res, next) => {
  try {
    const { ids, password } = req.body as z.infer<typeof deleteImportLogsSchema>;

    const admin = await prisma.user.findUnique({ where: { id: req.authUser!.id } });
    if (!admin || !verifyPassword(password, admin.passwordHash)) {
      throw new AppError(401, 'Senha do administrador inválida');
    }

    const logs = await prisma.importLog.findMany({
      where: {
        id: {
          in: ids,
        },
      },
      select: {
        id: true,
        fileName: true,
      },
    });

    if (logs.length === 0) {
      throw new AppError(404, 'Nenhum histórico encontrado para exclusão');
    }

    const result = await importService.deleteLogs(logs.map((log) => log.id));

    await auditService.log({
      actor: { id: req.authUser!.id, name: req.authUser!.name },
      action: 'import.logs_delete',
      targetType: 'import_log',
      targetId: logs[0]?.id ?? null,
      details: {
        count: result.count,
        ids: logs.map((log) => log.id),
        files: logs.map((log) => log.fileName),
      },
    });

    res.json({ success: true, count: result.count, message: 'Histórico excluído com sucesso' });
  } catch (err) {
    next(err);
  }
});
