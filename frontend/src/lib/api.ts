export const AUTH_STORAGE_KEY = 'retorna-auth-token';
const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';

function isJwtToken(token: string) {
  return token.split('.').length === 3;
}

function getToken() {
  if (typeof window === 'undefined') return null;
  const token = window.localStorage.getItem(AUTH_STORAGE_KEY);
  if (!token) return null;
  if (isJwtToken(token)) return token;

  window.localStorage.removeItem(AUTH_STORAGE_KEY);
  return null;
}

async function download(path: string): Promise<{ blob: Blob; fileName: string }> {
  const token = getToken();
  const headers = new Headers();
  if (token) headers.set('Authorization', `Bearer ${token}`);

  const res = await fetch(`${API_BASE}${path}`, { headers });
  if (!res.ok) {
    const error = await res.json().catch(() => ({ error: 'Erro na requisicao' }));
    throw new Error(error.error || `HTTP ${res.status}`);
  }

  const contentDisposition = res.headers.get('content-disposition') || '';
  const matched = contentDisposition.match(/filename=([^;]+)/i);
  return {
    blob: await res.blob(),
    fileName: matched?.[1]?.replace(/"/g, '') || 'arquivo',
  };
}

type ApiErrorResponse = {
  error?: string;
  details?: Record<string, string[]>;
};

function buildErrorMessage(error: ApiErrorResponse, status: number) {
  const details =
    error.details && typeof error.details === 'object'
      ? Object.values(error.details)
          .flat()
          .filter(Boolean)
          .join(' ')
      : '';

  return details || error.error || `HTTP ${status}`;
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const token = getToken();
  const headers = new Headers(options?.headers);
  if (!headers.has('Content-Type') && options?.body) headers.set('Content-Type', 'application/json');
  if (token) headers.set('Authorization', `Bearer ${token}`);

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    const error = (await res.json().catch(() => ({ error: 'Erro na requisicao' }))) as ApiErrorResponse;
    throw new Error(buildErrorMessage(error, res.status));
  }

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    return undefined as T;
  }

  return res.json();
}

export type Permission =
  | 'dashboard.view'
  | 'records.view'
  | 'records.manage'
  | 'import.view'
  | 'import.manage'
  | 'export.view'
  | 'settings.view'
  | 'users.manage';

