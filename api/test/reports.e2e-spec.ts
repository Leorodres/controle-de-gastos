import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type pg from 'pg';
import { AppModule } from '../src/app.module.js';
import { PG_POOL } from '../src/database/database.module.js';
import { createTestDb } from './helpers/test-db.js';

let app: INestApplication;
let pool: pg.Pool;
let drop: () => Promise<void>;

async function post(url: string, payload: object) {
  const res = await request(app.getHttpServer()).post(url).send(payload);
  expect(res.status, JSON.stringify(res.body)).toBeLessThan(300);
  return res.body;
}
const dashboard = (query = '') => request(app.getHttpServer()).get(`/reports/dashboard${query}`);

beforeAll(async () => {
  ({ pool, drop } = await createTestDb());
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).overrideProvider(PG_POOL).useValue(pool).compile();
  app = moduleRef.createNestApplication();
  await app.init();

  const leo = (await post('/people', { name: 'Leonardo' })).id;
  const bea = (await post('/people', { name: 'Beatriz' })).id;
  await pool.query('UPDATE people SET is_owner = true WHERE id = $1', [leo]);
  const transporte = (await post('/categories', { name: 'Transporte' })).id;
  const lanche = (await post('/categories', { name: 'Lanche' })).id;

  const base = { kind: 'expense', paymentMethod: 'credit', personId: leo };
  await post('/transactions', { ...base, kind: 'income', paymentMethod: 'debit', occurredOn: '2026-08-05', name: 'Salario', amount: 5000 });
  await post('/transactions', { ...base, kind: 'income', paymentMethod: 'debit', occurredOn: '2026-09-05', name: 'Salario', amount: 3000 });
  await post('/transactions', { ...base, occurredOn: '2026-08-20', name: 'Mercado', amount: 200 });
  await post('/transactions', { ...base, occurredOn: '2026-09-02', name: 'Uber', amount: 100.1, categoryId: transporte });
  await post('/transactions', { ...base, paymentMethod: 'debit', occurredOn: '2026-09-04', name: 'Pizza', amount: 50.05, categoryId: lanche, isFixed: true });
  await post('/transactions', { ...base, occurredOn: '2026-09-10', name: 'Coisa', amount: 10 });
  // Colchão 2/4 em ago, 3/4 em set, 4/4 em out
  await post('/transactions', { ...base, occurredOn: '2026-08-15', name: 'Colchao', amount: 100, installments: { total: 4, current: 2 } });
  await post('/transactions', { ...base, kind: 'card_payment', occurredOn: '2026-09-25', name: 'Fatura', amount: 80 });
  // Beatriz gasta no seu cartão e repassa parte; assinaturas não têm pessoa
  await post('/transactions', { ...base, personId: bea, occurredOn: '2026-09-03', name: 'Roupa', amount: 300 });
  await post('/transactions', { ...base, personId: bea, kind: 'reimbursement', occurredOn: '2026-09-20', name: 'Pix bea', amount: 120 });
  await post('/transactions', { ...base, personId: undefined, occurredOn: '2026-09-01', name: 'Spotify', amount: 40 });
  await post('/transactions', { ...base, personId: undefined, kind: 'reimbursement', occurredOn: '2026-09-15', name: 'Pagamento sptfy', amount: 25 });
});

afterAll(async () => {
  await app.close();
  await drop();
});

