import type pg from 'pg';
import { countRows, readBackup, writeBackup } from '../src/lib/backup.js';
import { createTestDb } from './helpers/test-db.js';

let source: { pool: pg.Pool; drop: () => Promise<void> };
let target: { pool: pg.Pool; drop: () => Promise<void> };

beforeAll(async () => {
  source = await createTestDb();
  target = await createTestDb();
  const { pool } = source;
  await pool.query(`INSERT INTO people (name, is_owner) VALUES ('Leonardo', true), ('Beatriz', false)`);
  await pool.query(`INSERT INTO categories (name) VALUES ('Uber'), ('Lanche')`);
  await pool.query(
    `INSERT INTO transactions (kind, payment_method, occurred_on, name, name_normalized, amount, person_id, category_id, is_fixed, description, installment_no, installment_total, installment_group_id)
     VALUES ('expense', 'credit', '2026-09-02', 'Uber', 'uber', 100.10, 1, 1, false, 'aeroporto', NULL, NULL, NULL),
            ('expense', 'credit', '2026-09-15', 'Colchao 3/4', 'colchao', 100.00, 1, NULL, true, NULL, 3, 4, gen_random_uuid()),
            ('income', 'debit', '2026-09-05', 'Salario', 'salario', 3000, 1, NULL, false, NULL, NULL, NULL, NULL)`,
  );
});

afterAll(async () => {
  await source.drop();
  await target.drop();
});

describe('backup / restauração', () => {
  it('copia tudo para um banco vazio, com os mesmos ids e valores', async () => {
    const backup = await readBackup(source.pool);
    // passa por JSON como no arquivo de backup de verdade
    const counts = await writeBackup(target.pool, JSON.parse(JSON.stringify(backup)));
    expect(counts).toEqual({ people: 2, categories: 2, transactions: 3 });

    const read = (pool: pg.Pool) => pool.query(`SELECT * FROM transactions ORDER BY id`).then((r) => r.rows);
    expect(await read(target.pool)).toEqual(await read(source.pool));
    expect((await target.pool.query(`SELECT name, is_owner FROM people ORDER BY id`)).rows[0]).toEqual({ name: 'Leonardo', is_owner: true });
  });

  it('depois de restaurar, novos registros continuam a numeração (sem colidir ids)', async () => {
    const { rows } = await target.pool.query(
      `INSERT INTO transactions (kind, payment_method, occurred_on, name, name_normalized, amount, person_id)
       VALUES ('expense', 'debit', '2026-09-20', 'Pizza', 'pizza', 50.05, 1) RETURNING id`,
    );
    expect(rows[0].id).toBe(4);
    await target.pool.query(`INSERT INTO people (name) VALUES ('Danielle')`);
    expect(await countRows(target.pool)).toEqual({ people: 3, categories: 2, transactions: 4 });
  });

  it('recusa restaurar num banco que já tem dados e não altera nada', async () => {
    const backup = await readBackup(source.pool);
    await expect(writeBackup(target.pool, backup)).rejects.toThrow(/já tem dados/);
    expect(await countRows(target.pool)).toEqual({ people: 3, categories: 2, transactions: 4 });
  });

  it('é tudo ou nada: dado inválido no meio não deixa metade gravada', async () => {
    const empty = await createTestDb();
    try {
      const backup = await readBackup(source.pool);
      backup.tables.transactions[1]!.amount = 'abc'; // quebra na terceira tabela, depois de pessoas e categorias
      await expect(writeBackup(empty.pool, backup)).rejects.toThrow();
      expect(await countRows(empty.pool)).toEqual({ people: 0, categories: 0, transactions: 0 });
    } finally {
      await empty.drop();
    }
  });

  it('arquivo que não é backup é recusado', async () => {
    await expect(writeBackup(target.pool, { version: 2 } as never)).rejects.toThrow(/inválido/);
  });
});
