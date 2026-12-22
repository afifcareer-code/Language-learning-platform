import { getTableColumns, sql } from "drizzle-orm";
import type {
  SQLiteColumn,
  SQLiteInsertValue,
  SQLiteTable,
  SQLiteUpdateSetSource,
} from "drizzle-orm/sqlite-core";
import type { Database, Executor } from "./client";

/**
 * Insert or update on primary/unique key conflict.
 * MySQL uses ON DUPLICATE KEY UPDATE; SQLite and PostgreSQL use ON CONFLICT.
 */
export async function upsert<T extends SQLiteTable>(
  db: Database,
  executor: Executor,
  table: T,
  values: SQLiteInsertValue<T>,
  options: { target: SQLiteColumn[]; set: SQLiteUpdateSetSource<T> },
): Promise<void> {
  const insert = executor.insert(table).values(values);
  if (db.engine === "mysql") {
    await (insert as unknown as MysqlInsert).onDuplicateKeyUpdate({ set: options.set });
  } else {
    await insert.onConflictDoUpdate({ target: options.target, set: options.set });
  }
}

/** Rows per statement; keeps statements well below every driver's parameter limit. */
const BATCH_SIZE = 200;

export function chunk<V>(rows: readonly V[], size = BATCH_SIZE): V[][] {
  const out: V[][] = [];
  for (let i = 0; i < rows.length; i += size) out.push(rows.slice(i, i + size));
  return out;
}

/**
 * Insert or update many rows in batches, so loading content takes few round trips
 * even when the database is far away. On a conflict every given column except the
 * key is replaced by the new row's value. Keys must be unique within `rows`.
 */
export async function upsertMany<T extends SQLiteTable>(
  db: Database,
  executor: Executor,
  table: T,
  rows: SQLiteInsertValue<T>[],
  target: SQLiteColumn[],
): Promise<void> {
  const columns = getTableColumns(table) as Record<string, SQLiteColumn>;
  const given = new Set(rows.flatMap((row) => Object.keys(row)));
  const set = Object.fromEntries(
    Object.entries(columns)
      .filter(([property, column]) => given.has(property) && !target.includes(column))
      .map(([property, column]) => {
        const name = sql.identifier(column.name);
        return [property, db.engine === "mysql" ? sql`values(${name})` : sql`excluded.${name}`];
      }),
  );
  for (const batch of chunk(rows)) {
    const insert = executor.insert(table).values(batch);
    if (db.engine === "mysql") {
      await (insert as unknown as MysqlInsert).onDuplicateKeyUpdate({ set });
    } else {
      await insert.onConflictDoUpdate({ target, set: set as SQLiteUpdateSetSource<T> });
    }
  }
}

/** Insert unless a row with the same key already exists. */
export async function insertIgnore<T extends SQLiteTable>(
  db: Database,
  executor: Executor,
  table: T,
  values: SQLiteInsertValue<T>,
  key: SQLiteColumn,
): Promise<void> {
  const insert = executor.insert(table).values(values);
  if (db.engine === "mysql") {
    // Self-assignment is MySQL's idiomatic "do nothing" on duplicate key.
    const property = Object.entries(getTableColumns(table)).find(([, column]) => column === key)?.[0];
    if (!property) throw new Error(`Column ${key.name} does not belong to the table`);
    await (insert as unknown as MysqlInsert).onDuplicateKeyUpdate({ set: { [property]: sql`${key}` } });
  } else {
    await insert.onConflictDoNothing();
  }
}

interface MysqlInsert {
  onDuplicateKeyUpdate(config: { set: unknown }): Promise<unknown>;
}
