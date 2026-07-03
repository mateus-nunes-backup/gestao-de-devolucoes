import { Router } from 'express';
import { z } from 'zod';
import { AppError } from '../middleware/error-handler.js';
import { requireAuth, requirePermission } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { prisma } from '../lib/prisma.js';
import { UserRole } from '@prisma/client';
import {
  DEFAULT_STANDARD_PERMISSIONS,
  PERMISSIONS,
  hashPassword,
  resolvePermissions,
  sanitizePermissions,
  signToken,
  verifyPassword,
} from '../lib/auth.js';
import { auditService } from '../services/audit.service.js';

const loginSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
});

const strongPasswordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;

const createUserSchema = z.object({
  username: z.string().min(3).max(50),
  name: z.string().min(2).max(100),
  password: z
    .string()
    .min(8, 'Senha deve ter pelo menos 8 caracteres')
    .max(100)
    .regex(strongPasswordRegex, 'Senha deve conter pelo menos uma letra maiúscula, uma minúscula, um número e um caractere especial (@$!%*?&)'),
  role: z.nativeEnum(UserRole).default(UserRole.standard),
  permissions: z.array(z.string()).default([]),
  isActive: z.boolean().default(true),
});

const updateUserSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  password: z
    .string()
    .min(8, 'Senha deve ter pelo menos 8 caracteres')
    .max(100)
    .regex(strongPasswordRegex, 'Senha deve conter pelo menos uma letra maiúscula, uma minúscula, um número e um caractere especial (@$!%*?&)')
    .optional(),
  role: z.nativeEnum(UserRole).optional(),
  permissions: z.array(z.string()).optional(),
  isActive: z.boolean().optional(),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z
    .string()
    .min(8, 'Senha deve ter pelo menos 8 caracteres')
    .max(100)
    .regex(strongPasswordRegex, 'Senha deve conter pelo menos uma letra maiúscula, uma minúscula, um número e um caractere especial (@$!%*?&)'),
});

function serializeUser(user: {
  id: string;
  username: string;
  name: string;
  role: UserRole;
  permissions: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: user.id,
    username: user.username,
    name: user.name,
    role: user.role,
    permissions: resolvePermissions(user.role, user.permissions),
    isActive: user.isActive,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export const authRouter = Router();

authRouter.post('/login', validate(loginSchema), async (req, res, next) => {
  try {
    const body = req.body as z.infer<typeof loginSchema>;
    const user = await prisma.user.findUnique({ where: { username: body.username.trim().toLowerCase() } });
    if (!user || !user.isActive || !verifyPassword(body.password, user.passwordHash)) {
      throw new AppError(401, 'Usuário ou senha inválidos');
    }

    await auditService.log({
      actor: { id: user.id, name: user.name },
      action: 'auth.login',
      targetType: 'user',
      targetId: user.id,
      details: { username: user.username },
    });

    res.json({
      token: signToken(user.id),
      user: serializeUser(user),
    });
  } catch (error) {
    next(error);
  }
});

authRouter.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.authUser!.id } });
    if (!user || !user.isActive) throw new AppError(401, 'Usuário não encontrado');
    res.json(serializeUser(user));
  } catch (error) {
    next(error);
  }
});

authRouter.post('/change-password', requireAuth, validate(changePasswordSchema), async (req, res, next) => {
  try {
    const body = req.body as z.infer<typeof changePasswordSchema>;
    const user = await prisma.user.findUnique({ where: { id: req.authUser!.id } });
    if (!user || !user.isActive) throw new AppError(404, 'Usuário não encontrado');
    if (!verifyPassword(body.currentPassword, user.passwordHash)) throw new AppError(401, 'Senha atual inválida');

    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: hashPassword(body.newPassword) },
    });

    await auditService.log({
      actor: { id: user.id, name: user.name },
      action: 'auth.change_password',
      targetType: 'user',
      targetId: user.id,
      details: { username: user.username },
    });

    res.json({ message: 'Senha atualizada com sucesso' });
  } catch (error) {
    next(error);
  }
});

