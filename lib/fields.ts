import { query, queryOne } from "@/lib/db";
import { FIELDS as DEFAULT_FIELDS } from "@/data/data";
import type { FormField } from "@/types";

async function ensureFieldsTable() {
  await query(`
    CREATE TABLE IF NOT EXISTS form_fields (
      id TEXT PRIMARY KEY,
      data JSONB NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);
}

export async function getFieldsFromDb(): Promise<FormField[]> {
  await ensureFieldsTable();
  const row = await queryOne<{ data: FormField[] }>(
    `SELECT data FROM form_fields WHERE id = 'default';`
  );
  if (!row || !Array.isArray(row.data) || row.data.length === 0) {
    await saveFieldsToDb(DEFAULT_FIELDS);
    return DEFAULT_FIELDS;
  }
  return row.data;
}

export async function saveFieldsToDb(fields: FormField[]): Promise<FormField[]> {
  await ensureFieldsTable();
  await query(
    `
    INSERT INTO form_fields (id, data, updated_at)
    VALUES ('default', $1::jsonb, CURRENT_TIMESTAMP)
    ON CONFLICT (id) DO UPDATE
      SET data = EXCLUDED.data,
          updated_at = CURRENT_TIMESTAMP;
    `,
    [JSON.stringify(fields)]
  );
  return fields;
}
