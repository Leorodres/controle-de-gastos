import { describe, expect, it } from 'vitest';
import { currentMonthIn, isValidMonth, monthRange, monthsEndingAt, shiftMonth, todayIn } from './dates.js';

describe('dates', () => {
  it('valida mês', () => {
    expect(isValidMonth('2026-09')).toBe(true);
    expect(isValidMonth('2026-13')).toBe(false);
    expect(isValidMonth('2026-9')).toBe(false);
  });
  it('limites do mês, inclusive bissexto', () => {
    expect(monthRange('2026-09')).toEqual({ from: '2026-09-01', to: '2026-09-30' });
    expect(monthRange('2028-02').to).toBe('2028-02-29');
    expect(monthRange('2026-12').to).toBe('2026-12-31');
  });
  it('desloca meses atravessando o ano', () => {
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
    expect(shiftMonth('2026-11', 3)).toBe('2027-02');
  });
  it('lista os 12 meses terminando no mês', () => {
    const m = monthsEndingAt('2026-02', 12);
    expect(m).toHaveLength(12);
    expect(m[0]).toBe('2025-03');
    expect(m[11]).toBe('2026-02');
  });
  it('usa o fuso: 01:30 UTC de 1º/out ainda é 30/set em São Paulo', () => {
    const now = new Date('2026-10-01T01:30:00Z');
    expect(todayIn('America/Sao_Paulo', now)).toBe('2026-09-30');
    expect(currentMonthIn('America/Sao_Paulo', now)).toBe('2026-09');
    expect(currentMonthIn('UTC', now)).toBe('2026-10');
  });
});