authRouter.get('/permissions', requireAuth, requirePermission('users.manage'), (_req, res) => {
  res.json({
    available: PERMISSIONS,
    standardDefault: DEFAULT_STANDARD_PERMISSIONS,
  });
});

authRouter.get('/users', requireAuth, requirePermission('users.manage'), async (_req, res, next) => {
  try {
    const users = await prisma.user.findMany({ orderBy: [{ role: 'asc' }, { username: 'asc' }] });
    res.json(users.map(serializeUser));
  } catch (error) {
    next(error);
  }
});

authRouter.get('/audit-logs', requireAuth, requirePermission('users.manage'), async (req, res, next) => {
  try {
    const limit = Number(req.query.limit) || 20;
    res.json(await auditService.list(limit));
  } catch (error) {
    next(error);
  }
});

authRouter.post('/users', requireAuth, requirePermission('users.manage'), validate(createUserSchema), async (req, res, next) => {
  try {
    const body = req.body as z.infer<typeof createUserSchema>;
    const username = body.username.trim().toLowerCase();
    const existing = await prisma.user.findUnique({ where: { username } });
    if (existing) throw new AppError(409, 'Já existe um usuário com este login');

    const role = body.role;
    const permissions = role === 'admin' ? [] : sanitizePermissions(body.permissions);

    const user = await prisma.user.create({
      data: {
        username,
        name: body.name.trim(),
        passwordHash: hashPassword(body.password),
        role,
        permissions: JSON.stringify(permissions),
        isActive: body.isActive,
      },
    });

    await auditService.log({
      actor: { id: req.authUser!.id, name: req.authUser!.name },
      action: 'user.create',
      targetType: 'user',
      targetId: user.id,
      details: { username: user.username, role: user.role, isActive: user.isActive },
    });

    res.status(201).json(serializeUser(user));
  } catch (error) {
    next(error);
  }
});

authRouter.put('/users/:id', requireAuth, requirePermission('users.manage'), validate(updateUserSchema), async (req, res, next) => {
  try {
    const id = String(req.params.id);
    const body = req.body as z.infer<typeof updateUserSchema>;
    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) throw new AppError(404, 'Usuário não encontrado');

    const role = body.role ?? user.role;
    const permissions = role === 'admin' ? [] : sanitizePermissions(body.permissions ?? JSON.parse(user.permissions || '[]'));

    const updated = await prisma.user.update({
      where: { id },
      data: {
        name: body.name?.trim(),
        role,
        permissions: JSON.stringify(permissions),
        isActive: body.isActive,
        passwordHash: body.password ? hashPassword(body.password) : undefined,
      },
    });

    await auditService.log({
      actor: { id: req.authUser!.id, name: req.authUser!.name },
      action: 'user.update',
      targetType: 'user',
      targetId: updated.id,
      details: {
        username: updated.username,
        role: updated.role,
        isActive: updated.isActive,
        passwordChanged: Boolean(body.password),
      },
    });

    res.json(serializeUser(updated));
  } catch (error) {
    next(error);
  }
});

authRouter.delete('/users/:id', requireAuth, requirePermission('users.manage'), async (req, res, next) => {
  try {
    const id = String(req.params.id);
    const { password } = req.body as { password?: string };

    if (!password) {
      throw new AppError(400, 'Senha do administrador é obrigatória');
    }

    const admin = await prisma.user.findUnique({ where: { id: req.authUser!.id } });
    if (!admin || !verifyPassword(password, admin.passwordHash)) {
      throw new AppError(401, 'Senha do administrador inválida');
    }

    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) throw new AppError(404, 'Usuário não encontrado');

    if (user.id === req.authUser!.id) {
      throw new AppError(400, 'Não é possível excluir o próprio usuário');
    }

    await prisma.user.delete({ where: { id } });

    await auditService.log({
      actor: { id: req.authUser!.id, name: req.authUser!.name },
      action: 'user.delete',
      targetType: 'user',
      targetId: id,
      details: { username: user.username },
    });

    res.json({ success: true, message: 'Usuário excluído com sucesso' });
  } catch (error) {
    next(error);
  }
});