describe('GET /reports/dashboard', () => {
  it('resumo do mês: só o dono, por data do lançamento, com variação sobre o mês anterior', async () => {
    const { status, body } = await dashboard('?month=2026-09');
    expect(status).toBe(200);
    expect(body.month).toBe('2026-09');
    expect(body.summary).toEqual({
      income: '3000.00',
      expense: '260.15', // 100,10 + 50,05 + 10 + parcela 3/4 de 100
      balance: '2739.85',
      fixedExpense: '50.05',
      previousExpense: '300.00', // 200 + parcela 2/4
      expenseChangePct: -13.3,
    });
  });

  it('12 meses terminando no mês pedido, com zeros no formato de dinheiro', async () => {
    const { body } = await dashboard('?month=2026-09');
    expect(body.months).toHaveLength(12);
    expect(body.months[0]).toEqual({ month: '2025-10', income: '0.00', expense: '0.00' });
    expect(body.months[10]).toEqual({ month: '2026-08', income: '5000.00', expense: '300.00' });
    expect(body.months[11]).toEqual({ month: '2026-09', income: '3000.00', expense: '260.15' });
  });

  it('categorias do dono, da maior para a menor, com "Sem categoria"', async () => {
    const { body } = await dashboard('?month=2026-09');
    expect(body.categories).toEqual([
      { id: null, name: 'Sem categoria', total: '110.00', count: 2 },
      { id: expect.any(Number), name: 'Transporte', total: '100.10', count: 1 },
      { id: expect.any(Number), name: 'Lanche', total: '50.05', count: 1 },
    ]);
  });

  it('cartão por pessoa como na aba Dash Mês: gasto x pago, "Assinaturas" sem pessoa, falta nunca negativa', async () => {
    const { body } = await dashboard('?month=2026-09');
    const pick = (name: string) => body.card.find((c: { name: string }) => c.name === name);
    expect(body.card.map((c: { name: string }) => c.name)).toEqual(['Beatriz', 'Leonardo', 'Assinaturas']);
    expect(pick('Beatriz')).toMatchObject({ isOwner: false, spent: '300.00', paid: '120.00', shortfall: '180.00' });
    // dono: "pago" é o pagamento da fatura; débito não entra no crédito
    expect(pick('Leonardo')).toMatchObject({ isOwner: true, spent: '210.10', paid: '80.00', shortfall: '130.10' });
    expect(pick('Assinaturas')).toMatchObject({ personId: null, spent: '40.00', paid: '25.00', shortfall: '15.00' });
  });

  it('saldo acumulado só de quem não é o dono', async () => {
    const { body } = await dashboard('?month=2026-09');
    expect(body.balances).toEqual([
      { personId: expect.any(Number), name: 'Beatriz', spent: '300.00', paid: '120.00', balance: '180.00' },
      { personId: null, name: 'Assinaturas', spent: '40.00', paid: '25.00', balance: '15.00' },
    ]);
  });

  it('parcelas em aberto: última parcela conhecida até o fim do mês, com estimativa do resto', async () => {
    const { body } = await dashboard('?month=2026-09');
    expect(body.installments).toEqual([
      {
        name: 'Colchao',
        person: 'Leonardo',
        installmentAmount: '100.00',
        lastPaid: 3,
        total: 4,
        remaining: 1,
        remainingAmount: '100.00',
        endsOn: '2026-10',
      },
    ]);
    // em outubro a última parcela já saiu; mais de 2 meses depois a série parada some
    expect((await dashboard('?month=2026-10')).body.installments).toEqual([]);
    expect((await dashboard('?month=2026-08')).body.installments[0]).toMatchObject({ lastPaid: 2, remaining: 2, endsOn: '2026-10' });
  });

  it('mês sem lançamentos devolve tudo zerado, sem erro e sem divisão por zero', async () => {
    const { status, body } = await dashboard('?month=2030-01');
    expect(status).toBe(200);
    expect(body.summary).toMatchObject({ income: '0.00', expense: '0.00', balance: '0.00', expenseChangePct: null });
    expect(body.categories).toEqual([]);
    expect(body.card).toEqual([]);
    expect(body.range).toEqual({ first: '2026-08', last: '2026-10' });
  });

  it('sem month usa o mês atual; month inválido dá 400', async () => {
    const ok = await dashboard();
    expect(ok.status).toBe(200);
    expect(ok.body.month).toMatch(/^\d{4}-\d{2}$/);
    for (const bad of ['?month=2026-13', '?month=2026-9', '?month=setembro']) {
      const res = await dashboard(bad);
      expect(res.status, bad).toBe(400);
      expect(res.body.error).toBe('validation');
    }
  });
});
