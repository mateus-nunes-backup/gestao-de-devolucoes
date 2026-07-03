import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';

export const PERMISSIONS = [
  'dashboard.view',
  'records.view',
  'records.manage',
  'import.view',
  'import.manage',
  'export.view',
  'settings.view',
  'users.manage',
] as const;

export type Permission = (typeof PERMISSIONS)[number];
export type UserRole = 'admin' | 'standard';
export type RecordStatus = 'Em_analise' | 'Aprovada' | 'Rejeitada';

export const DEFAULT_STANDARD_PERMISSIONS: Permission[] = [
  'dashboard.view',
  'records.view',
  'export.view',
  'settings.view',
];

function getAuthSecret() {
  return process.env.AUTH_SECRET || 'retorna-local-dev-secret';
}

export function hashPassword(password: string) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, passwordHash: string) {
  const [salt, storedHash] = passwordHash.split(':');
  if (!salt || !storedHash) return false;

  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(storedHash, 'hex'));
}

export function signToken(userId: string) {
  const secret = getAuthSecret();
  return jwt.sign({ sub: userId }, secret, {
    expiresIn: '12h',
    algorithm: 'HS256',
  });
}

export function verifyToken(token: string) {
  try {
    const secret = getAuthSecret();
    const payload = jwt.verify(token, secret, { algorithms: ['HS256'] }) as { sub: string };
    return payload;
  } catch {
    return null;
  }
}

export function sanitizePermissions(input: unknown): Permission[] {
  if (!Array.isArray(input)) return [];
  return Array.from(new Set(input.filter((value): value is Permission => typeof value === 'string' && PERMISSIONS.includes(value as Permission))));
}

export function resolvePermissions(role: UserRole, permissions: string): Permission[] {
  if (role === 'admin') return [...PERMISSIONS];

  try {
    const parsed = sanitizePermissions(JSON.parse(permissions));
    return parsed.length > 0 ? parsed : [...DEFAULT_STANDARD_PERMISSIONS];
  } catch {
    return [...DEFAULT_STANDARD_PERMISSIONS];
  }
}
