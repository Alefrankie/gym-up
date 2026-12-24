// src/lib/db/write.ts
//
// Statements that travel together, and lists of ids of any length.
//
// D1 accepts at most 100 bound parameters in one statement. A list the user can make longer than that must not
// become one parameter per value: write one statement per row with `writeTogether`, and look ids up with `isOneOf`.

import { sql, type Column, type SQL } from 'drizzle-orm';
import type { Db } from './client';

/** A Drizzle insert, update or delete that has been built but not run. */
type Write = { run(): unknown };

/**
 * Runs the statements in order as one change: all of them, or none if one fails.
 * On D1 it is one `batch` call, so it is also a single trip however many statements there are.
 */
export async function writeTogether(db: Db, writes: Write[]): Promise<void> {
  if (writes.length === 0) return;
  if ('batch' in db) {
    await (db as unknown as { batch(statements: Write[]): Promise<unknown> }).batch(writes);
    return;
  }
  // better-sqlite3 (tests) runs each statement at once, inside its synchronous transaction.
  (db as unknown as { transaction(work: () => void): void }).transaction(() => {
    for (const w of writes) w.run();
  });
}

type Rows<T extends readonly unknown[]> = { -readonly [K in keyof T]: Awaited<T[K]> };

/**
 * The rows of several independent queries. On D1 they are one `batch`: a single trip instead of one each.
 *
 * No query here may select two columns with the same name, such as the `id` of two joined tables: a D1 batch gives
 * rows by column name, so one would silently replace the other. better-sqlite3 (tests) does not, and refuses them.
 */
export async function readTogether<T extends readonly PromiseLike<unknown>[]>(db: Db, queries: readonly [...T]): Promise<Rows<T>> {
  if ('batch' in db) {
    return (await (db as unknown as { batch(q: readonly unknown[]): Promise<unknown[]> }).batch(queries)) as Rows<T>;
  }
  const { $client } = db as unknown as { $client: { prepare(q: string): { columns(): { name: string }[] } } };
  for (const q of queries as unknown as { toSQL(): { sql: string } }[]) {
    const names = $client.prepare(q.toSQL().sql).columns().map((c) => c.name);
    const twice = names.find((n, at) => names.indexOf(n) !== at);
    if (twice) throw new Error(`A D1 batch would mix the columns named "${twice}": select them in separate queries`);
  }
  return (await Promise.all(queries)) as Rows<T>;
}

/** `column IN (ids)` with a single bound parameter, whatever the number of ids. */
export function isOneOf(column: Column, ids: string[]): SQL {
  return sql`${column} IN (SELECT value FROM json_each(${JSON.stringify(ids)}))`;
}
