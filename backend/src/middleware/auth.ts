import type { NextFunction, Request, Response } from 'express';
import { prisma } from '../lib/prisma.js';
import { resolvePermissions, type Permission, verifyToken } from '../lib/auth.js';

function unauthorized(res: Response, message = 'Sessão inválida ou expirada') {
  res.status(401).json({ error: message });
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      unauthorized(res);
      return;
    }

    const token = authHeader.slice('Bearer '.length).trim();
    const payload = verifyToken(token);
    if (!payload) {
      unauthorized(res);
      return;
    }

    const user = await prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user || !user.isActive) {
      unauthorized(res, 'Usuário inativo ou não encontrado');
      return;
    }

    req.authUser = {
      id: user.id,
      username: user.username,
      name: user.name,
      role: user.role,
      permissions: resolvePermissions(user.role, user.permissions),
    };

    next();
  } catch (error) {
    next(error);
  }
}

export function requirePermission(permission: Permission) {
  return (req: Request, res: Response, next: NextFunction) => {
    const user = req.authUser;
    if (!user) {
      unauthorized(res);
      return;
    }

    if (user.role === 'admin' || user.permissions.includes(permission)) {
      next();
      return;
    }

    res.status(403).json({ error: 'Sem permissão para esta operação' });
  };
}
