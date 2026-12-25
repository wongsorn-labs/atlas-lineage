import { is } from 'drizzle-orm';
import { getTableConfig, isPgEnum, PgTable } from 'drizzle-orm/pg-core';
import { Pool } from 'pg';
import * as schema from './schema';

/** Column names by table, and values by enum. */
export interface SchemaShape {
  tables: Record<string, string[]>;
  enums: Record<string, string[]>;
}

/** What the code reads and writes, from schema.ts. */
export function expectedShape(): SchemaShape {
  const shape: SchemaShape = { tables: {}, enums: {} };
  for (const item of Object.values(schema) as unknown[]) {
    if (is(item, PgTable)) {
      const { name, columns } = getTableConfig(item);
      shape.tables[name] = columns.map((column) => column.name);
    } else if (isPgEnum(item)) {
      shape.enums[item.enumName] = [...item.enumValues];
    }
  }
  return shape;
}

/** What the database lacks. Extra tables and columns in the database are fine. */
export function findMissing(expected: SchemaShape, actual: SchemaShape): string[] {
  const missing: string[] = [];
  for (const [table, columns] of Object.entries(expected.tables)) {
    if (!actual.tables[table]) missing.push(`table ${table}`);
    else for (const column of columns) if (!actual.tables[table].includes(column)) missing.push(`column ${table}.${column}`);
  }
  for (const [name, values] of Object.entries(expected.enums)) {
    if (!actual.enums[name]) missing.push(`enum ${name}`);
    else for (const value of values) if (!actual.enums[name].includes(value)) missing.push(`enum value ${name}.${value}`);
  }
  return missing;
}

async function readShape(connectionString: string): Promise<SchemaShape> {
  const pool = new Pool({ connectionString, connectionTimeoutMillis: 15_000 });
  const group = (rows: { key: string; value: string }[]) => {
    const out: Record<string, string[]> = {};
    for (const { key, value } of rows) (out[key] ??= []).push(value);
    return out;
  };
  try {
    const columns = await pool.query(
      `select table_name as key, column_name as value from information_schema.columns where table_schema = 'public'`,
    );
    const enums = await pool.query(
      `select t.typname as key, e.enumlabel as value from pg_enum e
       join pg_type t on t.oid = e.enumtypid
       join pg_namespace n on n.oid = t.typnamespace
       where n.nspname = 'public'`,
    );
    return { tables: group(columns.rows), enums: group(enums.rows) };
  } finally {
    await pool.end();
  }
}

async function main() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set');
  const missing = findMissing(expectedShape(), await readShape(process.env.DATABASE_URL));
  if (missing.length === 0) {
    console.log('Schema check: the database has everything the code needs.');
    return;
  }
  console.error(`Schema check: the database is missing ${missing.join(', ')}.`);
  console.error('Apply the pending migrations in packages/db/drizzle to it, then run this again.');
  process.exitCode = 1;
}

if (require.main === module) {
  main().catch((error: Error) => {
    console.error(`Schema check could not run: ${error.message}`);
    process.exitCode = 1;
  });
}
