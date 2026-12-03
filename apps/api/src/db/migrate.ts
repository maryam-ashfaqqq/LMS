import type { RowDataPacket } from 'mysql2';
import { config } from '../config';
import { exec, query } from './pool';

async function columnExists(table: string, column: string) {
  const rows = await query<RowDataPacket & { count: number }>(
    `SELECT COUNT(*) AS count
     FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = :database AND TABLE_NAME = :table AND COLUMN_NAME = :column`,
    { database: config.db.database, table, column },
  );
  return Number(rows[0]?.count ?? 0) > 0;
}

async function ensureColumn(table: string, column: string, definition: string) {
  if (await columnExists(table, column)) return;
  await exec(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definition}`);
}

/** Additive migrations for databases created before newer columns existed. */
export async function ensureMigrations() {
  await ensureColumn('courses', 'compare_at_price', 'DECIMAL(10,2) NULL');
  await ensureColumn('courses', 'is_featured', 'TINYINT(1) NOT NULL DEFAULT 0');
  await ensureColumn('courses', 'showcase_students', 'INT NULL');
  await ensureColumn('courses', 'showcase_rating', 'DECIMAL(3,2) NULL');
}
