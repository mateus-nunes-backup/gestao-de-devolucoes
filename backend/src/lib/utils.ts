export const STATUS_ORDER = ['Em analise', 'Aprovada', 'Rejeitada'] as const;
export const PLATFORM_SUGGESTIONS = ['Shopee', 'Mercado Livre', 'Amazon', 'Magalu', 'Shein', 'TikTok Shop', 'Site'];
export const STORE_SUGGESTIONS = ['FLORENCE', 'ClickShop'];

const RECORD_STATUS_TO_LABEL: Record<string, string> = {
  Em_analise: 'Em analise',
  Aprovada: 'Aprovada',
  Rejeitada: 'Rejeitada',
};

const LABEL_TO_RECORD_STATUS: Record<string, string> = {
  'Em analise': 'Em_analise',
  Aprovada: 'Aprovada',
  Rejeitada: 'Rejeitada',
};

function normalizeStatusText(value: string): string {
  return value
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function getRecordStatusLabel(status: string): string {
  return RECORD_STATUS_TO_LABEL[status] || 'Em analise';
}

export function normalizeDisplayStatusLabel(label: string): string {
  const trimmed = label.trim();
  if (!trimmed) return 'Em analise';

  const group = classifyStatus(trimmed);
  if (group === 'approved') return 'Aprovada';
  if (group === 'rejected') return 'Rejeitada';
  return trimmed;
}

export function parseRecordStatusLabel(label: string): string {
  const normalized = label.trim();
  if (LABEL_TO_RECORD_STATUS[normalized]) {
    return LABEL_TO_RECORD_STATUS[normalized];
  }

  const text = normalizeStatusText(label);
  if (text.includes('aprov')) return 'Aprovada';
  if (text.includes('rejeit') || text.includes('cancelad')) return 'Rejeitada';
  return 'Em_analise';
}

export interface CreateRecordInput {
  platform?: string;
  store?: string;
  orderId: string;
  orderValue?: number;
  returnQuantity?: number;
  product: string;
  status?: string;
  reimbursement?: number;
  receivedDate?: string | null;
}

export interface UpdateRecordInput {
  platform?: string;
  store?: string;
  orderId?: string;
  orderValue?: number;
  returnQuantity?: number;
  product?: string;
  status?: string;
  reimbursement?: number;
  receivedDate?: string | null;
}

export interface PaginationParams {
  page: number;
  pageSize: number;
  search?: string;
  status?: string;
  store?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface DashboardKPIs {
  total: number;
  totalValue: number;
  analysis: number;
  approved: number;
  reimbursement: number;
  rejected: number;
  rejectedValue: number;
  analysisPct: number;
  rejectedPct: number;
}

export type StatusGroup = 'approved' | 'rejected' | 'analysis';

export interface StatusDistribution {
  label: string;
  count: number;
}

export interface StoreDistribution {
  store: string;
  count: number;
  percentage: number;
}

export function classifyStatus(status: string): StatusGroup {
  const text = normalizeStatusText(status);
  if (text.includes('aprov')) return 'approved';
  if (text.includes('rejeit') || text.includes('cancelad')) return 'rejected';
  return 'analysis';
}

export function getStatusLabel(group: StatusGroup): string {
  if (group === 'approved') return 'Aprovada';
  if (group === 'rejected') return 'Rejeitada';
  return 'Em analise';
}

export function formatMoney(value: number): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
}
