import type { Permission } from '../lib/auth.js';

declare global {
  namespace Express {
    interface Request {
      authUser?: {
        id: string;
        username: string;
        name: string;
        role: string;
        permissions: Permission[];
      };
    }
  }
}

export {};
