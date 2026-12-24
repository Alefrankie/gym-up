// src/lib/db/write.ts
//
// Writes that must happen together, and lists of ids of any length.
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

/** `column IN (ids)` with a single bound parameter, whatever the number of ids. */
export function isOneOf(column: Column, ids: string[]): SQL {
  return sql`${column} IN (SELECT value FROM json_each(${JSON.stringify(ids)}))`;
}
