import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createPool } from '../db.js';
import { readBackup } from '../lib/backup.js';

/** Salva todos os dados num arquivo JSON (padrão: reports/backup-AAAA-MM-DD.json). */
async function main(): Promise<void> {
  const pool = createPool();
  try {
    const backup = await readBackup(pool);
    const file = process.argv[2] ?? path.join('reports', `backup-${new Date().toISOString().slice(0, 10)}.json`);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, JSON.stringify(backup));
    const n = backup.tables;
    console.log(`backup salvo em ${file}: ${n.people.length} pessoas, ${n.categories.length} categorias, ${n.transactions.length} lançamentos`);
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
