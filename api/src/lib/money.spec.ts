import { fromCents, parseAmount, toCents } from './money.js';

describe('parseAmount', () => {
  it('aceita número e texto com ponto ou vírgula', () => {
    expect(parseAmount(116.66)).toBe('116.66');
    expect(parseAmount(50)).toBe('50.00');
    expect(parseAmount('116,66')).toBe('116.66');
    expect(parseAmount('116.6')).toBe('116.60');
    expect(parseAmount(' 7 ')).toBe('7.00');
    expect(parseAmount(0.1 + 0.2)).toBe('0.30'); // ruído de ponto flutuante não conta como 3ª casa
    expect(parseAmount(19.99)).toBe('19.99');
  });

  it.each([0, -5, '0', '0,00', 573.345, '573,345', '1.234,56', 'abc', '', null, undefined, NaN, Infinity, 1e10])(
    'recusa valor inválido: %s',
    (v) => {
      expect(parseAmount(v)).toBeNull();
    },
  );
});

describe('toCents / fromCents', () => {
  it('converte sem erro de ponto flutuante', () => {
    expect(toCents('0.10') + toCents('0.20')).toBe(30);
    expect(fromCents(toCents('1234.56'))).toBe('1234.56');
    expect(fromCents(5)).toBe('0.05');
    expect(fromCents(-1050)).toBe('-10.50');
    expect(toCents('-10.50')).toBe(-1050);
  });
});
