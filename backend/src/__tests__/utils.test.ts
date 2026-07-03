import { describe, expect, it } from 'vitest';
import { classifyStatus, formatMoney, normalizeDisplayStatusLabel, parseRecordStatusLabel } from '../lib/utils.js';

describe('classifyStatus', () => {
  it('deve classificar "Aprovada" como approved', () => {
    expect(classifyStatus('Aprovada')).toBe('approved');
  });

  it('deve classificar "Aprovado" como approved', () => {
    expect(classifyStatus('Aprovado')).toBe('approved');
  });

  it('deve classificar "Rejeitada" como rejected', () => {
    expect(classifyStatus('Rejeitada')).toBe('rejected');
  });

  it('deve classificar "Cancelada" como rejected', () => {
    expect(classifyStatus('Cancelada')).toBe('rejected');
  });

  it('deve classificar "Em analise" como analysis', () => {
    expect(classifyStatus('Em analise')).toBe('analysis');
  });

  it('deve classificar string vazia como analysis', () => {
    expect(classifyStatus('')).toBe('analysis');
  });
});

describe('parseRecordStatusLabel', () => {
  it('deve mapear "Aprovado" para Aprovada', () => {
    expect(parseRecordStatusLabel('Aprovado')).toBe('Aprovada');
  });

  it('deve mapear "Disputa aprovada" para Aprovada', () => {
    expect(parseRecordStatusLabel('Disputa aprovada')).toBe('Aprovada');
  });

  it('deve mapear "Rejeitado" para Rejeitada', () => {
    expect(parseRecordStatusLabel('Rejeitado')).toBe('Rejeitada');
  });

  it('deve mapear "Cancelada" para Rejeitada', () => {
    expect(parseRecordStatusLabel('Cancelada')).toBe('Rejeitada');
  });

  it('deve mapear variantes de analise para Em_analise', () => {
    expect(parseRecordStatusLabel('Em análise')).toBe('Em_analise');
    expect(parseRecordStatusLabel('EM ANALISE')).toBe('Em_analise');
    expect(parseRecordStatusLabel('Em disputa')).toBe('Em_analise');
  });
});

describe('normalizeDisplayStatusLabel', () => {
  it('deve unificar "Disputa aprovada" como Aprovada', () => {
    expect(normalizeDisplayStatusLabel('Disputa aprovada')).toBe('Aprovada');
  });
});

describe('formatMoney', () => {
  it('deve formatar valor em real brasileiro', () => {
    expect(formatMoney(1234.56)).toBe('R$\u00A01.234,56');
  });

  it('deve formatar zero', () => {
    expect(formatMoney(0)).toBe('R$\u00A00,00');
  });

  it('deve formatar valor sem centavos', () => {
    expect(formatMoney(100)).toBe('R$\u00A0100,00');
  });
});
