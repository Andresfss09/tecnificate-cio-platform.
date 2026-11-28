import pg from 'pg';
import { readFile } from 'node:fs/promises';
import { config } from './config.js';

let pool;
let mode = 'memory';

export const dbMode = () => mode;

export async function initDb() {
  if (config.databaseUrl) {
    const needsSsl =
      process.env.PGSSLMODE !== 'disable' &&
      (/\.render\.com/.test(config.databaseUrl) || /sslmode=require/.test(config.databaseUrl));
    pool = new pg.Pool({
      connectionString: config.databaseUrl,
      ssl: needsSsl ? { rejectUnauthorized: false } : false,
      max: 5,
    });
    mode = 'postgres';
  } else {
    // Sin DATABASE_URL se usa un PostgreSQL emulado en memoria (desarrollo local).
    const { newDb } = await import('pg-mem');
    const adapter = newDb().adapters.createPg();
    pool = new adapter.Pool();
    mode = 'memory';
  }

  const sql = await readFile(new URL('./schema.sql', import.meta.url), 'utf8');
  for (const statement of sql.split(';').map((s) => s.trim()).filter(Boolean)) {
    await pool.query(statement);
  }
}

export async function q(text, params = []) {
  const result = await pool.query(text, params);
  return result.rows;
}

export async function one(text, params = []) {
  const rows = await q(text, params);
  return rows[0] ?? null;
}

export async function closeDb() {
  if (pool?.end) await pool.end();
}
