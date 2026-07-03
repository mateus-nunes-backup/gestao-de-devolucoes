import { describe, it, expect } from 'vitest';
import { formatMoney, formatDate } from '@/lib/api';

describe('formatMoney', () => {
  it('deve formatar valor em real brasileiro', () => {
    const result = formatMoney(1234.56);
    expect(result).toContain('1.234');
    expect(result).toContain('56');
  });

  it('deve formatar zero', () => {
    expect(formatMoney(0)).toContain('0,00');
  });
});

describe('formatDate', () => {
  it('deve retornar "Sem data" para null', () => {
    expect(formatDate(null)).toBe('Sem data');
  });

  it('deve retornar "Sem data" para undefined', () => {
    expect(formatDate(undefined)).toBe('Sem data');
  });

  it('deve formatar data ISO para formato brasileiro', () => {
    const result = formatDate('2026-05-22');
    expect(result).toBe('22/05/2026');
  });
});
