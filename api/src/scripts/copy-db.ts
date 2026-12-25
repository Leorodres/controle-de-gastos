import { createPool } from '../db.js';
import { readBackup, writeBackup } from '../lib/backup.js';
import { runMigrations } from '../lib/migrate.js';

/**
 * Copia tudo de um banco (origem) para o banco de DATABASE_URL (destino, vazio). Uso típico: levar os dados do
 * Postgres local para o Neon uma vez só.
 *   SOURCE_DATABASE_URL=postgresql://... DATABASE_URL=postgresql://... npm run copy-db
 */
async function main(): Promise<void> {
  const source = process.env.SOURCE_DATABASE_URL;
  if (!source || !process.env.DATABASE_URL) throw new Error('defina SOURCE_DATABASE_URL (origem) e DATABASE_URL (destino)');
  if (source === process.env.DATABASE_URL) throw new Error('origem e destino são o mesmo banco');

  const from = createPool({ connectionString: source });
  const to = createPool();
  try {
    const backup = await readBackup(from);
    await runMigrations(to);
    const counts = await writeBackup(to, backup);
    console.log(`copiado: ${counts.people} pessoas, ${counts.categories} categorias, ${counts.transactions} lançamentos`);
  } finally {
    await from.end();
    await to.end();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
