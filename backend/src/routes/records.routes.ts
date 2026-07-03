import { Router } from 'express';
import { z } from 'zod';
import { auditService } from '../services/audit.service.js';
import { AppError } from '../middleware/error-handler.js';
import { requirePermission } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { recordsService } from '../services/records.service.js';

const createSchema = z.object({
  platform: z.string().max(100).default(''),
  store: z.string().max(100).default(''),
  orderId: z.string().min(1, 'ID do pedido é obrigatório'),
  orderValue: z.number().min(0).default(0),
  returnQuantity: z.number().int().min(1).default(1),
  product: z.string().min(1, 'Produto é obrigatório'),
  status: z.string().default('Em análise'),
  reimbursement: z.number().min(0).default(0),
  receivedDate: z.string().nullable().default(null),
});

const updateSchema = createSchema.partial();
const bulkDeleteSchema = z.object({
  ids: z.array(z.string().min(1)).min(1, 'Informe ao menos um registro'),
});

export const recordsRouter = Router();

recordsRouter.get('/', requirePermission('records.view'), async (req, res, next) => {
  try {
    const result = await recordsService.list({
      page: Number(req.query.page) || 1,
      pageSize: Number(req.query.pageSize) || 12,
      search: req.query.search as string,
      status: req.query.status as string,
      store: req.query.store as string,
      sortBy: (req.query.sortBy as string) || 'receivedDate',
      sortOrder: (req.query.sortOrder as 'asc' | 'desc') || 'desc',
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

recordsRouter.get('/:id', requirePermission('records.view'), async (req, res, next) => {
  try {
    const record = await recordsService.getById(String(req.params.id));
    if (!record) throw new AppError(404, 'Registro não encontrado');
    res.json(record);
  } catch (err) {
    next(err);
  }
});

recordsRouter.post('/', requirePermission('records.manage'), validate(createSchema), async (req, res, next) => {
  try {
    const body = req.body as z.infer<typeof createSchema>;
    const duplicated = await recordsService.checkDuplicate(body.orderId);
    if (duplicated) throw new AppError(409, 'Já existe um registro com este ID de pedido');
    const record = await recordsService.create(body) as Record<string, unknown>;

    await auditService.log({
      actor: { id: req.authUser!.id, name: req.authUser!.name },
      action: 'record.create',
      targetType: 'record',
      targetId: String(record.id),
      details: { orderId: record.orderId, store: record.store, status: record.status },
    });

    res.status(201).json(record);
  } catch (err) {
    next(err);
  }
});

recordsRouter.put('/:id', requirePermission('records.manage'), validate(updateSchema), async (req, res, next) => {
  try {
    const id = String(req.params.id);
    const body = req.body as z.infer<typeof updateSchema>;

    if (body.orderId) {
      const duplicated = await recordsService.checkDuplicate(body.orderId, id);
      if (duplicated) throw new AppError(409, 'Já existe um registro com este ID de pedido');
    }

    const record = await recordsService.update(id, body) as Record<string, unknown> | null;
    if (!record) throw new AppError(404, 'Registro não encontrado');

    await auditService.log({
      actor: { id: req.authUser!.id, name: req.authUser!.name },
      action: 'record.update',
      targetType: 'record',
      targetId: String(record.id),
      details: { orderId: record.orderId, changedFields: Object.keys(body) },
    });

    res.json(record);
  } catch (err) {
    next(err);
  }
});

recordsRouter.delete('/:id', requirePermission('records.manage'), async (req, res, next) => {
  try {
    const record = await recordsService.softDelete(String(req.params.id)) as Record<string, unknown> | null;
    if (!record) throw new AppError(404, 'Registro não encontrado');

    await auditService.log({
      actor: { id: req.authUser!.id, name: req.authUser!.name },
      action: 'record.delete',
      targetType: 'record',
      targetId: String(record.id),
      details: { orderId: record.orderId },
    });

    res.json({ message: 'Registro removido' });
  } catch (err) {
    next(err);
  }
});

recordsRouter.post('/bulk-delete', requirePermission('records.manage'), validate(bulkDeleteSchema), async (req, res, next) => {
  try {
    const body = req.body as z.infer<typeof bulkDeleteSchema>;
    const count = await recordsService.softDeleteMany(body.ids);

    await auditService.log({
      actor: { id: req.authUser!.id, name: req.authUser!.name },
      action: 'record.bulk_delete',
      targetType: 'record',
      details: { count, ids: body.ids },
    });

    res.json({ message: `${count} registros removidos`, count });
  } catch (err) {
    next(err);
  }
});
