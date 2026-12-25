import pg from 'pg';

// bigint (ids, contagens) volta como number e date como "AAAA-MM-DD", sem fuso horário.
pg.types.setTypeParser(20, (v) => Number(v));
pg.types.setTypeParser(1082, (v) => v);

/**
 * Conexão via DATABASE_URL (ex.: Neon, com ?sslmode=require) ou, se não existir, pelas variáveis
 * padrão do libpq (PGHOST, PGUSER, PGPASSWORD, PGDATABASE, PGPORT).
 */
export function createPool(overrides: pg.PoolConfig = {}): pg.Pool {
  const url = process.env.DATABASE_URL;
  const pool = new pg.Pool({
    ...(url ? { connectionString: url } : {}),
    idleTimeoutMillis: 20_000,
    keepAlive: true,

    connectionTimeoutMillis: 30_000,
    ...overrides,
  });
  pool.on('error', (err) => console.error('conexão ociosa com o banco foi encerrada:', err.message));
  return pool;
}

/** Executa fn dentro de uma transação (COMMIT se terminar, ROLLBACK se lançar erro). */
export async function withTransaction<T>(pool: pg.Pool, fn: (client: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
