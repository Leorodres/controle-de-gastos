import { readFile } from 'node:fs/promises';
import { createPool } from '../db.js';
import { runMigrations } from '../lib/migrate.js';
import { writeBackup, type Backup } from '../lib/backup.js';

/** Restaura um backup JSON no banco apontado por DATABASE_URL/PG*. O banco precisa estar vazio. */
async function main(): Promise<void> {
  const file = process.argv[2];
  if (!file) throw new Error('uso: npm run restore -- <arquivo-de-backup.json>');
  const backup = JSON.parse(await readFile(file, 'utf8')) as Backup;
  const pool = createPool();
  try {
    await runMigrations(pool);
    const counts = await writeBackup(pool, backup);
    console.log(`restaurado: ${counts.people} pessoas, ${counts.categories} categorias, ${counts.transactions} lançamentos`);
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
