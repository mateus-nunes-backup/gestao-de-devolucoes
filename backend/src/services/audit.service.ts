import { prisma } from '../lib/prisma.js';

type AuditActor = {
  id?: string | null;
  name: string;
};

export const auditService = {
  async log(params: {
    actor?: AuditActor;
    action: string;
    targetType: string;
    targetId?: string | null;
    details?: Record<string, unknown>;
  }) {
    await prisma.auditLog.create({
      data: {
        actorId: params.actor?.id || null,
        actorName: params.actor?.name || 'Sistema',
        action: params.action,
        targetType: params.targetType,
        targetId: params.targetId || null,
        details: JSON.stringify(params.details || {}),
      },
    });
  },

  async list(limit = 20) {
    return prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  },
};