export interface AuthUser {
  id: string;
  username: string;
  name: string;
  role: 'admin' | 'standard';
  permissions: Permission[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface LoginResponse {
  token: string;
  user: AuthUser;
}

export interface RecordData {
  id: string;
  platform: string;
  store: string;
  orderId: string;
  orderValue: number;
  returnQuantity: number;
  product: string;
  status: string;
  statusGroup: 'analysis' | 'approved' | 'rejected';
  reimbursement: number;
  receivedDate: string | null;
  sources: string[];
  createdAt: string;
  updatedAt: string;
}

export interface ImportPreview {
  total: number;
  created: number;
  updated: number;
  ignored: number;
  failed: number;
  logId?: string;
  summary: {
    analysis: number;
    approved: number;
    rejected: number;
  };
  records: RecordData[];
}

export interface ImportLog {
  id: string;
  fileName: string;
  total: number;
  created: number;
  updated: number;
  ignored: number;
  failed: number;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  actorId: string | null;
  actorName: string;
  action: string;
  targetType: string;
  targetId: string | null;
  details: string;
  createdAt: string;
}

export interface BulkDeleteResult {
  message: string;
  count: number;
}

export interface ImportLogsDeleteResult {
  success: boolean;
  message: string;
  count: number;
}

export interface BackupRestoreResult {
  success: boolean;
  message: string;
  restored: {
    records: number;
    importLogs: number;
    users: number;
    auditLogs: number;
  };
}

export interface RecordsListResponse {
  data: RecordData[];
  total: number;
  reimbursementTotal: number;
  statusOptions: string[];
  page: number;
  pageSize: number;
  totalPages: number;
}

export const api = {
  auth: {
    login: (username: string, password: string) =>
      request<LoginResponse>('/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) }),
    me: () => request<AuthUser>('/auth/me'),
    permissions: () => request<{ available: Permission[]; standardDefault: Permission[] }>('/auth/permissions'),
    users: () => request<AuthUser[]>('/auth/users'),
    auditLogs: (limit = 20) => request<AuditLog[]>(`/auth/audit-logs?limit=${limit}`),
    changePassword: (currentPassword: string, newPassword: string) =>
      request<{ message: string }>('/auth/change-password', { method: 'POST', body: JSON.stringify({ currentPassword, newPassword }) }),
    createUser: (data: { username: string; name: string; password: string; role: 'admin' | 'standard'; permissions: Permission[]; isActive: boolean }) =>
      request<AuthUser>('/auth/users', { method: 'POST', body: JSON.stringify(data) }),
    updateUser: (id: string, data: Partial<{ name: string; password: string; role: 'admin' | 'standard'; permissions: Permission[]; isActive: boolean }>) =>
      request<AuthUser>(`/auth/users/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    deleteUser: (id: string, passwordAdmin: string) =>
      request<{ success: boolean; message: string }>(`/auth/users/${id}`, { method: 'DELETE', body: JSON.stringify({ password: passwordAdmin }) }),
  },
  records: {
    list: (params: Record<string, string | number>) => {
      const query = new URLSearchParams();
      Object.entries(params).forEach(([key, value]) => {
        if (value) query.set(key, String(value));
      });
      return request<RecordsListResponse>(`/records?${query}`);
    },
    getById: (id: string) => request<RecordData>(`/records/${id}`),
    create: (data: Partial<RecordData>) => request<RecordData>('/records', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: string, data: Partial<RecordData>) => request<RecordData>(`/records/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    delete: (id: string) => request<{ message: string }>(`/records/${id}`, { method: 'DELETE' }),
    bulkDelete: (ids: string[]) => request<BulkDeleteResult>('/records/bulk-delete', { method: 'POST', body: JSON.stringify({ ids }) }),
  },
  dashboard: {
    kpis: () =>
      request<{
        total: number;
        totalValue: number;
        analysis: number;
        approved: number;
        reimbursement: number;
        rejected: number;
        rejectedValue: number;
        analysisPct: number;
        rejectedPct: number;
      }>('/dashboard/kpis'),
    statusBreakdown: (limit = 6) => request<{ label: string; count: number }[]>(`/dashboard/status-breakdown?limit=${limit}`),
    stores: () => request<{ store: string; count: number; percentage: number }[]>('/dashboard/stores'),
    recent: (limit = 5) => request<RecordData[]>(`/dashboard/recent?limit=${limit}`),
  },
  export: {
    excel: () => `${API_BASE}/export/excel`,
    json: () => `${API_BASE}/export/json`,
    downloadExcel: () => download('/export/excel'),
    downloadJson: () => download('/export/json'),
    restoreBackup: (fileName: string, contentBase64: string, password: string) =>
      request<BackupRestoreResult>('/export/restore', {
        method: 'POST',
        body: JSON.stringify({ fileName, contentBase64, password }),
      }),
  },
  import: {
    preview: (fileName: string, contentBase64: string) =>
      request<ImportPreview>('/import/preview', {
        method: 'POST',
        body: JSON.stringify({ fileName, contentBase64 }),
      }),
    commit: (fileName: string, contentBase64: string) =>
      request<ImportPreview>('/import/commit', {
        method: 'POST',
        body: JSON.stringify({ fileName, contentBase64 }),
      }),
    commitReviewed: (fileName: string, records: RecordData[]) =>
      request<ImportPreview>('/import/commit-reviewed', {
        method: 'POST',
        body: JSON.stringify({ fileName, records }),
      }),
    logs: (limit = 12) => request<ImportLog[]>(`/import/logs?limit=${limit}`),
    deleteLogs: (ids: string[], password: string) =>
      request<ImportLogsDeleteResult>('/import/logs', {
        method: 'DELETE',
        body: JSON.stringify({ ids, password }),
      }),
  },
};

export const formatMoney = (value: number): string =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);

export const formatDate = (value: string | null | undefined): string => {
  if (!value) return 'Sem data';
  const [year, month, day] = value.split('-').map(Number);
  return new Intl.DateTimeFormat('pt-BR').format(new Date(year, month - 1, day));
};
