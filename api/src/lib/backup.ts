import type pg from 'pg';

/** Tabelas na ordem em que podem ser gravadas (quem é referenciado vem antes). */
export const TABLES = ['people', 'categories', 'transactions'] as const;
export type Table = (typeof TABLES)[number];

export interface Backup {
  version: 1;
  createdAt: string;
  tables: Record<Table, Record<string, unknown>[]>;
}

/** Lê todas as linhas de todas as tabelas de dados. */
export async function readBackup(pool: pg.Pool): Promise<Backup> {
  const tables = {} as Backup['tables'];
  for (const t of TABLES) {
    const { rows } = await pool.query(`SELECT * FROM ${t} ORDER BY id`);
    tables[t] = rows;
  }
  return { version: 1, createdAt: new Date().toISOString(), tables };
}

export async function countRows(pool: pg.Pool): Promise<Record<Table, number>> {
  const out = {} as Record<Table, number>;
  for (const t of TABLES) out[t] = (await pool.query<{ n: number }>(`SELECT count(*)::int AS n FROM ${t}`)).rows[0]!.n;
  return out;
}

/**
 * Grava um backup num banco que já tem o schema (migrations aplicadas) e está vazio, preservando os ids
 * (os lançamentos se ligam a pessoas e categorias por id). Tudo ou nada: se algo falhar, nada é gravado.
 */
export async function writeBackup(pool: pg.Pool, backup: Backup): Promise<Record<Table, number>> {
  if (backup.version !== 1 || !backup.tables) throw new Error('arquivo de backup inválido');
  const existing = await countRows(pool);
  if (TABLES.some((t) => existing[t] > 0)) {
    throw new Error('o banco de destino já tem dados; restaurar por cima poderia duplicar ou misturar lançamentos. Use um banco vazio.');
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    for (const t of TABLES) {
      const rows = backup.tables[t] ?? [];
      if (rows.length === 0) continue;
      // jsonb_populate_recordset converte cada campo para o tipo da coluna (enum, numeric, uuid, timestamptz...)
      await client.query(
        `INSERT INTO ${t} OVERRIDING SYSTEM VALUE SELECT * FROM jsonb_populate_recordset(NULL::${t}, $1::jsonb)`,
        [JSON.stringify(rows)],
      );
      // os ids vieram prontos; o contador de novos ids precisa continuar depois do maior
      await client.query(`SELECT setval(pg_get_serial_sequence('${t}', 'id'), (SELECT max(id) FROM ${t}))`);
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
  return countRows(pool);
}
